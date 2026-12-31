'use client';
import { useState } from 'react';
import { useEntries, useShops } from '@/api/hooks';
import type { Entry } from '@/domain/types';
import { useI18n } from '@/i18n';
import { EntryRow, signed } from '@/ui/EntryRow';
import { cx, Empty, Header, List, Pending } from '@/ui/kit';

const FILTERS = {
  all: () => true,
  earned: (e: Entry) => signed(e) > 0,
  used: (e: Entry) => e.kind === 'redeem',
};
type Filter = keyof typeof FILTERS;

export default function History() {
  const { t, day } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');
  const entries = useEntries();
  const shops = useShops();

  const days = new Map<string, Entry[]>();
  for (const e of entries.data?.filter(FILTERS[filter]) ?? []) {
    const name = day(e.at);
    days.set(name, [...(days.get(name) ?? []), e]);
  }
  return (
    <>
      <Header title={t.history.title} />
      <div className="flex rounded-2xl bg-white p-1">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === filter}
            onClick={() => setFilter(f)}
            className={cx('min-h-12 flex-1 rounded-xl font-semibold', f === filter ? 'bg-brand text-white' : 'text-ink')}
          >
            {t.history[f]}
          </button>
        ))}
      </div>
      {!entries.data || !shops.data ? (
        <Pending queries={[entries, shops]} />
      ) : days.size === 0 ? (
        <div className="mt-5"><Empty title={t.history.empty} sub={t.history.emptySub} /></div>
      ) : (
        [...days].map(([name, list]) => (
          <section key={name}>
            <h2 className="mt-6 mb-2 text-lg font-semibold text-soft">{name}</h2>
            <List>{list.map((e) => <EntryRow key={e.id} entry={e} shop={shops.data.find((s) => s.id === e.shopId)} />)}</List>
          </section>
        ))
      )}
    </>
  );
}
