import { RULES, toRupees } from '@/domain/rules';
import type { Balance } from '@/domain/types';
import { useI18n } from '@/i18n';
import { Card } from './kit';

/** What stands between the customer and the smallest discount, or null when one is ready. */
export function useProgressText(balance: Balance) {
  const { t, rs } = useI18n();
  if (balance.redeemDays === 0) return null;
  const off = rs(toRupees(RULES.minRedeem));
  if (balance.redeemDays !== null) return t.progress.unlocks(off, balance.redeemDays);
  return t.progress.spend(rs(balance.spendMore), off);
}

/** Locked points fill the bar too, in a lighter colour, so a first purchase never shows as 0%. */
export function RedeemProgress({ balance, title }: { balance: Balance; title: string }) {
  const { t, num } = useI18n();
  const text = useProgressText(balance);
  const share = (points: number) => Math.min(100, Math.floor((points / RULES.minRedeem) * 100));
  const ready = share(balance.available);
  const total = share(balance.available + balance.pending);
  return (
    <Card className="p-5">
      <div className="flex justify-between gap-3 font-medium">
        <span id="progress">{title}</span><span>{total}%</span>
      </div>
      <div role="progressbar" aria-labelledby="progress" aria-valuenow={total} aria-valuemin={0} aria-valuemax={100} className="my-3 flex h-3 overflow-hidden rounded-full bg-line">
        <div className="bg-brand" style={{ width: `${ready}%` }} />
        <div className="bg-[#7cc4b3]" style={{ width: `${total - ready}%` }} />
      </div>
      <p className="text-lg font-semibold text-brand">{text}</p>
      {balance.pending > 0 && <p className="text-sm text-soft">{t.progress.locked(num(balance.pending))}</p>}
    </Card>
  );
}
