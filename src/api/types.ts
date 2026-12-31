import type { Alert, Entry, Issue, IssueType, Redemption, Shop, ShopId, Wallet } from '@/domain/types';

/**
 * Everything the customer screens need from the server.
 * `httpApi.ts` asks the server in `server/`, and `mock.ts` answers with sample data when there is none.
 */
export interface Api {
  shops(): Promise<Shop[]>;
  wallets(): Promise<Wallet[]>;
  entries(): Promise<Entry[]>;
  issues(): Promise<Issue[]>;
  alerts(): Promise<{ items: Alert[]; unread: boolean }>;
  markAlertsRead(): Promise<void>;
  /** The code still waiting for a shopkeeper, if there is one. */
  waitingRedemption(): Promise<Redemption | null>;
  redemption(id: string): Promise<Redemption | null>;
  createRedemption(shopId: ShopId, points: number): Promise<Redemption>;
  cancelRedemption(id: string): Promise<void>;
  setName(name: string): Promise<void>;
  createIssue(input: { shopId: ShopId; type: IssueType; text: string }): Promise<Issue>;
}
