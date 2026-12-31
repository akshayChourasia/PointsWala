'use client';
import { useState } from 'react';
import { useCustomers, useShopEntries } from '@/api/shopHooks';
import type { ShopEntry } from '@/api/shopTypes';
import { Choice, ShopEntries, UnsentBanner } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { Empty, Header, Pending } from '@/ui/kit';

type Filter = 'all' | ShopEntry['kind'];

export default function LedgerPage() {
  const { t, day } = useI18n();
  const words = t.counter.ledger;
  const [filter, setFilter] = useState<Filter>('all');
  const customers = useCustomers();
  const entries = useShopEntries();

  const days = new Map<string, ShopEntry[]>();
  for (const e of entries.data ?? []) {
    if (filter !== 'all' && e.kind !== filter) continue;
    const name = day(e.at);
    days.set(name, [...(days.get(name) ?? []), e]);
  }
  return (
    <>
      <Header title={words.title} />
      <Choice options={(['all', 'earn', 'redeem', 'adjust'] as const).map((f) => [f, words[f]])} value={filter} onChange={setFilter} />
      <UnsentBanner />
      {!entries.data || !customers.data ? <Pending queries={[entries, customers]} />
        : days.size === 0 ? <div className="mt-5"><Empty title={words.empty} /></div>
          : [...days].map(([name, list]) => (
            <section key={name}>
              <h2 className="mt-6 mb-2 text-lg font-semibold text-soft">{name}</h2>
              <ShopEntries entries={list} all={entries.data} customers={customers.data} />
            </section>
          ))}
    </>
  );
}
