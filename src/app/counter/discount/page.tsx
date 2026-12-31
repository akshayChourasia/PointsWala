'use client';
import { Check, QrCode } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApproveCode, useFindCode } from '@/api/shopHooks';
import type { CodeLookup, CodeProblem } from '@/api/shopTypes';
import { Scanner } from '@/counter/Scanner';
import { digits, nameOf, NumPad, typed, useWhoIsHere } from '@/counter/ui';
import { applyCap, RULES, toRupees } from '@/domain/rules';
import type { Redemption } from '@/domain/types';
import { useI18n } from '@/i18n';
import { lockCounter, useApp, useAppDispatch } from '@/store';
import { Button, ButtonLink, Card, Facts, Header } from '@/ui/kit';

const CAP = Math.round(RULES.billCap * 100);
const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
type Found = Extract<CodeLookup, { redemption: Redemption }>;

export default function DiscountPage() {
  const [found, setFound] = useState<Found | null>(null);
  const [done, setDone] = useState<Redemption | null>(null);
  if (done) return <Done r={done} />;
  return found ? <Bill found={found} onDone={setDone} onOther={() => setFound(null)} /> : <Code onFound={setFound} />;
}

function Code({ onFound }: { onFound: (f: Found) => void }) {
  const { t } = useI18n();
  const words = t.counter.discount;
  const find = useFindCode();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [bad, setBad] = useState<CodeProblem | 'noSignal' | 'noCamera' | null>(null);

  const check = (value: string) =>
    find.mutate(value, {
      onSuccess: (r) => ('problem' in r ? setBad(r.problem) : onFound(r)),
      onError: () => setBad('noSignal'),
    });
  const change = (value: string) => {
    const next = cleanCode(value);
    setBad(null);
    setCode(next);
    if (next.length === 6 && next !== code) check(next);
  };

  if (scanning)
    return (
      <>
        <Header title={words.title} back="/counter/" />
        <Scanner
          accept={(text) => (/^[A-Z0-9]{6}$/.test(text) ? text : null)}
          onFound={(value) => {
            setScanning(false);
            change(value);
          }}
          onFail={() => {
            setScanning(false);
            setBad('noCamera');
          }}
          onStop={() => setScanning(false)}
        />
      </>
    );
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (code.length === 6 && !find.isPending) check(code);
      }}
    >
      <Header title={words.title} back="/counter/" />
      <button
        type="button"
        onClick={() => {
          setBad(null);
          setCode('');
          setScanning(true);
        }}
        className="paper flex min-h-44 flex-col items-center justify-center gap-3 rounded-3xl bg-brand text-xl font-bold text-white active:bg-brand-deep"
      >
        <QrCode aria-hidden size={56} />
        {words.scan}
      </button>
      <label htmlFor="code" className="mt-6 mb-2 text-center font-semibold">{words.type}</label>
      <input
        id="code"
        value={code}
        onChange={(e) => change(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={bad !== null}
        aria-describedby="code-note"
        className="min-h-16 w-full rounded-2xl border-2 border-edge bg-white pl-[0.3em] text-center text-3xl font-bold tracking-[0.3em] uppercase outline-none focus:border-brand"
      />
      <p id="code-note" role={bad ? 'alert' : undefined} className={bad ? 'mt-3 text-center font-medium text-alarm' : 'mt-3 text-center text-soft'}>
        {bad === null ? words.help : bad === 'noSignal' ? t.counter.noSignal : bad === 'noCamera' ? words.noCamera : words.problem[bad]}
      </p>
      <div className="mt-auto pt-6"><Button type="submit" disabled={code.length < 6 || find.isPending}>{words.check}</Button></div>
    </form>
  );
}

