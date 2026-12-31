import type { Shop } from '@/domain/types';
import type { Side } from '@/ui/guard';
import { call } from './http';
import { LIVE } from './live';
import { savePins } from './offlinePins';
import { CUSTOMER, SHOPS } from './sample';
import { MY_SHOP, OWNER } from './shopSample';

/** What signing in gives. `shop` is set on the shop side only, and `name` is then the owner's. */
export interface Account {
  token: string;
  name: string;
  shop: Shop | null;
}

interface SessionApi {
  sendCode(phone: string): Promise<void>;
  verify(input: { phone: string; code: string; side: Side }): Promise<Account>;
  signOut(side: Side): Promise<void>;
}

const http: SessionApi = {
  sendCode: (phone) => call(null, 'POST', '/login/code', { phone }),
  verify: (input) => call(null, 'POST', '/login/verify', input),
  signOut: async (side) => {
    if (side === 'shop') savePins(null);
    // Without signal the phone still forgets the sign-in, which is what matters here.
    await call(side, 'POST', '/logout').catch(() => {});
  },
};

/** Any number and any code work. */
const sample: SessionApi = {
  sendCode: async () => {},
  verify: async ({ side }) =>
    side === 'shop'
      ? { token: 'sample', name: OWNER, shop: SHOPS.find((s) => s.id === MY_SHOP)! }
      : { token: 'sample', name: CUSTOMER, shop: null },
  signOut: async () => {},
};

export const session = LIVE ? http : sample;
