import { Minus, PencilLine, Plus } from 'lucide-react';
import type { Entry, Shop } from '@/domain/types';
import { toRupees } from '@/domain/rules';
import { useI18n, type I18n } from '@/i18n';
import { cx, Row, ShopMark } from './kit';

export const signed = (e: Entry) => (e.kind === 'redeem' ? -e.points : e.points);

export const amountText = ({ num, t }: I18n, n: number) => `${n < 0 ? '−' : '+'}${num(Math.abs(n))} ${t.pts}`;

export function entryTitle({ t }: I18n, e: Entry) {
  return { earn: t.history.earnedTitle, redeem: t.history.usedTitle, adjust: t.history.fixTitle }[e.kind];
}

function entrySub({ t, rs }: I18n, e: Entry) {
  if (e.kind === 'earn') return t.history.billRow(rs(e.bill));
  if (e.kind === 'redeem') return t.history.offRow(rs(toRupees(e.points)));
  return t.history.fixRow;
}

const ICON = { earn: Plus, redeem: Minus, adjust: PencilLine };

/** With a shop, the line is headed by its name. Without, by what happened. */
export function EntryRow({ entry, shop }: { entry: Entry; shop?: Shop }) {
  const i18n = useI18n();
  const amount = signed(entry);
  const Icon = ICON[entry.kind];
  const colour = amount < 0 ? 'text-alarm' : 'text-brand';
  return (
    <Row
      href={`/entry/?id=${entry.id}`}
      mark={
        shop ? <ShopMark shop={shop} /> : (
          <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full', colour, amount < 0 ? 'bg-alarm-soft' : 'bg-mint')}>
            <Icon />
          </span>
        )
      }
      title={shop ? shop.name : entryTitle(i18n, entry)}
      sub={shop ? entrySub(i18n, entry) : `${entrySub(i18n, entry)} · ${i18n.day(entry.at)}`}
      end={<span className={colour}>{amountText(i18n, amount)}</span>}
    />
  );
}
