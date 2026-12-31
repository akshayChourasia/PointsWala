/**
 * Stand-ins for next/link and next/navigation, used only by the one-file preview.
 * A preview page has a single address, so the current screen is kept in memory.
 */
import { useMemo, useSyncExternalStore, type ComponentProps } from 'react';

/** `npm run preview:site` starts on the website page instead of the app. */
const stack = [import.meta.env.VITE_START ?? '/'];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
const here = () => stack.at(-1)!;
const subscribe = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));

const router = {
  push: (href: string) => (stack.push(href), changed()),
  replace: (href: string) => (stack.splice(-1, 1, href), changed()),
  back: () => {
    if (stack.length < 2) return;
    stack.pop();
    window.dispatchEvent(new PopStateEvent('popstate'));
    changed();
  },
};

const useHere = () => useSyncExternalStore(subscribe, here, here);
export const useRouter = () => router;
export const usePathname = () => useHere().split('?')[0]!;
export function useSearchParams() {
  const query = useHere().split('?')[1] ?? '';
  return useMemo(() => new URLSearchParams(query), [query]);
}

export default function Link({ href, replace, ...p }: ComponentProps<'a'> & { href: string; replace?: boolean }) {
  return (
    <a
      {...p}
      href="#"
      onClick={(e) => {
        p.onClick?.(e);
        e.preventDefault();
        router[replace ? 'replace' : 'push'](href);
      }}
    />
  );
}
