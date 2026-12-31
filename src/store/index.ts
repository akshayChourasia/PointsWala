import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Account } from '@/api/session';
import type { NewBill, Staff } from '@/api/shopTypes';
import type { Shop } from '@/domain/types';
import type { Side } from '@/ui/guard';
import { useDispatch, useSelector } from 'react-redux';

export type Lang = 'en' | 'hi';

/** Bills wait for the shop they were typed at, even if another one signs in on this phone. */
export type UnsentBill = NewBill & { shopId: string };

/** What belongs to this phone. Anything the server owns lives in TanStack Query instead. */
interface AppState {
  ready: boolean;
  lang: Lang;
  signedIn: boolean;
  phone: string;
  /** Proves the sign-in to the server. */
  token: string;
  /** Empty until the customer gives one. */
  name: string;
  /** Which half of the app this phone shows. */
  side: Side;
  /** The owner's number once the shop has signed in, else empty. */
  shopPhone: string;
  shopToken: string;
  shop: Shop | null;
  /** The owner's name. */
  owner: string;
  /** The phone is left on the counter: staff unlock it with a PIN and see only bills and discounts. */
  counterMode: boolean;
  /** Who unlocked the counter. Not saved, so a restart locks it again. */
  operator: Staff | null;
  /** Bills typed here that the server has not confirmed yet. */
  unsent: UnsentBill[];
  toast: { id: number; text: string } | null;
}

const KEY = 'pointswala.app.v2';
const initialState: AppState = {
  ready: false, lang: 'en', signedIn: false, phone: '', token: '', name: '', side: 'customer',
  shopPhone: '', shopToken: '', shop: null, owner: '', counterMode: false, operator: null, unsent: [], toast: null,
};

const customerOut = { signedIn: false, phone: '', token: '', name: '' };
const shopOut = { shopPhone: '', shopToken: '', shop: null, owner: '', counterMode: false, operator: null };

const app = createSlice({
  name: 'app',
  initialState,
  reducers: {
    restored: (s, a: PayloadAction<Partial<AppState>>) => ({ ...s, ...a.payload, ready: true }),
    setLang: (s, a: PayloadAction<Lang>) => void (s.lang = a.payload),
    signedIn: (s, { payload: { phone, token, name } }: PayloadAction<Account & { phone: string }>) => ({ ...s, signedIn: true, phone, token, name }),
    signedOut: (s) => ({ ...s, ...customerOut }),
    named: (s, a: PayloadAction<string>) => void (s.name = a.payload),
    setSide: (s, a: PayloadAction<Side>) => void (s.side = a.payload),
    shopSignedIn: (s, { payload: { phone, token, name, shop } }: PayloadAction<Account & { phone: string }>) =>
      ({ ...s, shopPhone: phone, shopToken: token, owner: name, shop }),
    shopSignedOut: (s) => ({ ...s, ...shopOut }),
    /** The server no longer knows a sign-in. A late answer about an older one changes nothing. */
    sessionEnded: (s, { payload: { side, token } }: PayloadAction<{ side: Side; token: string }>) => {
      if (side === 'customer') return s.token === token ? { ...s, ...customerOut } : s;
      return s.shopToken === token ? { ...s, ...shopOut } : s;
    },
    lockCounter: (s) => void ((s.counterMode = true), (s.operator = null)),
    unlockCounter: (s, a: PayloadAction<Staff>) => void (s.operator = a.payload),
    leaveCounter: (s) => void (s.operator?.owner && ((s.counterMode = false), (s.operator = null))),
    billAdded: (s, a: PayloadAction<UnsentBill>) => void s.unsent.push(a.payload),
    billSettled: (s, a: PayloadAction<string>) => void (s.unsent = s.unsent.filter((b) => b.id !== a.payload)),
    showToast: (s, a: PayloadAction<string>) => void (s.toast = { id: (s.toast?.id ?? 0) + 1, text: a.payload }),
    hideToast: (s) => void (s.toast = null),
  },
});

export const {
  restored, setLang, signedIn, signedOut, named, setSide, shopSignedIn, shopSignedOut, sessionEnded, lockCounter, unlockCounter, leaveCounter,
  billAdded, billSettled, showToast, hideToast,
} = app.actions;

export const store = configureStore({ reducer: { app: app.reducer } });

export const useApp = <T,>(pick: (s: AppState) => T) =>
  useSelector((s: ReturnType<typeof store.getState>) => pick(s.app));
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();

/** Loads what was saved on this phone, then keeps saving. Runs once, in the browser. */
export function restoreAndPersist() {
  if (store.getState().app.ready) return;
  let saved: Partial<AppState> = { lang: navigator.language.startsWith('hi') ? 'hi' : 'en' };
  try {
    saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    // Storage can be blocked. Start fresh.
  }
  store.dispatch(restored(saved));
  store.subscribe(() => {
    const { ready: _, operator: __, toast: ___, ...kept } = store.getState().app;
    try {
      localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      // Same as above.
    }
  });
}
