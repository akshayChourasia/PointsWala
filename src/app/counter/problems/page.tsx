'use client';
import Link from 'next/link';
import { useCustomers, useShopIssues } from '@/api/shopHooks';
import { nameOf } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { IssueStatus } from '@/ui/IssueStatus';
import { Empty, Header, Pending } from '@/ui/kit';

export default function ProblemsPage() {
  const { t, day } = useI18n();
  const words = t.counter.problems;
  const issues = useShopIssues();
  const customers = useCustomers();
  // The ones that need a reply come first, newest at the top.
  const sorted = issues.data && [...issues.data].sort((a, b) => Number(!!a.resolvedAt) - Number(!!b.resolvedAt) || b.at - a.at);
  return (
    <>
      <Header title={words.title} sub={words.sub} back="/counter/" />
      {!sorted || !customers.data ? <Pending queries={[issues, customers]} />
        : sorted.length === 0 ? <Empty title={words.empty} sub={words.emptySub} /> : (
          <ul className="grid gap-3">
            {sorted.map((i) => {
              const customer = customers.data.find((c) => c.id === i.customerId);
              return (
                <li key={i.id}>
                  <Link href={`/counter/problem/?id=${i.id}`} className="block rounded-3xl bg-white p-5">
                    <span className="flex items-start justify-between gap-3">
                      <span className="text-lg font-semibold">{customer && nameOf(customer)}</span>
                      <IssueStatus issue={i} />
                    </span>
                    <span className="mt-1 line-clamp-2">{i.text}</span>
                    <span className="mt-2 block text-sm text-soft">{t.issueType[i.type]} · {day(i.at)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
    </>
  );
}
