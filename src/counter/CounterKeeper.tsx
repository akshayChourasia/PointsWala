import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { shopApi } from '@/api/shopHooks';
import { lockCounter, useApp, useAppDispatch } from '@/store';
import { sendUnsent } from './unsent';

const IDLE_MS = 60_000;
const RETRY_MS = 5_000;

/** Works in the background on every screen: sends saved bills, tells the server when the counter is locked, and locks a counter phone left alone. */
export function CounterKeeper() {
  const client = useQueryClient();
  const dispatch = useAppDispatch();
  const waiting = useApp((s) => s.unsent.length > 0);
  const locked = useApp((s) => s.shopToken !== '' && s.counterMode && s.operator === null);
  const open = useApp((s) => s.side === 'shop' && s.counterMode && s.operator !== null);

  useEffect(() => {
    if (!waiting) return;
    const send = () => void sendUnsent().then((sent) => {
      if (sent) client.invalidateQueries();
    });
    send();
    const timer = setInterval(send, RETRY_MS);
    window.addEventListener('online', send);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', send);
    };
  }, [waiting, client]);

  useEffect(() => {
    if (!locked) return;
    let timer: ReturnType<typeof setTimeout>;
    let over = false;
    // Until this arrives, the server still takes the phone for the last person's.
    const tell = () => shopApi.lock().catch(() => {
      if (!over) timer = setTimeout(tell, RETRY_MS);
    });
    tell();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [locked]);

  useEffect(() => {
    if (!open) return;
    let timer: ReturnType<typeof setTimeout>;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(() => dispatch(lockCounter()), IDLE_MS);
    };
    restart();
    const signs = ['pointerdown', 'keydown'] as const;
    signs.forEach((s) => window.addEventListener(s, restart));
    return () => {
      clearTimeout(timer);
      signs.forEach((s) => window.removeEventListener(s, restart));
    };
  }, [open, dispatch]);

  return null;
}
