import { beforeEach, expect, it } from 'vitest';
import { standing } from '@/domain/ledger';
import { applyCap, balanceOf, RULES } from '@/domain/rules';
import { demo, mockApi } from './mock';
import { ME, MY_SHOP } from './shopSample';
import { shopMock as api } from './shopMock';

const by = 'Priya';
const me = async () => (await api.customers()).find((c) => c.id === ME)!;
const bill = (id: string, phone: string, rupees: number) => ({ id, phone, bill: rupees, at: Date.now(), by });

beforeEach(() => demo.reset('regular'));

it('puts a bill in the wallet of the customer with that number, once', async () => {
  const before = await me();
  await api.addBill(bill('b1', before.phone, 455));
  await api.addBill(bill('b1', before.phone, 455));
  expect((await me()).balance.pending).toBe(before.balance.pending + 45);
  expect((await mockApi.entries()).filter((e) => e.id === 'b1')).toHaveLength(1);
  expect((await mockApi.alerts()).unread).toBe(true);
});

it('starts a wallet for a number it has not seen', async () => {
  await api.addBill(bill('b2', '9000000099', 200));
  expect((await api.customers())[0]).toMatchObject({ phone: '9000000099', name: '', balance: { pending: 20 } });
});

it('finds, limits and closes a discount code', async () => {
  const r = await mockApi.createRedemption(MY_SHOP, 500);
  expect(await api.findCode('AAAAAA')).toEqual({ problem: 'unknown' });
  expect(await api.findCode(r.code)).toMatchObject({ redemption: { id: r.id } });
  await expect(api.approveCode({ id: r.id, bill: 4, by })).rejects.toThrow();
  expect(await api.approveCode({ id: r.id, bill: 300, by })).toMatchObject({ applied: 60 });
  expect(await api.findCode(r.code)).toEqual({ problem: 'used' });
  expect((await api.entries())[0]).toMatchObject({ kind: 'redeem', points: 300, by, customerId: ME });
  await expect(api.approveCode({ id: r.id, bill: 300, by })).rejects.toThrow();
});

it('gives points on what is paid after a discount, and takes both back together', async () => {
  const before = (await me()).balance;
  const r = await mockApi.createRedemption(MY_SHOP, 500);
  expect(await api.approveCode({ id: r.id, bill: 455, by })).toMatchObject({ applied: 91, earned: 36 });
  const after = (await me()).balance;
  expect([after.available, after.pending]).toEqual([before.available - 455, before.pending + 36]);
  const discount = (await api.entries()).find((e) => e.kind === 'redeem' && e.customerId === ME)!;
  await api.correct({ customerId: ME, points: 0, reason: 'x', by, reverses: discount.id });
  expect((await me()).balance).toEqual(before);
});

it("refuses another shop's code and an ended one", async () => {
  const other = await mockApi.createRedemption('nagar', 100);
  expect(await api.findCode(other.code)).toEqual({ problem: 'otherShop' });
  await mockApi.cancelRedemption(other.id);
  const r = await mockApi.createRedemption(MY_SHOP, 100);
  demo.expire();
  expect(await api.findCode(r.code)).toEqual({ problem: 'ended' });
});

it('needs a reason, stops at the balance, and takes a line back only once', async () => {
  const { balance: b } = await me();
  await expect(api.correct({ customerId: ME, points: 10, reason: ' ', by })).rejects.toThrow();
  await expect(api.correct({ customerId: ME, points: -(b.available + 1), reason: 'x', by })).rejects.toThrow();
  const newest = (await api.entries()).find((e) => e.customerId === ME && e.kind === 'earn')!;
  await api.correct({ customerId: ME, points: 0, reason: 'x', by, reverses: newest.id });
  expect((await me()).balance.pending).toBe(b.pending - newest.points);
  await expect(api.correct({ customerId: ME, points: 0, reason: 'x', by, reverses: newest.id })).rejects.toThrow();
});

it('fails without signal and keeps nothing', async () => {
  demo.setWeakSignal(true);
  await expect(api.addBill(bill('b3', '9000000098', 200))).rejects.toThrow('No connection');
  demo.setWeakSignal(false);
  expect((await api.entries()).some((e) => e.id === 'b3')).toBe(false);
});

it('gives each person a different PIN, and the old one stops working', async () => {
  const old = { ...demo.staff()[1]! };
  const { pin } = await api.newPin(old.id);
  expect(await api.checkPin(old.pin)).toBeNull();
  expect(await api.checkPin(pin)).toMatchObject({ name: old.name });
  const added = await api.addStaff('Asha');
  expect(new Set(demo.staff().map((s) => s.pin)).size).toBe(4);
  await api.removeStaff(added.id);
  await api.removeStaff('owner');
  expect((await api.staff()).map((s) => s.id)).toEqual(['owner', 'p1', 'p2']);
});

it('has sample discounts that follow the rules', async () => {
  const entries = await api.entries();
  for (const e of entries) {
    if (e.kind !== 'redeem') continue;
    const before = balanceOf(standing(entries.filter((x) => x.customerId === e.customerId && x.at < e.at)), e.at);
    expect(e.asked).toBeGreaterThanOrEqual(RULES.minRedeem);
    expect(before.available).toBeGreaterThanOrEqual(e.asked);
    expect(applyCap(e.asked, e.bill).used).toBe(e.points);
  }
});
