'use client';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useCustomers, useShopEntries } from '@/api/shopHooks';
import { nameOf } from '@/counter/ui';
import { reversedIds } from '@/domain/ledger';
import { toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { amountText, signed } from '@/ui/EntryRow';
import { ButtonLink, Card, cx, Facts, Header, NotFound, Pending } from '@/ui/kit';

export default function ShopEntryPage() {
  const id = useSearchParams().get('id');
  const i18n = useI18n();
  const { t, rs, day, time } = i18n;
  const words = t.counter.entry;
  const customers = useCustomers();
  const entries = useShopEntries();
  if (!customers.data || !entries.data) return <Pending queries={[customers, entries]} />;
  const e = entries.data.find((x) => x.id === id);
  const customer = customers.data.find((c) => c.id === e?.customerId);
  if (!e || !customer) return <NotFound back="/counter/ledger/" />;

  const amount = signed(e);
  const gone = reversedIds(entries.data).has(e.id);
  const isFix = e.kind === 'adjust' && e.reverses !== undefined;
  const rows: [string, ReactNode][] = [
    [words.customer, nameOf(customer)],
    [t.entry.when, `${day(e.at)}, ${time(e.at)}`],
    ...(e.by ? [[words.by, e.by] as [string, ReactNode]] : []),
  ];
  if (e.kind === 'adjust') rows.push([t.entry.reason, e.reason]);
  else rows.push([t.entry.bill, rs(e.bill)]);
  if (e.kind === 'redeem') rows.push([t.entry.asked, rs(toRupees(e.asked))], [t.entry.applied, rs(toRupees(e.points))]);
  return (
    <>
      <Header title={words[e.kind]} back="/counter/ledger/" />
      <Card className="px-5 py-3">
        <p className={cx('border-b border-line py-4 text-center text-4xl font-bold', gone ? 'text-soft line-through' : amount < 0 ? 'text-alarm' : 'text-brand')}>
          {amountText(i18n, amount)}
        </p>
        <Facts rows={rows} />
      </Card>
      {(gone || isFix) && <p className="mt-3 rounded-3xl bg-note p-5">{gone ? words.gone : words.fixOf}</p>}
      {!gone && !isFix && (
        <div className="mt-auto pt-6"><ButtonLink look="plain" href={`/counter/fix/?entry=${e.id}`}>{words.takeBack}</ButtonLink></div>
      )}
    </>
  );
}
