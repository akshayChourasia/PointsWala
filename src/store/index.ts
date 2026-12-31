import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';

export type Lang = 'en' | 'hi';

/** What belongs to this phone. Anything the server owns lives in TanStack Query instead. */
interface AppState {
  ready: boolean;
  lang: Lang;
  signedIn: boolean;
  phone: string;
  toast: { id: number; text: string } | null;
}

const KEY = 'pointswala.app.v1';
const initialState: AppState = { ready: false, lang: 'en', signedIn: false, phone: '', toast: null };

const app = createSlice({
  name: 'app',
  initialState,
  reducers: {
    restored: (s, a: PayloadAction<Partial<AppState>>) => ({ ...s, ...a.payload, ready: true }),
    setLang: (s, a: PayloadAction<Lang>) => void (s.lang = a.payload),
    signedIn: (s, a: PayloadAction<string>) => void ((s.signedIn = true), (s.phone = a.payload)),
    signedOut: (s) => void ((s.signedIn = false), (s.phone = '')),
    showToast: (s, a: PayloadAction<string>) => void (s.toast = { id: (s.toast?.id ?? 0) + 1, text: a.payload }),
    hideToast: (s) => void (s.toast = null),
  },
});

export const { restored, setLang, signedIn, signedOut, showToast, hideToast } = app.actions;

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
    const { lang, signedIn, phone } = store.getState().app;
    try {
      localStorage.setItem(KEY, JSON.stringify({ lang, signedIn, phone }));
    } catch {
      // Same as above.
    }
  });
}
