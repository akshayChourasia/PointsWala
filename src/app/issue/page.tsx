'use client';
import { useSearchParams } from 'next/navigation';
import { useIssues, useShops } from '@/api/hooks';
import { useI18n } from '@/i18n';
import { Header, NotFound, Pending } from '@/ui/kit';
import { IssueStatus } from '@/ui/IssueStatus';

export default function IssuePage() {
  const id = useSearchParams().get('id');
  const { t, day, time, date } = useI18n();
  const issues = useIssues();
  const shops = useShops();
  if (!issues.data || !shops.data) return <Pending queries={[issues, shops]} />;
  const issue = issues.data.find((i) => i.id === id);
  const shop = shops.data.find((s) => s.id === issue?.shopId);
  if (!issue || !shop) return <NotFound back="/support/" />;
  return (
    <>
      <Header title={t.issueType[issue.type]} sub={shop.name} back="/support/" />
      <div className="mb-4 flex items-center gap-3">
        <IssueStatus issue={issue} />
        {issue.resolvedAt && <span className="text-sm text-soft">{t.support.solvedOn(date(issue.resolvedAt))}</span>}
      </div>
      <div className="ml-8 rounded-3xl rounded-tr-md bg-mint-deep p-5">
        <p className="text-sm font-semibold">{t.support.you} · {day(issue.at)}, {time(issue.at)}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{issue.text}</p>
      </div>
      {issue.reply ? (
        <div className="mt-3 mr-8 rounded-3xl rounded-tl-md bg-white p-5">
          <p className="text-sm font-semibold">{shop.name} · {day(issue.reply.at)}</p>
          <p className="mt-1">{issue.reply.text}</p>
        </div>
      ) : (
        <p className="mt-6 text-center text-soft">{t.support.waiting}</p>
      )}
    </>
  );
}
