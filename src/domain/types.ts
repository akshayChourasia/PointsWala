export type ShopId = string;

export type Category = 'grocery' | 'cafe' | 'pharmacy' | 'salon' | 'sweets' | 'general';

export interface Shop {
  id: ShopId;
  name: string;
  initials: string;
  area: string;
  walkMinutes: number;
  category: Category;
  tint: 'indigo' | 'pink' | 'green' | 'coral' | 'amber' | 'teal';
}

/** One line in the ledger. Lines are never edited or removed; a fix is a new line. */
/** `by` is who did it at the shop. Only the shop is shown this. */
export type Entry = { id: string; shopId: ShopId; at: number; by?: string } & (
  /** `bill` is what was paid. `discountId` is the discount used on the same bill, if any. */
  | { kind: 'earn'; points: number; bill: number; discountId?: string }
  /** `points` is what was actually used; `asked` is what the customer requested. */
  | { kind: 'redeem'; points: number; asked: number; bill: number }
  /** Correction by the shop, always with a reason. `points` can be negative. `reverses` is the line it takes back, if any. */
  | { kind: 'adjust'; points: number; reason: string; reverses?: string }
);

export type Tier = 'bronze' | 'silver' | 'gold';

export interface Balance {
  available: number;
  pending: number;
  /** Days until the first pending points unlock. */
  pendingDays: number;
  /** Available points that expire within the warning window. */
  expiring: number;
  expiringDays: number;
  /** Days until there are enough usable points for a discount: 0 is now, null means more spending is needed. */
  redeemDays: number | null;
  /** Rupees still to spend for the smallest discount. Locked points already count. */
  spendMore: number;
  lifetime: number;
  tier: Tier;
  nextTier: Tier | null;
  toNextTier: number;
}

export interface Wallet {
  shop: Shop;
  balance: Balance;
}

export type RedemptionStatus = 'waiting' | 'approved' | 'expired' | 'cancelled';

export interface Redemption {
  id: string;
  shopId: ShopId;
  code: string;
  asked: number;
  expiresAt: number;
  status: RedemptionStatus;
  /** Set once approved. */
  bill?: number;
  applied?: number;
  /** Points earned on the amount paid. */
  earned?: number;
}

/** Why signing in did not work. */
export type LoginProblem = 'wrong_code' | 'code_ended' | 'too_many' | 'no_shop' | 'codes_not_set_up';

export type IssueType = 'missing' | 'balance' | 'redeem' | 'other';

export interface Issue {
  id: string;
  shopId: ShopId;
  type: IssueType;
  text: string;
  at: number;
  resolvedAt?: number;
  reply?: { text: string; at: number };
}

export type Alert = { id: string; at: number; shopId: ShopId } & (
  | { kind: 'earned'; points: number }
  | { kind: 'expiring'; points: number; days: number }
  | { kind: 'tier'; tier: Tier }
  | { kind: 'resolved'; issueId: string }
);
