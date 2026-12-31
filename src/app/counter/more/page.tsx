'use client';
import { KeyRound, Lock, MessageCircleWarning, Percent } from 'lucide-react';
import { session } from '@/api/session';
import { useShopIssues } from '@/api/shopHooks';
import { useI18n } from '@/i18n';
import { shopSignedOut, useApp, useAppDispatch } from '@/store';
import { Button, Header, List, Row } from '@/ui/kit';
import { LangSwitch } from '@/ui/LangSwitch';

export default function MorePage() {
  const { t } = useI18n();
  const words = t.counter.more;
  const dispatch = useAppDispatch();
  const unsent = useApp((s) => s.unsent.length);
  const open = useShopIssues().data?.filter((i) => !i.resolvedAt).length;
  const mark = (Icon: typeof Lock) => <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-mint-deep text-brand-deep"><Icon /></span>;
  return (
    <>
      <Header title={words.title} />
      <List>
        <Row href="/counter/problems/" mark={mark(MessageCircleWarning)} title={words.problems} end={open ? <span className="text-alarm">{open}</span> : undefined} />
        <Row href="/counter/staff/" mark={mark(KeyRound)} title={words.staff} sub={words.staffSub} />
        <Row href="/counter/lock/" mark={mark(Lock)} title={words.counter} sub={words.counterSub} />
        <Row href="/counter/rules/" mark={mark(Percent)} title={words.rules} sub={words.rulesSub} />
      </List>
      <h2 className="mt-6 mb-2 text-lg font-semibold">{words.lang}</h2>
      <LangSwitch />
      <div className="mt-auto pt-8">
        <Button look="plain" disabled={unsent > 0} onClick={() => {
          void session.signOut('shop');
          dispatch(shopSignedOut());
        }} className="disabled:text-soft">{words.signOut}</Button>
        {unsent > 0 && <p className="mt-3 text-center text-sm text-soft">{words.unsentFirst}</p>}
      </div>
    </>
  );
}
