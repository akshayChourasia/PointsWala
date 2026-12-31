import { applyCap, balanceOf, RULES } from '@/domain/rules';
import type { Redemption } from '@/domain/types';
import { sampleFor, SHOPS, type Persona, type SampleData } from './sample';
import type { Api } from './types';

const KEY = 'pointswala.sample.v2';

interface Db extends SampleData {
  persona: Persona;
  alertsRead: boolean;
  redemptions: Redemption[];
}

const fresh = (persona: Persona): Db => ({
  ...sampleFor(persona, Date.now()),
  persona,
  alertsRead: persona === 'empty',
  redemptions: [],
});

let db: Db | undefined;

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

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // See load().
  }
}

/** Lapses codes whose time has run out, as the server would. */
function current(): Db {
  const d = load();
  for (const r of d.redemptions) {
    if (r.status === 'waiting' && r.expiresAt <= Date.now()) r.status = 'expired';
  }
  return d;
}

const waiting = () => current().redemptions.find((r) => r.status === 'waiting') ?? null;

function balance(shopId: string) {
  const held = waiting();
  const entries = current().entries.filter((e) => e.shopId === shopId);
  return balanceOf(entries, Date.now(), held?.shopId === shopId ? held.asked : 0);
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

  createIssue: async (input) => {
    const issue = { id: `i${Date.now()}`, at: Date.now(), ...input };
    load().issues.push(issue);
    save();
    return issue;
  },
};

/** Stands in for the shopkeeper's side, which is not built yet. Used only by the demo sheet. */
export const demo = {
  persona: () => load().persona,
  reset(persona: Persona) {
    db = fresh(persona);
    save();
  },
  approve(bill: number) {
    const r = waiting();
    if (!r) return;
    const { rupees, used } = applyCap(r.asked, bill);
    Object.assign(r, { status: 'approved', bill, applied: rupees });
    load().entries.push({ id: `e${Date.now()}`, shopId: r.shopId, at: Date.now(), kind: 'redeem', points: used, asked: r.asked, bill });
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
