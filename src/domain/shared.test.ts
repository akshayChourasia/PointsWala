import { expect, it } from 'vitest';
import cases from '../../server/tests/rules_cases.json';
import { standing } from './ledger';
import { applyCap, balanceOf } from './rules';
import type { Entry } from './types';

// The server checks the same file in server/tests/test_rules.py. A rule changed on one side only fails here or there.
it('agrees with the server', () => {
  for (const c of cases.balances) expect(balanceOf(standing(c.entries as Entry[]), c.now, c.held)).toEqual(c.balance);
  for (const [asked, bill, rupees] of cases.caps) expect(applyCap(asked!, bill!).rupees).toBe(rupees);
});
