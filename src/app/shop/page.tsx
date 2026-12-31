'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEntries, useShops, useWaitingRedemption, useWallets } from '@/api/hooks';
import { RULES, toRupees } from '@/domain/rules';
import type { Balance, Shop } from '@/domain/types';
import { useI18n } from '@/i18n';
import { EntryRow } from '@/ui/EntryRow';
import { ButtonLink, Card, Header, List, NotFound, Pending, SectionTitle, TierBadge } from '@/ui/kit';
import { Ticket } from '@/ui/Ticket';

const RECENT = 4;

export default function ShopPage() {
  const id = useSearchParams().get('id');
  const { t } = useI18n();
  const shops = useShops();
  const wallets = useWallets();
  const entries = useEntries();
  if (!shops.data || !wallets.data || !entries.data) return <Pending queries={[shops, wallets, entries]} />;

  const shop = shops.data.find((s) => s.id === id);
  if (!shop) return <NotFound back="/wallet/" />;
  const wallet = wallets.data.find((w) => w.shop.id === id);
  const recent = entries.data.filter((e) => e.shopId === id);
  return (
    <>
      <Header title={shop.name} sub={wallet ? shop.area : `${t.category[shop.category]} · ${shop.area} · ${t.walk(shop.walkMinutes)}`} back="/wallet/" />
      {wallet ? <Mine shop={shop} balance={wallet.balance} usedBefore={recent.some((e) => e.kind === 'redeem')} /> : <HowTo />}
      {recent.length > 0 && (
        <>
          <SectionTitle href={recent.length > RECENT ? '/history/' : undefined}>{t.shop.recent}</SectionTitle>
          <List>{recent.slice(0, RECENT).map((e) => <EntryRow key={e.id} entry={e} />)}</List>
        </>
      )}
      <ul className="mt-6 space-y-1 text-center text-sm text-soft">
        <li>{t.shop.ruleEarn}</li>
        <li>{t.shop.ruleRedeem}</li>
        <li>{t.shop.ruleTime}</li>
      </ul>
    </>
  );
}

function Mine({ shop, balance: b, usedBefore }: { shop: Shop; balance: Balance; usedBefore: boolean }) {
  const { t, num, rs } = useI18n();
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <TierBadge tier={b.tier} />
        <p className="text-sm text-soft">{b.nextTier ? t.shop.toNext(num(b.toNextTier), t.tier[b.nextTier]) : t.shop.topTier}</p>
      </div>
      <Ticket
        look="mint"
        top={
          <>
            <p>{t.shop.available}</p>
            <p className="text-2xl font-semibold"><span className="text-[2.75rem] leading-tight tracking-tight">{num(b.available)}</span> {t.pts}</p>
            <p className="font-medium">{t.shop.worth(rs(toRupees(b.available)))}</p>
          </>
        }
      >
        <div className="flex justify-between gap-4">
          <p className="text-wait">
            <span className="block text-sm">{t.shop.unlocking}</span>
            <span className="block text-lg font-semibold">{b.pending ? `${num(b.pending)} ${t.pts}` : t.wallet.none}</span>
            {b.pending > 0 && <span className="block text-sm">{t.wallet.fromDays(b.pendingDays)}</span>}
          </p>
          <p className="text-right text-alarm">
            <span className="block text-sm">{t.shop.expiring}</span>
            <span className="block text-lg font-semibold">{b.expiring ? `${num(b.expiring)} ${t.pts}` : t.wallet.none}</span>
            {b.expiring > 0 && <span className="block text-sm">{t.wallet.fromDays(b.expiringDays)}</span>}
          </p>
        </div>
      </Ticket>
      <div className="mt-4"><RedeemAction shop={shop} available={b.available} usedBefore={usedBefore} /></div>
    </>
  );
}

function RedeemAction({ shop, available, usedBefore }: { shop: Shop; available: number; usedBefore: boolean }) {
  const { t, num } = useI18n();
  const code = useWaitingRedemption().data;
  const shops = useShops().data;

  if (code?.shopId === shop.id) return <ButtonLink href={`/code/?id=${code.id}`}>{t.wallet.showCode}</ButtonLink>;

  const need = RULES.minRedeem - available;
  if (need > 0) {
    const percent = Math.floor((available / RULES.minRedeem) * 100);
    return (
      <Card className="p-5">
        <div className="flex justify-between font-medium">
          <span id="progress">{usedBefore ? t.shop.progressAgain : t.shop.progress}</span><span>{percent}%</span>
        </div>
        <div role="progressbar" aria-labelledby="progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="my-3 h-3 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
        <p className="font-semibold text-brand">{t.shop.needMore(num(need))}</p>
      </Card>
    );
  }
  if (code) {
    return (
      <Link href={`/code/?id=${code.id}`} className="block rounded-2xl bg-note p-4 font-medium">
        {t.shop.otherCode(shops?.find((s) => s.id === code.shopId)?.name ?? '')}{' '}
        <span className="font-semibold text-brand-deep underline">{t.wallet.showCode}</span>
      </Link>
    );
  }
  return <ButtonLink href={`/redeem/?id=${shop.id}`}>{t.shop.redeem}</ButtonLink>;
}

function HowTo() {
  const { t, num } = useI18n();
  const steps = [t.shop.how1, t.shop.how2, t.shop.how3, t.shop.how4(num(RULES.minRedeem))];
  return (
    <Card className="p-6">
      <p className="text-soft">{t.shop.noPoints}</p>
      <h2 className="mt-1 text-xl font-bold">{t.shop.howTitle}</h2>
      <ol className="mt-4 space-y-4">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-mint font-bold text-brand">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </Card>
  );
}
