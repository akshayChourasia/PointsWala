'use client';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useEntries, useShops } from '@/api/hooks';
import { DAY, RULES, toRupees } from '@/domain/rules';
import type { Entry, IssueType } from '@/domain/types';
import { useI18n } from '@/i18n';
import { amountText, entryTitle, signed } from '@/ui/EntryRow';
import { ButtonLink, Card, cx, Facts, Header, NotFound, Pending } from '@/ui/kit';

const REPORT: Record<Entry['kind'], IssueType> = { earn: 'missing', redeem: 'redeem', adjust: 'balance' };

export default function EntryPage() {
  const id = useSearchParams().get('id');
  const i18n = useI18n();
  const { t, num, rs, day, time } = i18n;
  const entries = useEntries();
  const shops = useShops();
  if (!entries.data || !shops.data) return <Pending queries={[entries, shops]} />;
  const e = entries.data.find((x) => x.id === id);
  const shop = shops.data.find((s) => s.id === e?.shopId);
  if (!e || !shop) return <NotFound back="/history/" />;

  const amount = signed(e);
  const rows: [string, ReactNode][] = [[t.entry.when, `${day(e.at)}, ${time(e.at)}`]];
  let note: ReactNode = null;
  if (e.kind === 'earn') {
    const days = Math.ceil((e.at + RULES.cooldownDays * DAY - Date.now()) / DAY);
    rows.push([t.entry.bill, rs(e.bill)], [t.entry.unlocks, days > 0 ? t.entry.unlocksIn(days) : t.entry.ready]);
  } else if (e.kind === 'redeem') {
    rows.push([t.entry.bill, rs(e.bill)], [t.entry.asked, rs(toRupees(e.asked))], [t.entry.applied, rs(toRupees(e.points))]);
    if (e.asked > e.points) {
      rows.push([t.entry.returned, num(e.asked - e.points)]);
      note = t.entry.capWhy;
    }
  } else {
    rows.push([t.entry.reason, e.reason]);
    note = t.entry.fixAdd;
  }
  return (
    <>
      <Header title={entryTitle(i18n, e)} sub={shop.name} back="/history/" />
      <Card className="px-5 py-3">
        <p className={cx('border-b border-line py-4 text-center text-4xl font-bold', amount < 0 ? 'text-alarm' : 'text-brand')}>{amountText(i18n, amount)}</p>
        <Facts rows={rows} />
      </Card>
      {note && <p className="mt-3 rounded-3xl bg-mint p-5">{note}</p>}
      <div className="mt-auto pt-6">
        <ButtonLink look="plain" href={`/report/?shop=${shop.id}&type=${REPORT[e.kind]}`}>{t.entry.report}</ButtonLink>
      </div>
    </>
  );
}
