import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { NewBill, Staff } from '@/api/shopTypes';
import type { Side } from '@/ui/guard';
import { useDispatch, useSelector } from 'react-redux';

export type Lang = 'en' | 'hi';

/** What belongs to this phone. Anything the server owns lives in TanStack Query instead. */
interface AppState {
  ready: boolean;
  lang: Lang;
  signedIn: boolean;
  phone: string;
  /** Which half of the app this phone shows. */
  side: Side;
  /** The owner's number once the shop has signed in, else empty. */
  shopPhone: string;
  /** The phone is left on the counter: staff unlock it with a PIN and see only bills and discounts. */
  counterMode: boolean;
  /** Who unlocked the counter. Not saved, so a restart locks it again. */
  operator: Staff | null;
  /** Bills typed here that the server has not confirmed yet. */
  unsent: NewBill[];
  toast: { id: number; text: string } | null;
}

const KEY = 'pointswala.app.v1';
const initialState: AppState = { ready: false, lang: 'en', signedIn: false, phone: '', side: 'customer', shopPhone: '', counterMode: false, operator: null, unsent: [], toast: null };

const app = createSlice({
  name: 'app',
  initialState,
  reducers: {
    restored: (s, a: PayloadAction<Partial<AppState>>) => ({ ...s, ...a.payload, ready: true }),
    setLang: (s, a: PayloadAction<Lang>) => void (s.lang = a.payload),
    signedIn: (s, a: PayloadAction<string>) => void ((s.signedIn = true), (s.phone = a.payload)),
    signedOut: (s) => void ((s.signedIn = false), (s.phone = '')),
    setSide: (s, a: PayloadAction<Side>) => void (s.side = a.payload),
    shopSignedIn: (s, a: PayloadAction<string>) => void (s.shopPhone = a.payload),
    shopSignedOut: (s) => void ((s.shopPhone = ''), (s.counterMode = false), (s.operator = null)),
    lockCounter: (s) => void ((s.counterMode = true), (s.operator = null)),
    unlockCounter: (s, a: PayloadAction<Staff>) => void (s.operator = a.payload),
    leaveCounter: (s) => void (s.operator?.owner && ((s.counterMode = false), (s.operator = null))),
    billAdded: (s, a: PayloadAction<NewBill>) => void s.unsent.push(a.payload),
    billSettled: (s, a: PayloadAction<string>) => void (s.unsent = s.unsent.filter((b) => b.id !== a.payload)),
    showToast: (s, a: PayloadAction<string>) => void (s.toast = { id: (s.toast?.id ?? 0) + 1, text: a.payload }),
    hideToast: (s) => void (s.toast = null),
  },
});

export const {
  restored, setLang, signedIn, signedOut, setSide, shopSignedIn, shopSignedOut, lockCounter, unlockCounter, leaveCounter,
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
    const { lang, signedIn, phone, side, shopPhone, counterMode, unsent } = store.getState().app;
    try {
      localStorage.setItem(KEY, JSON.stringify({ lang, signedIn, phone, side, shopPhone, counterMode, unsent }));
    } catch {
      // Same as above.
    }
  });
}
