import type { Balance, Entry, Tier } from './types';

export const DAY = 86_400_000;

export const RULES = {
  rupeesPerPoint: 10,
  pointsPerRupee: 5,
  minRedeem: 100,
  redeemStep: 50,
  billCap: 0.2,
  cooldownDays: 7,
  expiryDays: 180,
  expiryWarningDays: 30,
  codeMinutes: 15,
  tiers: { bronze: 0, silver: 1000, gold: 3000 },
} as const;

export const toRupees = (points: number) => Math.floor(points / RULES.pointsPerRupee);

/** The smallest bill on which this many points are used in full. */
export const billForFull = (points: number) =>
  Math.ceil((toRupees(points) * 100) / Math.round(RULES.billCap * 100));

/** Points for what the customer pays. After a discount, that is the bill less the discount. */
export const pointsFor = (paid: number) => Math.floor(paid / RULES.rupeesPerPoint);

/** What the shop's bill allows. The rest of the asked points stay with the customer. */
export function applyCap(asked: number, bill: number) {
  const rupees = Math.min(toRupees(asked), Math.floor((bill * Math.round(RULES.billCap * 100)) / 100));
  const used = rupees * RULES.pointsPerRupee;
  return { rupees, used, returned: asked - used };
}

export function tierFor(lifetime: number): Pick<Balance, 'tier' | 'nextTier' | 'toNextTier'> {
  const { silver, gold } = RULES.tiers;
  const pick = (tier: Tier, nextTier: Tier | null, at: number) => ({ tier, nextTier, toNextTier: at - lifetime });
  if (lifetime >= gold) return { tier: 'gold', nextTier: null, toNextTier: 0 };
  return lifetime >= silver ? pick('silver', 'gold', gold) : pick('bronze', 'silver', silver);
}

/**
 * Works a shop balance out from its ledger, so no screen can disagree with another.
 * Points unlock after the cooldown, expire after the expiry period, and the oldest are used first.
 * `held` is the amount tied up in a redemption code that is still waiting.
 */
export function balanceOf(entries: Entry[], now: number, held = 0): Balance {
  const lots: { at: number; left: number }[] = [];
  let lifetime = 0;

  const spend = (points: number, at: number) => {
    for (const lot of lots) {
      if (points <= 0) return;
      const usable = lot.at + RULES.cooldownDays * DAY <= at && lot.at + RULES.expiryDays * DAY > at;
      if (!usable) continue;
      const used = Math.min(lot.left, points);
      lot.left -= used;
      points -= used;
    }
  };

  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    if (e.kind === 'redeem') spend(e.points, e.at);
    else {
      lifetime += e.points;
      if (e.points > 0) lots.push({ at: e.at, left: e.points });
      else spend(-e.points, e.at);
    }
  }
  spend(held, now);

  const b = { available: 0, pending: 0, pendingDays: 0, expiring: 0, expiringDays: 0 };
  const daysTo = (t: number) => Math.ceil((t - now) / DAY);
  for (const { at, left } of lots) {
    const unlocks = daysTo(at + RULES.cooldownDays * DAY);
    const expires = daysTo(at + RULES.expiryDays * DAY);
    if (left === 0 || expires <= 0) continue;
    if (unlocks > 0) {
      b.pendingDays ||= unlocks;
      b.pending += left;
      continue;
    }
    b.available += left;
    if (expires <= RULES.expiryWarningDays) {
      b.expiringDays ||= expires;
      b.expiring += left;
    }
  }

  // The first unlock after which enough points are usable. Points that expire before then do not count.
  const usableAt = (t: number) =>
    lots.reduce((n, l) => (l.at + RULES.cooldownDays * DAY <= t && l.at + RULES.expiryDays * DAY > t ? n + l.left : n), 0);
  const unlocks = lots.map((l) => l.at + RULES.cooldownDays * DAY).filter((t) => t > now);
  const ready = [now, ...unlocks].find((t) => usableAt(t) >= RULES.minRedeem);
  // Points from spending today unlock after the cooldown, next to whatever is still valid then.
  const short = RULES.minRedeem - usableAt(now + RULES.cooldownDays * DAY);
  const progress = ready === undefined
    ? { redeemDays: null, spendMore: short * RULES.rupeesPerPoint }
    : { redeemDays: daysTo(ready), spendMore: 0 };
  return { ...b, ...progress, lifetime, ...tierFor(lifetime) };
}
