import { balanceOf, toRupees } from './rules';
import type { Entry } from './types';

/** Ids of the lines that a later correction took back. */
export const reversedIds = (entries: Entry[]) =>
  new Set(entries.flatMap((e) => (e.kind === 'adjust' && e.reverses ? [e.reverses] : [])));

/**
 * The lines that still count. A reversed line and its correction both stay in the ledger,
 * but cancel out exactly: taking back a new bill removes its locked points, not older usable ones,
 * and taking back a discount returns the points with the dates they had.
 */
export function standing<E extends Entry>(entries: E[]): E[] {
  const gone = reversedIds(entries);
  return entries.filter((e) => !gone.has(e.id) && !(e.kind === 'adjust' && e.reverses));
}

/** The points earned on the bill that used this discount, unless already taken back. */
export const earnedWith = (entries: Entry[], discountId: string) =>
  standing(entries).find((e) => e.kind === 'earn' && e.discountId === discountId);

type OfCustomer = Entry & { customerId: string };

/** What the shop owes in rupees. Each customer's points are worth whole rupees only, as when they use them. */
export function owed(entries: OfCustomer[], now: number) {
  const byCustomer = new Map<string, Entry[]>();
  for (const e of entries) byCustomer.set(e.customerId, [...(byCustomer.get(e.customerId) ?? []), e]);
  const sum = { ready: 0, locked: 0, people: 0 };
  for (const mine of byCustomer.values()) {
    const b = balanceOf(standing(mine), now);
    const all = toRupees(b.available + b.pending);
    if (all === 0) continue;
    const ready = toRupees(b.available);
    sum.ready += ready;
    sum.locked += all - ready;
    sum.people++;
  }
  return sum;
}

/** The day so far, leaving out what was taken back. */
export function todayAt(entries: OfCustomer[], start: number) {
  const today = standing(entries).filter((e) => e.at >= start && e.kind !== 'adjust');
  return {
    billed: today.reduce((n, e) => n + (e.kind === 'earn' ? e.bill : 0), 0),
    discounts: today.reduce((n, e) => n + (e.kind === 'redeem' ? toRupees(e.points) : 0), 0),
    customers: new Set(today.map((e) => e.customerId)).size,
  };
}
