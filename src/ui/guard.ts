export type Side = 'customer' | 'shop';

interface Where {
  side: Side;
  signedIn: boolean;
  shopPhone: string;
  counterMode: boolean;
  operator: object | null;
}

/** All that staff can open while the phone is in counter mode. */
const COUNTER_PATHS = ['/counter/', '/counter/bill/', '/counter/discount/'];

/** Where to go instead when this phone may not show `path`, or null when it may. */
export function redirectFor({ side, signedIn, shopPhone, counterMode, operator }: Where, path: string): string | null {
  const to = (target: string) => (path === target ? null : target);
  if (side === 'customer') {
    if (!signedIn) return to('/');
    return path === '/' || path.startsWith('/counter/') ? '/wallet/' : null;
  }
  if (!shopPhone) return to('/counter/login/');
  if (counterMode && !operator) return to('/counter/lock/');
  if (counterMode) return COUNTER_PATHS.includes(path) ? null : '/counter/';
  const closed = !path.startsWith('/counter/') || path === '/counter/login/';
  return closed ? '/counter/' : null;
}
