'use client';
import { Bell, ChevronRight, QrCode, Store, User } from 'lucide-react';
import Link from 'next/link';
import { useAlerts, useShops, useWaitingRedemption, useWallets } from '@/api/hooks';
import { initialsOf, prettyPhone } from '@/counter/ui';
import { toRupees } from '@/domain/rules';
import type { Redemption, Shop, Wallet } from '@/domain/types';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { List, Pending, SectionTitle } from '@/ui/kit';
import { RedeemProgress } from '@/ui/RedeemProgress';
import { NearbyRow, WalletRow } from '@/ui/ShopRows';
import { Ticket } from '@/ui/Ticket';
import { clock, useCountdown } from '@/ui/time';

export default function WalletHome() {
  const wallets = useWallets();
  const shops = useShops();
  const code = useWaitingRedemption().data;
  const { t } = useI18n();
  if (!wallets.data || !shops.data) return <Pending queries={[wallets, shops]} />;

  const mine = wallets.data;
  const others = shops.data.filter((s) => !mine.some((w) => w.shop.id === s.id));
  // Until some shop has a discount ready, show how close the nearest one is.
  const closest = mine.some((w) => w.balance.redeemDays === 0) || code
    ? undefined
    : [...mine].sort((a, b) => b.balance.available + b.balance.pending - a.balance.available - a.balance.pending)[0];
  const codeShop = shops.data.find((s) => s.id === code?.shopId);

  const yours = mine.length > 0 && (
    <>
      <SectionTitle href={mine.length > 3 ? '/stores/' : undefined}>{t.wallet.stores}</SectionTitle>
      <List>{mine.slice(0, 3).map((w) => <WalletRow key={w.shop.id} wallet={w} />)}</List>
    </>
  );
  // A customer with one shop or none has not seen that the number works elsewhere, so that comes first.
  const isNew = mine.length < 2;
  return (
    <>
      <Hello />
      {mine.length > 0 ? <Totals wallets={mine} /> : <NoPoints />}
      {closest && <div className="mt-3"><RedeemProgress balance={closest.balance} title={closest.shop.name} /></div>}
      {code && codeShop && <CodeBanner code={code} shop={codeShop} />}
      {isNew ? (
        <>
          {mine.length > 0 && (
            <div className="mt-7 mb-3">
              <h2 className="text-xl font-bold">{t.wallet.pitchFirst}</h2>
              <p className="mt-1 text-soft">{t.wallet.pitchFirstSub}</p>
            </div>
          )}
          {mine.length === 0 && <SectionTitle>{t.wallet.nearby}</SectionTitle>}
          <List>{others.map((s) => <NearbyRow key={s.id} shop={s} />)}</List>
          {yours}
        </>
      ) : (
        <>
          <Link href="/nearby/" className="mt-3 flex items-center gap-4 rounded-3xl bg-mint-deep p-4">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand"><Store /></span>
            <span className="flex-1">
              <span className="block font-semibold">{t.wallet.pitch}</span>
              <span className="block text-sm">{t.wallet.pitchSub}</span>
            </span>
            <ChevronRight aria-hidden className="shrink-0 text-brand" />
          </Link>
          {yours}
          <SectionTitle href="/nearby/">{t.wallet.nearby}</SectionTitle>
          <List>{others.slice(0, 2).map((s) => <NearbyRow key={s.id} shop={s} />)}</List>
        </>
      )}
    </>
  );
}

function Hello() {
  const { t } = useI18n();
  const unread = useAlerts().data?.unread;
  const name = useApp((s) => s.name);
  const phone = useApp((s) => s.phone);
  const who = name || prettyPhone(phone);
  return (
    <header className="flex items-center justify-between gap-3 py-4">
      <Link href="/profile/" aria-label={`${t.wallet.profile}, ${who}`} className="flex items-center gap-3">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-brand-deep font-bold text-white">
          {name ? initialsOf(name) : <User />}
        </span>
        <span>
          <span className="block text-sm text-soft">{t.wallet.hello}</span>
          <span className="block text-lg font-semibold">{who}</span>
        </span>
      </Link>
      <Link href="/alerts/" aria-label={unread ? t.wallet.alertsNew : t.wallet.alerts} className="relative grid size-12 place-items-center rounded-full bg-white">
        <Bell aria-hidden />
        {unread && <span className="absolute top-3 right-3 size-2.5 rounded-full bg-[#e02d10]" />}
      </Link>
    </header>
  );
}

function Totals({ wallets }: { wallets: Wallet[] }) {
  const { t, num, rs } = useI18n();
  const sum = (key: 'available' | 'pending' | 'expiring') => wallets.reduce((n, w) => n + w.balance[key], 0);
  const soonest = (key: 'pendingDays' | 'expiringDays') => Math.min(...wallets.map((w) => w.balance[key]).filter(Boolean));
  const [available, pending, expiring] = [sum('available'), sum('pending'), sum('expiring')];
  // Before the first points unlock, a big zero would read as if nothing was earned.
  const waiting = available === 0 && pending > 0;
  return (
    <Ticket
      look="green"
      top={
        <>
          <p>{waiting ? t.wallet.firstPoints : t.wallet.available}</p>
          <p className="text-3xl font-semibold"><span className="text-5xl tracking-tight">{num(waiting ? pending : available)}</span> {t.pts}</p>
          <p className="mt-1 font-medium">
            {waiting ? t.wallet.firstUnlock(soonest('pendingDays')) : t.wallet.worth(rs(wallets.reduce((n, w) => n + toRupees(w.balance.available), 0)), wallets.length)}
          </p>
        </>
      }
    >
      <div className="flex justify-between gap-4">
        <p>
          <span className="block text-sm">{t.wallet.unlocking}</span>
          <span className="block text-lg font-semibold text-sun">{pending ? `${num(pending)} ${t.pts}` : t.wallet.none}</span>
          {pending > 0 && <span className="block text-sm">{t.wallet.fromDays(soonest('pendingDays'))}</span>}
        </p>
        <p className="text-right">
          <span className="block text-sm">{t.wallet.expiring}</span>
          <span className="block text-lg font-semibold">{expiring ? `${num(expiring)} ${t.pts}` : t.wallet.none}</span>
          {expiring > 0 && <span className="block text-sm">{t.wallet.fromDays(soonest('expiringDays'))}</span>}
        </p>
      </div>
    </Ticket>
  );
}

function NoPoints() {
  const { t } = useI18n();
  return (
    <section className="paper rounded-3xl bg-brand px-6 py-7 text-white">
      <h2 className="text-2xl font-bold">{t.wallet.emptyTitle}</h2>
      <p className="mt-2">{t.wallet.emptySub}</p>
    </section>
  );
}

function CodeBanner({ code, shop }: { code: Redemption; shop: Shop }) {
  const { t } = useI18n();
  const left = useCountdown(code.expiresAt);
  return (
    <Link href={`/code/?id=${code.id}`} className="mt-3 flex items-center gap-4 rounded-3xl border-2 border-brand bg-white p-4">
      <QrCode aria-hidden size={32} className="shrink-0 text-brand" />
      <span className="flex-1">
        <span className="block font-semibold">{t.wallet.codeWaiting(shop.name)}</span>
        <span className="block font-medium text-wait tabular-nums">{t.wallet.codeLeft(clock(left))}</span>
      </span>
      <span className="font-semibold text-brand">{t.wallet.showCode}</span>
    </Link>
  );
}
