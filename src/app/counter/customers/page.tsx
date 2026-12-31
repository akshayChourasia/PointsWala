'use client';
import { useState } from 'react';
import { useCustomers } from '@/api/shopHooks';
import { CustomerMark, digits, FIELD, nameOf, prettyPhone } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { Empty, Header, List, Pending, Row } from '@/ui/kit';

export default function CustomersPage() {
  const { t, num, day } = useI18n();
  const words = t.counter.customers;
  const customers = useCustomers();
  const [search, setSearch] = useState('');
  if (!customers.data) return <Pending queries={[customers]} />;

  const number = digits(search);
  const text = search.trim().toLowerCase();
  const shown = customers.data.filter((c) => c.name.toLowerCase().includes(text) || (number !== '' && c.phone.includes(number)));
  return (
    <>
      <Header title={words.title} sub={words.count(num(customers.data.length))} />
      <input type="search" aria-label={words.search} placeholder={words.search} value={search} onChange={(e) => setSearch(e.target.value)} className={`${FIELD} mb-4 min-h-14`} />
      {shown.length === 0 ? <Empty title={words.none} sub={words.noneSub} /> : (
        <List>
          {shown.map((c) => (
            <Row
              key={c.id}
              href={`/counter/customer/?id=${c.id}`}
              mark={<CustomerMark customer={c} />}
              title={nameOf(c)}
              sub={<>{c.name && <span className="block">{prettyPhone(c.phone)}</span>}{words.last(day(c.lastAt))}</>}
              end={`${num(c.balance.available + c.balance.pending)} ${t.pts}`}
            />
          ))}
        </List>
      )}
    </>
  );
}
