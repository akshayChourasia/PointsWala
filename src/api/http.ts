import { sessionEnded, store } from '@/store';
import type { Side } from '@/ui/guard';
import { API_URL } from './live';

/** The server said no. `message` is its short reason, such as `code_waiting`. */
export class ApiError extends Error {
  constructor(problem: string, readonly seconds?: number) {
    super(problem);
  }
}

const SIGNAL_MS = 15_000;

/** What the screens look for when there is no signal. */
export const NO_SIGNAL = 'No connection';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Sends one request. `as` picks whose sign-in goes with it, because one phone can hold both. */
export async function call<T>(as: Side | null, method: Method, path: string, body?: object): Promise<T> {
  const { token, shopToken } = store.getState().app;
  const mine = as === 'shop' ? shopToken : as === 'customer' ? token : '';
  if (as && !mine) throw new ApiError('signed_out');
  let res: Response;
  let data;
  try {
    res = await fetch(`${API_URL}/v1${path}`, {
      method,
      headers: { ...(mine && { Authorization: `Bearer ${mine}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(SIGNAL_MS),
    });
    const text = await res.text();
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new Error(NO_SIGNAL);
  }
  if (res.ok) return data as T;
  if (res.status === 401 && as) store.dispatch(sessionEnded({ side: as, token: mine }));
  throw new ApiError(data?.problem ?? 'failed', data?.seconds);
}
