import { DAY } from '@/domain/rules';
import type { Alert, Entry, Issue, Shop } from '@/domain/types';

/** Which sample customer the demo shows. */
export type Persona = 'regular' | 'first' | 'empty';

export const CUSTOMER = 'Ankit Sharma';

export const SHOPS: Shop[] = [
  { id: 'sharma', name: 'Sharma Kirana Store', initials: 'SK', area: 'MG Road', walkMinutes: 1, category: 'grocery', tint: 'indigo' },
  { id: 'cafe', name: 'Cafe Delight', initials: 'CD', area: 'MG Road', walkMinutes: 2, category: 'cafe', tint: 'pink' },
  { id: 'nagar', name: 'Nagar Pharmacy', initials: 'NP', area: 'MG Road', walkMinutes: 2, category: 'pharmacy', tint: 'green' },
  { id: 'newlook', name: 'New Look Salon', initials: 'NL', area: 'MG Road', walkMinutes: 5, category: 'salon', tint: 'coral' },
  { id: 'gupta', name: 'Gupta Sweets', initials: 'GS', area: 'MG Road', walkMinutes: 6, category: 'sweets', tint: 'amber' },
  { id: 'verma', name: 'Verma General Store', initials: 'VG', area: 'Station Road', walkMinutes: 8, category: 'general', tint: 'teal' },
];

export interface SampleData {
  entries: Entry[];
  issues: Issue[];
  alerts: Alert[];
}

export function sampleFor(persona: Persona, now: number): SampleData {
  if (persona === 'empty') return { entries: [], issues: [], alerts: [] };

  let n = 0;
  const ago = (days: number) => now - days * DAY;
  const earn = (shopId: string, days: number, bill: number): Entry => ({
    id: `e${++n}`, shopId, at: ago(days), kind: 'earn', bill, points: bill / 10,
  });
  const redeem = (shopId: string, days: number, points: number, bill: number): Entry => ({
    id: `e${++n}`, shopId, at: ago(days), kind: 'redeem', points, asked: 1000, bill,
  });

  const justNow = earn('sharma', 15 / 1440, 500);
  const earned: Alert = { id: 'a1', at: justNow.at, shopId: 'sharma', kind: 'earned', points: 50 };
  if (persona === 'first') return { entries: [justNow], issues: [], alerts: [earned] };

  return {
    entries: [
      justNow,
      earn('sharma', 2, 700),
      redeem('sharma', 1, 300, 150),
      earn('sharma', 11, 1200),
      earn('sharma', 60, 3800),
      earn('sharma', 120, 4600),
      earn('sharma', 168, 3600),

      earn('cafe', 1, 610),
      earn('cafe', 3, 690),
      { id: `e${++n}`, shopId: 'cafe', at: ago(18), kind: 'adjust', points: 20, reason: 'Bill was ₹280, entered as ₹80' },
      earn('cafe', 20, 80),
      earn('cafe', 60, 2920),
      earn('cafe', 90, 2600),
      earn('cafe', 150, 300),

      earn('nagar', 4, 1400),
      redeem('nagar', 11, 1000, 640),
      earn('nagar', 45, 3000),
      earn('nagar', 75, 4500),
      earn('nagar', 110, 6200),
    ],
    issues: [
      { id: 'i1', shopId: 'sharma', type: 'missing', at: ago(1), text: 'I paid ₹500 yesterday but no points showed up on my wallet.' },
      {
        id: 'i2', shopId: 'cafe', type: 'balance', at: ago(19), resolvedAt: ago(18),
        text: 'My bill was ₹280 but I got only 8 points.',
        reply: { text: 'Sorry, the bill was entered as ₹80. I have added the missing 20 points.', at: ago(18) },
      },
    ],
    alerts: [
      earned,
      { id: 'a2', at: ago(0.3), shopId: 'sharma', kind: 'expiring', points: 60, days: 12 },
      { id: 'a3', at: ago(18), shopId: 'cafe', kind: 'resolved', issueId: 'i2' },
      { id: 'a4', at: ago(45), shopId: 'nagar', kind: 'tier', tier: 'silver' },
    ],
  };
}
