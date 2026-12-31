'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

/** How many screens deep we are, so Back never leaves the app. */
let steps = 0;

export function useCountSteps() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else steps++;
  }, [path]);
  useEffect(() => {
    // Also covers the phone's own back button. The move itself is counted above, hence two.
    const back = () => void (steps = Math.max(-1, steps - 2));
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
}

/** Swaps the current screen for another, without adding a step to go back through. */
export function useReplace() {
  const router = useRouter();
  return useCallback((href: string) => {
    steps--;
    router.replace(href);
  }, [router]);
}

/** Goes back one screen, or to `fallback` when the app was opened on this one from a link. */
export function useGoBack() {
  const router = useRouter();
  const replace = useReplace();
  return (fallback: string) => (steps > 0 ? router.back() : replace(fallback));
}
