'use client';
import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useCustomers, useShopEntries } from '@/api/shopHooks';
import { nameOf, prettyPhone, ShopEntries } from '@/counter/ui';
import { toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { ButtonLink, Card, Facts, Header, NotFound, Pending, SectionTitle, TierBadge } from '@/ui/kit';

export default function CustomerPage() {
  const id = useSearchParams().get('id');
  const { t, num, rs } = useI18n();
  const customers = useCustomers();
  const entries = useShopEntries();
  if (!customers.data || !entries.data) return <Pending queries={[customers, entries]} />;
  const c = customers.data.find((x) => x.id === id);
  if (!c) return <NotFound back="/counter/customers/" />;

  const b = c.balance;
  const line = (points: number, note?: string): ReactNode => (
    <>{num(points)} {t.pts}{note && <span className="block text-sm font-normal text-soft">{note}</span>}</>
  );
  return (
    <>
      <Header title={nameOf(c)} sub={c.name ? prettyPhone(c.phone) : undefined} back="/counter/customers/" />
      <div><TierBadge tier={b.tier} /></div>
      <Card className="mt-3 px-5 py-2">
        <Facts
          rows={[
            [t.wallet.available, line(b.available, t.counter.customers.worth(rs(toRupees(b.available))))],
            [t.wallet.unlocking, line(b.pending, b.pending ? t.wallet.fromDays(b.pendingDays) : undefined)],
            [t.wallet.expiring, line(b.expiring, b.expiring ? t.wallet.fromDays(b.expiringDays) : undefined)],
          ]}
        />
      </Card>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <ButtonLink href={`/counter/bill/?phone=${c.phone}`}>{t.counter.customers.addBill}</ButtonLink>
        <ButtonLink look="plain" href={`/counter/fix/?id=${c.id}`}>{t.counter.customers.fix}</ButtonLink>
      </div>
      <SectionTitle>{t.counter.customers.entries}</SectionTitle>
      <ShopEntries entries={entries.data.filter((e) => e.customerId === c.id)} all={entries.data} />
    </>
  );
}
