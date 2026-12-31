'use client';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useCustomers, useReplyToIssue, useShopIssues } from '@/api/shopHooks';
import { nameOf, QuickText } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, ButtonLink, Header, NotFound, Pending } from '@/ui/kit';

export default function ProblemPage() {
  const id = useSearchParams().get('id');
  const { t, day, time } = useI18n();
  const words = t.counter.problems;
  const issues = useShopIssues();
  const customers = useCustomers();
  const reply = useReplyToIssue();
  const dispatch = useAppDispatch();
  const [text, setText] = useState('');
  if (!issues.data || !customers.data) return <Pending queries={[issues, customers]} />;
  const issue = issues.data.find((i) => i.id === id);
  const customer = customers.data.find((c) => c.id === issue?.customerId);
  if (!issue || !customer) return <NotFound back="/counter/problems/" />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || reply.isPending) return;
    reply.mutate({ id: issue.id, text }, {
      onSuccess: () => dispatch(showToast(words.sent)),
      onError: () => dispatch(showToast(words.failed)),
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <Header title={nameOf(customer)} sub={t.issueType[issue.type]} back="/counter/problems/" />
      <div className="mr-8 rounded-3xl rounded-tl-md bg-white p-5">
        <p className="text-sm font-semibold">{day(issue.at)}, {time(issue.at)}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{issue.text}</p>
      </div>
      {issue.reply && (
        <div className="mt-3 ml-8 rounded-3xl rounded-tr-md bg-mint-deep p-5">
          <p className="text-sm font-semibold">{words.reply} · {day(issue.reply.at)}</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{issue.reply.text}</p>
        </div>
      )}
      <ButtonLink look="plain" className="mt-4" href={`/counter/customer/?id=${customer.id}`}>{words.see}</ButtonLink>
      {!issue.resolvedAt && (
        <>
          <QuickText id="reply" label={words.reply} value={text} onChange={setText} ideas={words.replies} />
          <div className="mt-auto pt-6"><Button type="submit" disabled={!text.trim() || reply.isPending}>{words.send}</Button></div>
        </>
      )}
    </form>
  );
}
