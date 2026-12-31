import { expect, it } from 'vitest';
import { owed, reversedIds, standing, todayAt } from './ledger';
import { balanceOf, DAY } from './rules';
import type { Entry } from './types';

const now = Date.UTC(2026, 11, 31, 6);
const base = (id: string, daysAgo: number) => ({ id, shopId: 's', customerId: 'c', at: now - daysAgo * DAY });
const earn = (id: string, daysAgo: number, points: number) => ({ ...base(id, daysAgo), kind: 'earn' as const, points, bill: points * 10 });
const undo = (reverses: string, points: number) => ({ ...base(`undo-${reverses}`, 0), kind: 'adjust' as const, points, reason: 'x', reverses });
const balance = (entries: Entry[]) => balanceOf(standing(entries), now);

it('takes back a new bill from the locked points and leaves usable ones alone', () => {
  const entries = [earn('old', 20, 300), earn('new', 0, 50), undo('new', -50)];
  expect(balance(entries)).toMatchObject({ available: 300, pending: 0, lifetime: 300 });
  expect([...reversedIds(entries)]).toEqual(['new']);
});

it('takes back a discount and keeps the original expiry of the points', () => {
  const used: Entry = { ...base('r', 1), kind: 'redeem', points: 100, asked: 100, bill: 500 };
  expect(balance([earn('a', 170, 200), used]).available).toBe(100);
  expect(balance([earn('a', 170, 200), used, undo('r', 100)])).toMatchObject({ available: 200, expiring: 200, expiringDays: 10 });
});

it('never goes below zero when the points of a reversed bill were already used', () => {
  const used: Entry = { ...base('r', 1), kind: 'redeem', points: 100, asked: 100, bill: 500 };
  expect(balance([earn('a', 20, 100), used, undo('a', -100)])).toMatchObject({ available: 0, pending: 0 });
});

it('adds up what the shop owes and what happened today, without reversed lines', () => {
  const entries = [earn('a', 20, 303), earn('b', 0.01, 50), earn('c', 0.02, 70), undo('c', -70), { ...earn('d', 20, 4), customerId: 'tiny' }];
  expect(owed(entries, now)).toEqual({ ready: 60, locked: 10, people: 1 });
  expect(todayAt(entries, now - DAY / 4)).toEqual({ billed: 500, discounts: 0, customers: 1 });
});