function Bill({ found: { redemption: r, customer }, onDone, onOther }: { found: Found; onDone: (r: Redemption) => void; onOther: () => void }) {
  const { t, num, rs } = useI18n();
  const words = t.counter.discount;
  const approve = useApproveCode();
  const by = useWhoIsHere();
  const [amount, setAmount] = useState('');
  const bill = Number(amount);
  const { rupees, returned } = applyCap(r.asked, bill);
  const asked = toRupees(r.asked);
  const reduced = rupees > 0 && rupees < asked;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (rupees > 0 && !approve.isPending) approve.mutate({ id: r.id, bill, by }, { onSuccess: onDone });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <Header title={nameOf(customer)} sub={`${words.asked}: ${rs(asked)}`} back="/counter/" />
      <label htmlFor="discount-bill" className="mb-1.5 font-semibold">{words.bill}</label>
      <div className="flex min-h-14 items-center rounded-2xl border-2 border-brand bg-white px-4">
        <span className="text-2xl font-bold">₹</span>
        <input
          id="discount-bill" inputMode="none" autoComplete="off" autoFocus value={amount && num(bill)}
          onChange={(e) => setAmount(digits(e.target.value).replace(/^0+/, '').slice(0, 6))}
          className="min-w-0 flex-1 self-stretch bg-transparent pl-2 text-2xl font-bold tabular-nums outline-none"
        />
      </div>
      <Card className="mt-3 px-5 py-1">
        <Facts
          rows={[
            ...(reduced ? [] : [[words.limit(CAP), bill ? rs(Math.floor((bill * CAP) / 100)) : '–'] as [string, string]]),
            [words.pays, <span key="p" className="text-xl">{bill ? rs(bill - rupees) : '–'}</span>],
          ]}
        />
      </Card>
      {reduced && (
        <div role="status" className="mt-3 rounded-3xl bg-note px-5 py-3">
          <p className="font-semibold">{words.reducedTitle(rs(asked), rs(rupees))}</p>
          <p className="text-sm">{words.reducedWhy(CAP, num(returned))}</p>
        </div>
      )}
      {approve.isError && (
        <div role="alert" className="mt-3 rounded-3xl bg-alarm-soft px-5 py-3 font-medium text-alarm">
          <p>{approve.error.message === 'No connection' ? t.counter.noSignal : words.failed}</p>
          <button type="button" onClick={onOther} className="min-h-11 font-semibold underline">{words.other}</button>
        </div>
      )}
      <div className="mt-auto pt-3"><NumPad onKey={(k) => setAmount(typed(amount, k, 6))} /></div>
      <Button type="submit" disabled={rupees === 0 || approve.isPending} className="sticky -bottom-4 mt-2 shrink-0 shadow-[0_0_0_8px_var(--color-page)]">
        {rupees > 0 ? words.approve(rs(rupees)) : bill ? words.small : words.enter}
      </Button>
    </form>
  );
}

function Done({ r }: { r: Redemption }) {
  const { t, num, rs } = useI18n();
  const words = t.counter.discount;
  const dispatch = useAppDispatch();
  const counterMode = useApp((s) => s.counterMode);
  const [bill, off] = [r.bill ?? 0, r.applied ?? 0];
  return (
    <>
      <div role="status" className="pt-14 text-center">
        <span aria-hidden className="mx-auto grid size-24 animate-stamp place-items-center rounded-full bg-brand text-white"><Check size={52} strokeWidth={3} /></span>
        <h1 className="mt-5 text-4xl font-bold">{words.doneTitle(rs(bill - off))}</h1>
        <p className="mt-2 text-lg">{words.doneSub(rs(off), rs(bill))}</p>
        <p className="mt-6 rounded-3xl bg-mint-deep p-5">{words.doneNote}{r.earned ? ` ${words.earned(num(r.earned))}` : null}</p>
      </div>
      <div className="mt-auto pt-6">
        {counterMode
          ? <Button onClick={() => dispatch(lockCounter())}>{t.done}</Button>
          : <ButtonLink href="/counter/" replace>{t.done}</ButtonLink>}
      </div>
    </>
  );
}
