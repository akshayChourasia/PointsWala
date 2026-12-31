'use client';
import { Check, CloudOff } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { useCustomerByPhone, useCustomers, useShopEntries } from '@/api/shopHooks';
import type { NewBill } from '@/api/shopTypes';
import { digits, nameOf, NumPad, prettyPhone, typed, useWhoIsHere } from '@/counter/ui';
import { pointsFor, RULES } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { billAdded, lockCounter, useApp, useAppDispatch } from '@/store';
import { Button, ButtonLink, cx, Header } from '@/ui/kit';

const LARGE_BILL = 10_000;
const SAME_BILL_MS = 5 * 60_000;

const isMobile = (p: string) => /^[6-9]\d{9}$/.test(p);

export default function BillPage() {
  const given = digits(useSearchParams().get('phone') ?? '').slice(0, 10);
  const [done, setDone] = useState<NewBill | null>(null);
  // A fresh form for each bill, so nothing from the last customer is left behind.
  return done ? <Done bill={done} onNext={() => setDone(null)} /> : <Form given={given} onDone={setDone} />;
}

function Form({ given, onDone }: { given: string; onDone: (b: NewBill) => void }) {
  const { t, num, rs } = useI18n();
  const words = t.counter.bill;
  const dispatch = useAppDispatch();
  const by = useWhoIsHere();
  const customers = useCustomers().data ?? [];
  const entries = useShopEntries().data ?? [];
  const unsent = useApp((s) => s.unsent);
  const shopId = useApp((s) => s.shop?.id ?? '');
  const [phone, setPhone] = useState(given);
  const [amount, setAmount] = useState('');
  const [field, setField] = useState<'phone' | 'amount'>(isMobile(given) ? 'amount' : 'phone');
  const refs = { phone: useRef<HTMLInputElement>(null), amount: useRef<HTMLInputElement>(null) };

  const bill = Number(amount);
  const points = pointsFor(bill);
  const ok = isMobile(phone) && points > 0;
  const known = customers.find((c) => c.phone === phone);
  const lookup = useCustomerByPhone(known ? '' : phone);
  const customer = known ?? lookup.data ?? undefined;
  const again = ok && (
    unsent.some((b) => b.phone === phone && b.bill === bill && Date.now() - b.at < SAME_BILL_MS)
    || entries.some((e) => e.kind === 'earn' && e.customerId === customer?.id && e.bill === bill && Date.now() - e.at < SAME_BILL_MS)
  );

  const putPhone = (p: string) => {
    setPhone(p);
    if (isMobile(p)) refs.amount.current?.focus();
  };
  const press = (key: string) => {
    if (field === 'amount') setAmount(typed(amount, key, 6));
    else putPhone(typed(phone, key, 10));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    const saved = { id: `b${Date.now()}${Math.floor(Math.random() * 1e6)}`, phone, bill, at: Date.now(), by };
    // Kept on the phone first. CounterKeeper sends it straight away when there is signal.
    dispatch(billAdded({ ...saved, shopId }));
    onDone(saved);
  };

  const box = (on: boolean) => cx('flex min-h-14 items-center rounded-2xl border-2 bg-white px-4', on ? 'border-brand' : 'border-edge');
  const input = 'min-w-0 flex-1 self-stretch bg-transparent pl-2 text-2xl font-bold tabular-nums outline-none';
  const recent = customers.slice(0, 6);
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <div className="-my-1.5"><Header title={words.title} back="/counter/" /></div>
      <label htmlFor="bill-phone" className="mb-1.5 font-semibold">{words.phone}</label>
      <div className={box(field === 'phone')}>
        <span className="text-lg text-soft">+91</span>
        {/* The keys below do the typing, so the phone's own keyboard stays away. */}
        <input
          id="bill-phone" ref={refs.phone} inputMode="none" autoComplete="off" autoFocus={!isMobile(given)}
          value={prettyPhone(phone)} onFocus={() => setField('phone')}
          onChange={(e) => putPhone(digits(e.target.value).replace(/^(91|0)(?=\d{10})/, '').slice(0, 10))}
          className={input}
        />
      </div>
      <div className="flex min-h-16 flex-col justify-center py-2">
        {phone.length < 10 && recent.length > 0 && (
            <div role="group" aria-label={words.recent} className="-mx-4 flex gap-2 overflow-x-auto px-4">
              {recent.map((c) => (
                <button key={c.id} type="button" onClick={() => putPhone(c.phone)} className="min-h-11 shrink-0 rounded-2xl bg-mint-deep px-4 font-semibold text-brand-deep">
                  {c.name ? c.name.split(' ')[0] : ''} <span className="font-normal">…{c.phone.slice(-4)}</span>
                </button>
              ))}
            </div>
        )}
        {phone.length === 10 && (
          again || bill >= LARGE_BILL ? (
            <p role="alert" className="rounded-xl bg-note px-3 py-1 text-sm font-medium">{again ? words.again : words.big}</p>
          ) : isMobile(phone) ? (
            <p role="status" className="px-1">
              {customer?.name && <span className="block font-semibold">{customer.name}</span>}
              <span className="text-soft">{customer ? words.known(num(customer.balance.available)) : lookup.isSuccess && words.newCustomer}</span>
            </p>
          ) : <p role="alert" className="px-1 font-medium text-alarm">{t.login.phoneBad}</p>
        )}
      </div>
      <label htmlFor="bill-amount" className="mb-1.5 font-semibold">{words.amount}</label>
      <div className={box(field === 'amount')}>
        <span className="text-2xl font-bold">₹</span>
        <input
          id="bill-amount" ref={refs.amount} inputMode="none" autoComplete="off" autoFocus={isMobile(given)}
          value={amount && num(bill)} onFocus={() => setField('amount')}
          onChange={(e) => setAmount(digits(e.target.value).replace(/^0+/, '').slice(0, 6))}
          className={input}
        />
      </div>
      <div className="mt-auto pt-3"><NumPad onKey={press} /></div>
      <Button type="submit" disabled={!ok} className="sticky -bottom-4 mt-2 shrink-0 shadow-[0_0_0_8px_var(--color-page)]">
        {ok ? words.give(num(points)) : amount && points === 0 ? words.small(rs(RULES.rupeesPerPoint)) : words.enter}
      </Button>
    </form>
  );
}

