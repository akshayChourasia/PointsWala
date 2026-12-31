'use client';
import { Check, Clock } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCancelRedemption, useRedemption, useShops, useWallets } from '@/api/hooks';
import { RULES, toRupees } from '@/domain/rules';
import type { Redemption, Shop } from '@/domain/types';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, ButtonLink, Card, Facts, Header, NotFound, Pending } from '@/ui/kit';
import { useGoBack, useReplace } from '@/ui/nav';
import { Qr } from '@/ui/Qr';
import { Ticket } from '@/ui/Ticket';
import { clock, useCountdown } from '@/ui/time';

/** One screen for the life of a code: it waits, then turns into the result on its own. */
export default function CodePage() {
  const id = useSearchParams().get('id') ?? '';
  const redemption = useRedemption(id);
  const shops = useShops();
  const client = useQueryClient();
  const status = redemption.data?.status;

  // The balances change the moment the shop confirms or the time runs out.
  useEffect(() => {
    if (status && status !== 'waiting') client.invalidateQueries({ queryKey: ['wallets'] });
  }, [status, client]);

  if (redemption.data === undefined || !shops.data) return <Pending queries={[redemption, shops]} />;
  const r = redemption.data;
  const shop = shops.data.find((s) => s.id === r?.shopId);
  if (!r || !shop) return <NotFound back="/wallet/" />;
  if (r.status === 'waiting') return <Waiting r={r} shop={shop} />;
  if (r.status === 'approved') return <Approved r={r} shop={shop} />;
  return <Ended r={r} shop={shop} />;
}

function Waiting({ r, shop }: { r: Redemption; shop: Shop }) {
  const { t, num, rs } = useI18n();
  const dispatch = useAppDispatch();
  const goBack = useGoBack();
  const cancel = useCancelRedemption();
  const left = useCountdown(r.expiresAt);
  const wallet = useWallets().data?.find((w) => w.shop.id === shop.id);
  return (
    <>
      <Header title={t.code.title(shop.name)} sub={wallet && t.code.left(num(wallet.balance.available))} back={`/shop/?id=${shop.id}`} />
      <Ticket
        look="mint"
        top={
          <>
            <p>{t.code.asked}</p>
            <p className="text-lg font-medium"><span className="text-4xl font-bold">{rs(toRupees(r.asked))}</span> = {t.points(num(r.asked))}</p>
          </>
        }
      >
        <p className="text-center text-lg font-semibold">{t.code.show}</p>
        <p aria-label={r.code.split('').join(' ')} className="my-3 pl-[0.25em] text-center text-4xl font-bold tracking-[0.25em]">{r.code}</p>
        <div className="mx-auto max-w-60"><Qr text={r.code} label={t.code.qr(r.code)} /></div>
        <p className="mt-4 text-center text-lg font-medium">
          {t.code.expires} <span role="timer" className="font-bold text-wait tabular-nums">{clock(left)}</span>
        </p>
      </Ticket>
      <div className="mt-auto pt-5">
        <Button
          look="plain"
          disabled={cancel.isPending}
          onClick={() =>
            cancel.mutate(r.id, {
              onSuccess: () => {
                dispatch(showToast(t.code.cancelled));
                goBack(`/shop/?id=${shop.id}`);
              },
            })
          }
        >
          {t.code.cancel}
        </Button>
      </div>
    </>
  );
}

const Result = ({ icon, title, sub, children }: { icon: ReactNode; title: string; sub?: string; children?: ReactNode }) => (
  <div role="status" className="pt-10 text-center">
    {icon}
    <h1 className="mt-5 text-2xl font-bold text-balance">{title}</h1>
    {sub && <p className="mt-2 text-soft text-balance">{sub}</p>}
    {children}
  </div>
);

function Approved({ r, shop }: { r: Redemption; shop: Shop }) {
  const { t, num, rs } = useI18n();
  const bill = r.bill ?? 0;
  const applied = r.applied ?? 0;
  const used = applied * RULES.pointsPerRupee;
  const returned = r.asked - used;
  return (
    <>
      <Result
        icon={<span aria-hidden className="mx-auto grid size-24 animate-stamp place-items-center rounded-full bg-brand text-white"><Check size={52} strokeWidth={3} /></span>}
        title={t.code.doneTitle(rs(applied))}
        sub={t.code.doneSub(shop.name)}
      />
      <Card className="mt-6 px-5 py-2">
        <Facts
          rows={[
            [t.code.bill, rs(bill)],
            [t.code.discount, <span key="d" className="text-brand">−{rs(applied)}</span>],
            [t.code.toPay, <span key="p" className="text-xl">{rs(bill - applied)}</span>],
            [t.code.used, num(used)],
            ...(r.earned ? [[t.code.earned, <span key="e" className="text-brand">+{num(r.earned)}</span>] as [string, ReactNode]] : []),
            ...(returned > 0 ? [[t.code.returned, num(returned)] as [string, string]] : []),
          ]}
        />
      </Card>
      {returned > 0 && (
        <div className="mt-3 rounded-3xl bg-mint p-5">
          <p className="font-semibold">{t.code.reducedTitle(rs(toRupees(r.asked)), rs(applied))}</p>
          <p className="mt-1">{t.code.reducedWhy(rs(bill))}</p>
        </div>
      )}
      <div className="mt-auto pt-6"><Button onClick={useDone()}>{t.done}</Button></div>
    </>
  );
}

function useDone() {
  const replace = useReplace();
  return () => replace('/wallet/');
}

function Ended({ r, shop }: { r: Redemption; shop: Shop }) {
  const { t, num } = useI18n();
  const goBack = useGoBack();
  return (
    <>
      <Result
        icon={<span aria-hidden className="mx-auto grid size-24 place-items-center rounded-full bg-note text-wait"><Clock size={48} /></span>}
        title={r.status === 'expired' ? t.code.expiredTitle : t.code.cancelledTitle}
        sub={t.code.expiredSub(num(r.asked))}
      />
      <div className="mt-auto grid gap-3 pt-6">
        <ButtonLink href={`/redeem/?id=${shop.id}`} replace>{t.code.newCode}</ButtonLink>
        <Button look="plain" onClick={() => goBack(`/shop/?id=${shop.id}`)}>{t.back}</Button>
      </div>
    </>
  );
}
