import type { Balance, Entry, Issue, Redemption } from '@/domain/types';

export interface ShopCustomer {
  id: string;
  name: string;
  phone: string;
  balance: Balance;
  lastAt: number;
}
export type ShopEntry = Entry & { customerId: string };
export type ShopIssue = Issue & { customerId: string };

export interface Staff {
  id: string;
  name: string;
  owner?: boolean;
}

/** A bill as typed at the counter. The id is made on the phone, so sending it twice adds it once. */
export interface NewBill {
  id: string;
  phone: string;
  bill: number;
  at: number;
  by: string;
}

export type CodeProblem = 'unknown' | 'ended' | 'used' | 'otherShop';
export type CodeLookup = { problem: CodeProblem } | { redemption: Redemption; customer: Pick<ShopCustomer, 'name' | 'phone'> };

/**
 * Everything the shopkeeper screens need from the server.
 * Anything that changes data fails when there is no signal. Only bills are kept and sent later.
 */
export interface ShopApi {
  customers(): Promise<ShopCustomer[]>;
  customerByPhone(phone: string): Promise<ShopCustomer | null>;
  entries(): Promise<ShopEntry[]>;
  issues(): Promise<ShopIssue[]>;
  staff(): Promise<Staff[]>;
  addBill(bill: NewBill): Promise<void>;
  findCode(code: string): Promise<CodeLookup>;
  approveCode(input: { id: string; bill: number; by: string }): Promise<Redemption>;
  /**
   * Adds a correction. With `reverses`, it takes back that line, and with a discount also the points
   * earned on the same bill. `points` is then ignored.
   */
  correct(input: { customerId: string; points: number; reason: string; by: string; reverses?: string }): Promise<void>;
  replyToIssue(input: { id: string; text: string }): Promise<void>;
  /** Leaves the phone to staff: until the owner's PIN and `leave`, the server takes only bills and discounts from it. */
  lock(): Promise<void>;
  leave(): Promise<void>;
  /** Null when the PIN is wrong. */
  checkPin(pin: string): Promise<Staff | null>;
  addStaff(name: string): Promise<{ id: string; pin: string }>;
  newPin(id: string): Promise<{ id: string; pin: string }>;
  removeStaff(id: string): Promise<void>;
}
