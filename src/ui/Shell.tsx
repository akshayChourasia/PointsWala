'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Clock, Headset, House, Menu, ScrollText, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { ApiError } from '@/api/http';
import { LIVE } from '@/api/live';
import { CounterKeeper } from '@/counter/CounterKeeper';
import { DemoBar } from '@/demo/DemoBar';
import { useI18n } from '@/i18n';
import { hideToast, restoreAndPersist, store, useApp, useAppDispatch } from '@/store';
import { redirectFor } from './guard';
import { cx } from './kit';
import { useCountSteps, useReplace } from './nav';

const TABS = [
  { href: '/wallet/', key: 'wallet', Icon: Wallet },
  { href: '/history/', key: 'history', Icon: Clock },
  { href: '/support/', key: 'support', Icon: Headset },
] as const;
const SHOP_TABS = [
  { href: '/counter/', key: 'home', Icon: House },
  { href: '/counter/customers/', key: 'customers', Icon: Users },
  { href: '/counter/ledger/', key: 'ledger', Icon: ScrollText },
  { href: '/counter/more/', key: 'more', Icon: Menu },
] as const;

/** Weak signal gets another try. When the server says no, asking again would not help. */
const retry = (failures: number, e: Error) => !(e instanceof ApiError) && failures < 2;

const clean = (path: string) => (path.endsWith('/') ? path : `${path}/`);

export function Shell({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { networkMode: 'always', retry }, mutations: { networkMode: 'always' } } }));
  // The website page is a normal wide page, without the phone frame, tabs or sign-in.
  const site = clean(usePathname()) === '/home/';
  useEffect(restoreAndPersist, []);
  return (
    <Provider store={store}>
      <QueryClientProvider client={client}>
        {site ? children : <Frame>{children}</Frame>}
      </QueryClientProvider>
    </Provider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const ready = useApp((s) => s.ready);
  const counterMode = useApp((s) => s.counterMode);
  const path = clean(usePathname());
  const replace = useReplace();
  const main = useRef<HTMLElement>(null);
  useCountSteps();

  const target = useApp((s) => redirectFor(s, path));
  const tabs = path.startsWith('/counter/')
    ? counterMode ? [] : SHOP_TABS.map((tab) => ({ ...tab, name: t.counter.nav[tab.key] }))
    : TABS.map((tab) => ({ ...tab, name: t.nav[tab.key] }));
  useEffect(() => {
    if (ready && target) replace(target);
  }, [ready, target, replace]);

  useEffect(() => void (document.documentElement.lang = lang), [lang]);
  // Newer browsers return a promise from scrollTo, which an effect must not return.
  useEffect(() => void main.current?.scrollTo(0, 0), [path]);

  return (
    <div className="relative mx-auto flex h-dvh max-w-[440px] flex-col overflow-hidden bg-page pt-[env(safe-area-inset-top)] sm:shadow-2xl">
      {!LIVE && <DemoBar />}
      <main ref={main} className="flex flex-1 flex-col overflow-y-auto px-4 pb-6">
        {ready && !target && <Suspense>{children}</Suspense>}
      </main>
      <Toast />
      {ready && <CounterKeeper />}
      {ready && !target && tabs.some((tab) => tab.href === path) && (
        <nav className="flex rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_#0000000f]">
          {tabs.map(({ href, name, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === path ? 'page' : undefined}
              className={cx('flex min-h-18 flex-1 flex-col items-center justify-center gap-1 text-sm font-semibold', href === path ? 'text-brand' : 'text-soft')}
            >
              <Icon aria-hidden />
              {name}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

function Toast() {
  const toast = useApp((s) => s.toast);
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => dispatch(hideToast()), 4000);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);
  return (
    <div role="status" className="pointer-events-none absolute inset-x-4 bottom-24 z-10">
      {toast && <p key={toast.id} className="animate-rise rounded-2xl bg-ink px-5 py-4 text-center font-medium text-white">{toast.text}</p>}
    </div>
  );
}
