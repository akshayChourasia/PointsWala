'use client';
import { useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useCorrect, useCustomers, useShopEntries } from '@/api/shopHooks';
import type { ShopCustomer, ShopEntry } from '@/api/shopTypes';
import { Choice, digits, FIELD, nameOf, QuickText, useWhoIsHere } from '@/counter/ui';
import { earnedWith, reversedIds } from '@/domain/ledger';
import { RULES, toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, Header, NotFound, Pending } from '@/ui/kit';
import { useReplace } from '@/ui/nav';

/** Corrects a customer's points, or with `entry`, takes back one ledger line. */
export default function FixPage() {
  const params = useSearchParams();
  const customers = useCustomers();
  const entries = useShopEntries();
  const correct = useCorrect();
  if (!customers.data || !entries.data) return <Pending queries={[customers, entries]} />;
  const entry = entries.data.find((e) => e.id === params.get('entry'));
  const customer = customers.data.find((c) => c.id === (entry?.customerId ?? params.get('id')));
  // Once saved, the line counts as taken back while the next screen opens.
  const earned = entry && earnedWith(entries.data, entry.id)?.points;
  const closed = entry && correct.isIdle && (reversedIds(entries.data).has(entry.id) || (entry.kind === 'adjust' && entry.reverses));
  if (!customer || closed) return <NotFound back="/counter/ledger/" />;
  return <Form customer={customer} entry={entry} earned={earned} correct={correct} />;
}

function Form({ customer, entry, earned, correct }: { customer: ShopCustomer; entry?: ShopEntry; earned?: number; correct: ReturnType<typeof useCorrect> }) {
  const { t, num, rs } = useI18n();
  const words = t.counter.fix;
  const dispatch = useAppDispatch();
  const replace = useReplace();
  const by = useWhoIsHere();
  const [way, setWay] = useState<'add' | 'less'>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const points = Number(amount);
  const most = customer.balance.available;
  const tooMany = way === 'less' && points > most;
  const amountOk = entry !== undefined || (points > 0 && !tooMany);
  const back = entry ? `/counter/entry/?id=${entry.id}` : `/counter/customer/?id=${customer.id}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!amountOk || !reason.trim() || correct.isPending) return;
    correct.mutate({ customerId: customer.id, points: way === 'add' ? points : -points, reason, by, reverses: entry?.id }, {
      onSuccess: () => {
        dispatch(showToast(words.done));
        replace(`/counter/customer/?id=${customer.id}`);
      },
      onError: (err) => dispatch(showToast(err.message === 'No connection' ? t.counter.noSignal : words.failed)),
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <Header title={entry ? words.backTitle : words.title} sub={nameOf(customer)} back={back} />
      {entry ? (
        <p className="rounded-3xl bg-white p-5 text-lg font-medium">
          {{ earn: words.backEarn, redeem: words.backRedeem, adjust: () => words.backAdjust }[entry.kind](num(Math.abs(entry.points)))}
          {earned ? ` ${words.backEarned(num(earned))}` : null}
        </p>
      ) : (
        <>
          <Choice options={[['add', words.add], ['less', words.less]]} value={way} onChange={setWay} />
          <label htmlFor="points" className="mt-5 mb-2 font-semibold">{words.points}</label>
          <input
            id="points" inputMode="numeric" autoComplete="off" value={amount} aria-invalid={tooMany} aria-describedby="points-note"
            onChange={(e) => setAmount(digits(e.target.value).replace(/^0+/, '').slice(0, 5))}
            className={`${FIELD} min-h-15 text-2xl! font-bold`}
          />
          <p id="points-note" role={tooMany ? 'alert' : undefined} className={tooMany ? 'mt-2 font-medium text-alarm' : 'mt-2 text-soft'}>
            {way === 'less' ? words.most(num(most)) : words.addNote(RULES.cooldownDays)}
            {points > 0 && !tooMany && ` ${words.worth(rs(toRupees(points)))}.`}
          </p>
        </>
      )}
      <QuickText id="reason" label={words.reason} value={reason} onChange={setReason} ideas={words.reasons} />
      <div className="mt-auto pt-6">
        {!reason.trim() && <p className="mb-2 text-center text-sm text-soft">{words.reasonNeeded}</p>}
        <Button type="submit" disabled={!amountOk || !reason.trim() || correct.isPending}>{words.save}</Button>
      </div>
    </form>
  );
}
