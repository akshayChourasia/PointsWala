import { describe, expect, it } from 'vitest';
import { sampleFor, SHOPS } from '@/api/sample';
import { applyCap, balanceOf, billForFull, DAY, RULES, tierFor } from './rules';
import type { Entry } from './types';

const now = Date.UTC(2026, 11, 31, 6);
const earn = (points: number, daysAgo: number): Entry => ({
  id: `${points}-${daysAgo}`, shopId: 's', at: now - daysAgo * DAY, kind: 'earn', points, bill: points * 10,
});

describe('balanceOf', () => {
  it('keeps new points apart from usable ones for seven days', () => {
    const b = balanceOf([earn(50, 6.9), earn(70, 7)], now);
    expect(b).toMatchObject({ available: 70, pending: 50, pendingDays: 1 });
  });

  it('drops points after 180 days and warns in the last 30', () => {
    const b = balanceOf([earn(10, 180), earn(60, 168), earn(40, 100)], now);
    expect(b).toMatchObject({ available: 100, expiring: 60, expiringDays: 12 });
  });

  it('uses the oldest points first and never touches locked ones', () => {
    const redeem: Entry = { id: 'r', shopId: 's', at: now - DAY, kind: 'redeem', points: 300, asked: 1000, bill: 150 };
    const b = balanceOf([earn(360, 168), earn(840, 60), earn(50, 2), redeem], now);
    expect(b).toMatchObject({ available: 900, expiring: 60, pending: 50 });
  });

  it('takes a waiting code out of the available points', () => {
    expect(balanceOf([earn(1200, 20)], now, 1000).available).toBe(200);
  });

  it('counts corrections by the shop in both directions', () => {
    const fix = (points: number): Entry => ({ id: `f${points}`, shopId: 's', at: now - 8 * DAY, kind: 'adjust', points, reason: 'x' });
    expect(balanceOf([earn(100, 20), fix(20)], now).available).toBe(120);
    expect(balanceOf([earn(100, 20), fix(-30)], now).available).toBe(70);
  });
});

describe('applyCap', () => {
  it('gives the full discount when the bill is large enough', () => {
    expect(applyCap(1000, 500)).toEqual({ rupees: 100, used: 1000, returned: 0 });
  });
  it('limits it to 20% of the bill and returns the rest', () => {
    expect(applyCap(1000, 299)).toEqual({ rupees: 59, used: 590, returned: 410 });
  });
  it('agrees with the bill shown as enough for the full discount', () => {
    for (const p of [1000, 1020, 1337]) {
      expect(applyCap(p, billForFull(p)).rupees).toBe(Math.floor(p / 10));
      expect(applyCap(p, billForFull(p) - 1).rupees).toBeLessThan(Math.floor(p / 10));
    }
  });
});

it('moves tier exactly at the limit', () => {
  expect(tierFor(999)).toEqual({ tier: 'bronze', nextTier: 'silver', toNextTier: 1 });
  expect(tierFor(1000).tier).toBe('silver');
  expect(tierFor(3000)).toEqual({ tier: 'gold', nextTier: null, toNextTier: 0 });
});

describe('sample data', () => {
  const { entries } = sampleFor('regular', now);
  const of = (id: string) => entries.filter((e) => e.shopId === id);

  it('gives the balances the screens are designed around', () => {
    expect(balanceOf(of('sharma'), now)).toMatchObject({ available: 1020, pending: 120, expiring: 60, expiringDays: 12, tier: 'silver' });
    expect(balanceOf(of('cafe'), now)).toMatchObject({ available: 610, pending: 130, expiring: 30, expiringDays: 30, tier: 'bronze' });
    expect(balanceOf(of('nagar'), now)).toMatchObject({ available: 370, pending: 140, tier: 'silver' });
  });

  it('follows the rules in every past redemption', () => {
    for (const { id } of SHOPS)
      for (const e of of(id)) {
        if (e.kind !== 'redeem') continue;
        const before = balanceOf(of(id).filter((x) => x.at < e.at), e.at);
        expect(e.asked).toBeGreaterThanOrEqual(RULES.minRedeem);
        expect(before.available).toBeGreaterThanOrEqual(e.asked);
        expect(applyCap(e.asked, e.bill).used).toBe(e.points);
      }
  });
});
