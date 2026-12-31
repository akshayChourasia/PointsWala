'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useIssues, useShops } from '@/api/hooks';
import { useI18n } from '@/i18n';
import { ButtonLink, Empty, Header, Pending } from '@/ui/kit';
import { IssueStatus } from '@/ui/IssueStatus';

export default function Support() {
  const { t, day } = useI18n();
  const issues = useIssues();
  const shops = useShops();
  return (
    <>
      <Header title={t.support.title} />
      {!issues.data || !shops.data ? (
        <Pending queries={[issues, shops]} />
      ) : issues.data.length === 0 ? (
        <Empty title={t.support.empty} sub={t.support.emptySub} />
      ) : (
        <ul className="grid gap-3">
          {issues.data.map((i) => (
            <li key={i.id}>
              <Link href={`/issue/?id=${i.id}`} className="block rounded-3xl bg-white p-5">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-lg font-semibold">{shops.data.find((s) => s.id === i.shopId)?.name}</span>
                  <IssueStatus issue={i} />
                </span>
                <span className="mt-1 line-clamp-2">{i.text}</span>
                <span className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm text-soft">{t.issueType[i.type]} · {day(i.at)}</span>
                  <span className="flex items-center font-semibold text-brand">{t.support.view}<ChevronRight aria-hidden size={20} /></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink look="plain" href="/report/" className="mt-5">{t.support.raise}</ButtonLink>
    </>
  );
}
