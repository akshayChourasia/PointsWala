import { shopApi } from '@/api/shopHooks';
import { billSettled, store } from '@/store';

let running: Promise<number> | null = null;

/** Sends saved bills, oldest first, and stops at the first failure. Resolves to how many went. */
export function sendUnsent() {
  return (running ??= run().finally(() => (running = null)));
}

async function run() {
  let sent = 0;
  for (;;) {
    const { unsent, shop } = store.getState().app;
    const next = unsent.find((b) => b.shopId === shop?.id);
    if (!next) return sent;
    try {
      await shopApi.addBill(next);
    } catch {
      return sent;
    }
    store.dispatch(billSettled(next.id));
    sent++;
  }
}