function Done({ bill, onNext }: { bill: NewBill; onNext: () => void }) {
  const { t, num, rs } = useI18n();
  const words = t.counter.bill;
  const dispatch = useAppDispatch();
  const counterMode = useApp((s) => s.counterMode);
  const waiting = useApp((s) => s.unsent.some((b) => b.id === bill.id));
  const customer = useCustomers().data?.find((c) => c.phone === bill.phone);
  return (
    <>
      <div className="pt-12 text-center">
        <span aria-hidden className="mx-auto grid size-24 animate-stamp place-items-center rounded-full bg-brand text-white"><Check size={52} strokeWidth={3} /></span>
        <h1 className="mt-5 text-2xl font-bold">{words.doneTitle(num(pointsFor(bill.bill)))}</h1>
        <p className="mt-2 text-lg text-balance">{words.doneSub(nameOf(customer ?? { name: '', phone: bill.phone }), rs(bill.bill))}</p>
        <p role="status" className={cx('mt-6 flex items-center gap-3 rounded-3xl p-5 text-left', waiting ? 'bg-note' : 'bg-mint-deep')}>
          {waiting && <CloudOff aria-hidden className="shrink-0 text-wait" />}
          {waiting ? words.saved : words.sent(RULES.cooldownDays)}
        </p>
      </div>
      <div className="mt-auto grid gap-3 pt-6">
        {counterMode ? <Button onClick={() => dispatch(lockCounter())}>{t.done}</Button> : (
          <>
            <Button onClick={onNext}>{words.next}</Button>
            <ButtonLink look="plain" href="/counter/" replace>{t.done}</ButtonLink>
          </>
        )}
      </div>
    </>
  );
}
