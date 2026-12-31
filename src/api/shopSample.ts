import { applyCap, DAY, pointsFor, toRupees } from '@/domain/rules';
import type { Entry, Issue } from '@/domain/types';

/** The shop whose side of the app the sample shows. */
export const MY_SHOP = 'sharma';
export const OWNER = 'Rajesh Sharma';

/** How the ledger refers to the customer that the customer screens are signed in as. */
export const ME = 'me';

export interface Person {
  id: string;
  /** Empty until the customer has signed in and given one. */
  name: string;
  phone: string;
}
export interface StaffWithPin {
  id: string;
  name: string;
  pin: string;
  owner?: boolean;
}

export interface ShopSample {
  people: Person[];
  entries: (Entry & { customerId: string })[];
  issues: (Issue & { customerId: string })[];
  staff: StaffWithPin[];
}

export function shopSampleFor(now: number): ShopSample {
  let n = 0;
  const line = (customerId: string, days: number, by: string) => ({ id: `s${++n}`, shopId: MY_SHOP, customerId, at: now - days * DAY, by });
  const earn = (who: string, days: number, bill: number, by = OWNER) =>
    ({ ...line(who, days, by), kind: 'earn' as const, bill, points: pointsFor(bill) });
  /** A discount and the points earned on what was paid. */
  const redeem = (who: string, days: number, bill: number, asked: number, by = OWNER) => {
    const used = { ...line(who, days, by), kind: 'redeem' as const, bill, asked, points: applyCap(asked, bill).used };
    return [used, { ...earn(who, days, bill - toRupees(used.points), by), discountId: used.id }];
  };
  const minutes = (m: number) => m / 1440;

  const twice = earn('c4', 1.1, 450, 'Ramu');
  return {
    people: [
      { id: 'c1', name: 'Fatima Khan', phone: '9000000002' },
      { id: 'c2', name: 'Suresh Iyer', phone: '9000000003' },
      { id: 'c3', name: 'Anjali Verma', phone: '9000000004' },
      { id: 'c4', name: 'Deepak Rao', phone: '9000000005' },
      { id: 'c5', name: 'Meena Nair', phone: '9000000006' },
      { id: 'c6', name: '', phone: '9000000007' },
    ],
    entries: [
      earn('c1', 90, 8200), earn('c1', 40, 5400), earn('c1', 9, 1340, 'Priya'), ...redeem('c1', minutes(55), 340, 500, 'Priya'),
      earn('c2', 120, 9600), earn('c2', 70, 14500), earn('c2', 20, 7300), ...redeem('c2', 15, 700, 1000), earn('c2', minutes(32), 860),
      earn('c3', 25, 1900, 'Ramu'), earn('c3', 1.2, 210, 'Priya'),
      twice, earn('c4', 30, 620),
      { ...line('c4', 1.05, OWNER), kind: 'adjust', points: -twice.points, reason: 'Same bill was added twice', reverses: twice.id },
      earn('c5', 172, 6400), earn('c5', 100, 11800), earn('c5', 48, 9200), earn('c5', 2.1, 800),
      earn('c6', minutes(4), 340, 'Priya'),
    ],
    issues: [
      { id: 'q1', customerId: 'c3', shopId: MY_SHOP, type: 'balance', at: now - 0.4 * DAY, text: 'My bill yesterday was ₹1,210, but only 21 points came.' },
      {
        id: 'q2', customerId: 'c2', shopId: MY_SHOP, type: 'redeem', at: now - 14 * DAY, resolvedAt: now - 13 * DAY,
        text: 'I got a smaller discount than I asked for.',
        reply: { text: 'A discount can be up to 20% of the bill. The other points are still in your wallet.', at: now - 13 * DAY },
      },
    ],
    staff: [
      { id: 'owner', name: OWNER, pin: '1234', owner: true },
      { id: 'p1', name: 'Priya', pin: '4821' },
      { id: 'p2', name: 'Ramu', pin: '7093' },
    ],
  };
}
