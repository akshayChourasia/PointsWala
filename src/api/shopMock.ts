import { earnedWith, reversedIds, standing } from '@/domain/ledger';
import { applyCap, balanceOf, pointsFor } from '@/domain/rules';
import type { Balance, Entry } from '@/domain/types';
import { approveWaiting, balance, current, save } from './mock';
import { CUSTOMER } from './sample';
import { ME, MY_SHOP } from './shopSample';
import type { ShopApi, ShopCustomer, ShopEntry } from './shopTypes';

const allEntries = (): ShopEntry[] => [
  ...current().counter.entries,
  ...current().entries.filter((e) => e.shopId === MY_SHOP).map((e) => ({ ...e, customerId: ME })),
];

const people = () => [{ id: ME, name: CUSTOMER, phone: current().phone }, ...current().counter.people];

/** Fails like a request does when the phone has no signal. */
function needSignal() {
  if (current().weakSignal || navigator.onLine === false) throw new Error('No connection');
}

const customerBalance = (id: string, entries: Entry[]): Balance =>
  id === ME ? balance(MY_SHOP) : balanceOf(standing(entries), Date.now());

function customers(): ShopCustomer[] {
  const entries = allEntries();
  return people().flatMap((p) => {
    const mine = entries.filter((e) => e.customerId === p.id);
    if (mine.length === 0) return [];
    return [{ ...p, balance: customerBalance(p.id, mine), lastAt: Math.max(...mine.map((e) => e.at)) }];
  });
}

function push(customerId: string, entry: Entry) {
  const d = current();
  if (customerId === ME) d.entries.push(entry);
  else d.counter.entries.push({ ...entry, customerId });
}

function freePin() {
  const taken = new Set(current().counter.staff.map((s) => s.pin));
  for (;;) {
    const pin = String(Math.floor(Math.random() * 10_000)).padStart(4, '0');
    // 1111 and 1234 are the first things anyone tries.
    if (!taken.has(pin) && !/^(\d)\1{3}$/.test(pin) && !'0123456789'.includes(pin)) return pin;
  }
}

const newId = (letter: string) => `${letter}${Date.now()}${Math.floor(Math.random() * 1000)}`;

export const shopMock: ShopApi = {
  customers: async () => customers().sort((a, b) => b.lastAt - a.lastAt),
  customerByPhone: async (phone) => customers().find((c) => c.phone === phone) ?? null,
  entries: async () => allEntries().sort((a, b) => b.at - a.at),
  issues: async () =>
    [...current().counter.issues, ...current().issues.filter((i) => i.shopId === MY_SHOP).map((i) => ({ ...i, customerId: ME }))].sort((a, b) => b.at - a.at),
  staff: async () => current().counter.staff.map(({ id, name, owner }) => ({ id, name, owner })),

  addBill: async ({ id, phone, bill, at, by }) => {
    needSignal();
    const d = current();
    if (allEntries().some((e) => e.id === id)) return;
    let who = people().find((p) => p.phone === phone);
    if (!who) d.counter.people.push((who = { id: newId('c'), name: '', phone }));
    const points = pointsFor(bill);
    push(who.id, { id, shopId: MY_SHOP, at, by, kind: 'earn', bill, points });
    if (who.id === ME) {
      d.alerts.push({ id: newId('a'), at, shopId: MY_SHOP, kind: 'earned', points });
      d.alertsRead = false;
    }
    save();
  },

  findCode: async (code) => {
    needSignal();
    const redemption = current().redemptions.find((r) => r.code === code);
    if (!redemption) return { problem: 'unknown' };
    if (redemption.shopId !== MY_SHOP) return { problem: 'otherShop' };
    if (redemption.status === 'approved') return { problem: 'used' };
    if (redemption.status !== 'waiting') return { problem: 'ended' };
    return { redemption: structuredClone(redemption), customer: { name: CUSTOMER, phone: current().phone } };
  },

  approveCode: async ({ id, bill, by }) => {
    needSignal();
    const r = current().redemptions.find((x) => x.id === id);
    if (r?.status !== 'waiting' || r.shopId !== MY_SHOP || applyCap(r.asked, bill).rupees < 1) throw new Error('Code cannot be used');
    return structuredClone(approveWaiting(bill, by)!);
  },

  correct: async ({ customerId, points, reason, by, reverses }) => {
    needSignal();
    if (!reason.trim()) throw new Error('A reason is needed');
    const entries = allEntries().filter((e) => e.customerId === customerId);
    let change = Math.trunc(points);
    if (reverses) {
      const line = entries.find((e) => e.id === reverses);
      if (!line || reversedIds(entries).has(reverses) || (line.kind === 'adjust' && line.reverses)) throw new Error('Cannot be taken back');
      change = line.kind === 'redeem' ? line.points : -line.points;
    } else if (!change || entries.length === 0 || -change > customerBalance(customerId, entries).available) throw new Error('Points not available');
    const fix = { shopId: MY_SHOP, at: Date.now(), by, kind: 'adjust' as const, reason: reason.trim() };
    push(customerId, { ...fix, id: newId('f'), points: change, reverses });
    const earned = reverses && earnedWith(entries, reverses);
    if (earned) push(customerId, { ...fix, id: newId('g'), points: -earned.points, reverses: earned.id });
    save();
  },

  replyToIssue: async ({ id, text }) => {
    needSignal();
    const d = current();
    const at = Date.now();
    const mine = d.issues.find((i) => i.id === id && i.shopId === MY_SHOP);
    const issue = mine ?? d.counter.issues.find((i) => i.id === id);
    if (!issue || issue.resolvedAt || !text.trim()) throw new Error('Cannot reply');
    Object.assign(issue, { resolvedAt: at, reply: { text: text.trim(), at } });
    if (mine) {
      d.alerts.push({ id: newId('a'), at, shopId: MY_SHOP, kind: 'resolved', issueId: id });
      d.alertsRead = false;
    }
    save();
  },

  lock: async () => {},
  leave: async () => {},
  checkPin: async (pin) => {
    const s = current().counter.staff.find((x) => x.pin === pin);
    return s ? { id: s.id, name: s.name, owner: s.owner } : null;
  },
  addStaff: async (name) => {
    needSignal();
    const s = { id: newId('p'), name: name.trim(), pin: freePin() };
    current().counter.staff.push(s);
    save();
    return { id: s.id, pin: s.pin };
  },
  newPin: async (id) => {
    needSignal();
    const s = current().counter.staff.find((x) => x.id === id);
    if (!s) throw new Error('Not found');
    s.pin = freePin();
    save();
    return { id, pin: s.pin };
  },
  removeStaff: async (id) => {
    needSignal();
    const c = current().counter;
    c.staff = c.staff.filter((s) => s.id !== id || s.owner);
    save();
  },
};
