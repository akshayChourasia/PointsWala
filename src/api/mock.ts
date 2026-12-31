import { standing } from '@/domain/ledger';
import { applyCap, balanceOf, pointsFor, RULES } from '@/domain/rules';
import type { Redemption } from '@/domain/types';
import { sampleFor, SHOPS, type Persona, type SampleData } from './sample';
import { MY_SHOP, shopSampleFor, type ShopSample } from './shopSample';
import type { Api } from './types';

const KEY = 'pointswala.sample.v3';

interface Db extends SampleData {
  persona: Persona;
  alertsRead: boolean;
  redemptions: Redemption[];
  /** The other customers and the staff of the sample shop. */
  counter: ShopSample;
  /** The sample customer's number, so a bill added for it reaches their wallet. */
  phone: string;
  weakSignal: boolean;
}

const fresh = (persona: Persona): Db => ({
  ...sampleFor(persona, Date.now()),
  persona,
  alertsRead: persona === 'empty',
  redemptions: [],
  counter: shopSampleFor(Date.now()),
  phone: db?.phone ?? '9000000001',
  weakSignal: false,
});

let db: Db | undefined;

// Lets the customer and the shopkeeper be open side by side in two tabs.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === KEY && (db = undefined));

function load(): Db {
  if (db) return db;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) db = JSON.parse(saved) as Db;
  } catch {
    // Storage can be blocked. The sample still works, it just resets on reload.
  }
  return (db ??= fresh('regular'));
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // See load().
  }
}

/** Lapses codes whose time has run out, as the server would. */
export function current(): Db {
  const d = load();
  for (const r of d.redemptions) {
    if (r.status === 'waiting' && r.expiresAt <= Date.now()) r.status = 'expired';
  }
  return d;
}

export const waiting = () => current().redemptions.find((r) => r.status === 'waiting') ?? null;

export function balance(shopId: string) {
  const held = waiting();
  const entries = current().entries.filter((e) => e.shopId === shopId);
  return balanceOf(standing(entries), Date.now(), held?.shopId === shopId ? held.asked : 0);
}

function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

export const mockApi: Api = {
  shops: async () => SHOPS,

  wallets: async () => {
    const mine = new Set(current().entries.map((e) => e.shopId));
    return SHOPS.filter((s) => mine.has(s.id)).map((shop) => ({ shop, balance: balance(shop.id) }));
  },

  entries: async () => [...current().entries].sort((a, b) => b.at - a.at),
  issues: async () => [...current().issues].sort((a, b) => b.at - a.at),
  alerts: async () => ({
    items: [...current().alerts].sort((a, b) => b.at - a.at),
    unread: !current().alertsRead,
  }),
  markAlertsRead: async () => {
    load().alertsRead = true;
    save();
  },

  waitingRedemption: async () => structuredClone(waiting()),
  redemption: async (id) => structuredClone(current().redemptions.find((r) => r.id === id) ?? null),

  createRedemption: async (shopId, points) => {
    if (waiting()) throw new Error('A code is already waiting');
    if (points < RULES.minRedeem || points > balance(shopId).available) throw new Error('Points not available');
    const r: Redemption = {
      id: `r${Date.now()}`,
      shopId,
      code: newCode(),
      asked: points,
      expiresAt: Date.now() + RULES.codeMinutes * 60_000,
      status: 'waiting',
    };
    load().redemptions.push(r);
    save();
    return structuredClone(r);
  },

  cancelRedemption: async (id) => {
    const r = waiting();
    if (r?.id !== id) return;
    r.status = 'cancelled';
    save();
  },

  setName: async () => {},

  createIssue: async (input) => {
    const issue = { id: `i${Date.now()}`, at: Date.now(), ...input };
    load().issues.push(issue);
    save();
    return issue;
  },
};

/** Applies the bill to the waiting code, as the server does when the shop confirms. */
export function approveWaiting(bill: number, by?: string) {
  const r = waiting();
  if (!r) return null;
  const { rupees, used } = applyCap(r.asked, bill);
  const paid = bill - rupees;
  const earned = pointsFor(paid);
  Object.assign(r, { status: 'approved', bill, applied: rupees, earned });
  const line = { id: `e${Date.now()}`, shopId: r.shopId, at: Date.now(), by };
  load().entries.push({ ...line, kind: 'redeem', points: used, asked: r.asked, bill });
  if (earned > 0) load().entries.push({ ...line, id: `${line.id}p`, kind: 'earn', points: earned, bill: paid, discountId: line.id });
  save();
  return r;
}

/** What the demo sheet can do. */
export const demo = {
  persona: () => load().persona,
  reset(persona: Persona) {
    db = fresh(persona);
    save();
  },
  approve: (bill: number) => void approveWaiting(bill),
  /** The sample customer asks for the smallest discount at the sample shop, if they have the points. */
  ask: async () => {
    if (balance(MY_SHOP).available >= RULES.minRedeem) await mockApi.createRedemption(MY_SHOP, RULES.minRedeem);
  },
  staff: () => current().counter.staff,
  weakSignal: () => load().weakSignal,
  setWeakSignal(on: boolean) {
    load().weakSignal = on;
    save();
  },
  setPhone(phone: string) {
    load().phone = phone;
    save();
  },
  expire() {
    const r = waiting();
    if (!r) return;
    r.expiresAt = Date.now();
    current();
    save();
  },
};
