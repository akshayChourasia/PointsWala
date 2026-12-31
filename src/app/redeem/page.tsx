'use client';
import { Info, Minus, Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useCreateRedemption, useWallets } from '@/api/hooks';
import { billForFull, RULES, toRupees } from '@/domain/rules';
import type { Wallet } from '@/domain/types';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, Card, cx, Header, NotFound, Pending } from '@/ui/kit';
import { useReplace } from '@/ui/nav';

export default function RedeemPage() {
  const id = useSearchParams().get('id');
  const wallets = useWallets();
  const create = useCreateRedemption();
  if (!wallets.data) return <Pending queries={[wallets]} />;
  const wallet = wallets.data.find((w) => w.shop.id === id);
  // Once the code is made the points are held, so the balance can dip while the next screen opens.
  if (!wallet || (wallet.balance.available < RULES.minRedeem && create.isIdle)) return <NotFound back="/wallet/" />;
  return <Choose wallet={wallet} create={create} />;
}

function Choose({ wallet: { shop, balance }, create }: { wallet: Wallet; create: ReturnType<typeof useCreateRedemption> }) {
  const { t, num, rs } = useI18n();
  const dispatch = useAppDispatch();
  const replace = useReplace();
  const [max] = useState(Math.floor(balance.available / RULES.pointsPerRupee) * RULES.pointsPerRupee);
  // Points the bill cannot use come back, so asking for all of them costs nothing.
  const [points, setPoints] = useState<number>(max);

  const step = (by: number) => () => {
    // From an uneven "all" amount, step down to the round number below it.
    const next = by < 0 ? Math.ceil(points / RULES.redeemStep - 1) * RULES.redeemStep : points + by;
    setPoints(Math.max(RULES.minRedeem, Math.min(max, next)));
  };
  const submit = () =>
    create.mutate({ shopId: shop.id, points }, {
      onSuccess: (r) => replace(`/code/?id=${r.id}`),
      onError: () => dispatch(showToast(t.redeem.failed)),
    });

  const round = 'grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-brand text-brand disabled:border-line disabled:bg-line disabled:text-edge';
  const presets = [{ value: RULES.minRedeem as number, label: t.redeem.min }, { value: max, label: t.redeem.all }];
  return (
    <>
      <Header title={t.redeem.title} sub={shop.name} back={`/shop/?id=${shop.id}`} />
      <Card className="p-5">
        <p className="text-center text-soft">{t.redeem.have(num(max))}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" aria-label={t.redeem.less} disabled={points <= RULES.minRedeem} onClick={step(-RULES.redeemStep)} className={round}><Minus aria-hidden /></button>
          <p aria-live="polite" className="text-center">
            <span className="block text-4xl font-bold tracking-tight">{num(points)}</span>
            <span className="block text-lg font-semibold text-brand">{t.redeem.off(rs(toRupees(points)))}</span>
          </p>
          <button type="button" aria-label={t.redeem.more} disabled={points >= max} onClick={step(RULES.redeemStep)} className={round}><Plus aria-hidden /></button>
        </div>
        {max > RULES.minRedeem && (
          <div className="mt-5 flex gap-3">
            {presets.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={points === value}
                onClick={() => setPoints(value)}
                className={cx('min-h-12 flex-1 rounded-xl px-2 font-semibold', points === value ? 'bg-mint-deep text-brand-deep' : 'bg-page')}
              >
                {label(num(value))}
              </button>
            ))}
          </div>
        )}
      </Card>
      <div className="mt-4 flex gap-3 rounded-3xl bg-note p-5">
        <Info aria-hidden className="mt-0.5 shrink-0 text-wait" />
        <div>
          <p className="font-semibold">{t.redeem.full(rs(billForFull(points)))}</p>
          <p className="mt-1">{t.redeem.capInfo}</p>
        </div>
      </div>
      <div className="mt-auto pt-6">
        <Button disabled={!create.isIdle && !create.isError} onClick={submit}>{t.redeem.get}</Button>
      </div>
    </>
  );
}
