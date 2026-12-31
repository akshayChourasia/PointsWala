import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { session, type Account } from '@/api/session';
import type { LoginProblem } from '@/domain/types';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import type { Side } from './guard';
import { Button } from './kit';
import { LangSwitch } from './LangSwitch';

const RESEND_SECONDS = 30;
const digits = (s: string) => s.replace(/\D/g, '');

/** What went wrong, in the reader's language. Anything else means the request did not get through. */
function useProblem() {
  const { login } = useI18n().t;
  return (e: Error | null) => e && (login.problem[e.message as LoginProblem] ?? login.failed);
}

/** A code sent moments ago still works, so asking again too soon counts as sent. */
const sendCode = (phone: string) =>
  session.sendCode(phone).catch((e: Error) => {
    if (e.message !== 'wait') throw e;
  });

const Logo = () => (
  <div aria-hidden className="mx-auto mt-10 grid size-18 place-items-center rounded-3xl bg-brand text-2xl font-bold text-white">PW</div>
);

/** Phone number, then the code sent to it. Customers and shops sign in the same way. */
export function SignIn({ side, title, sub, verify, onDone, footer }: {
  side: Side; title: string; sub: string; verify: string; onDone: (account: Account & { phone: string }) => void; footer: ReactNode;
}) {
  const client = useQueryClient();
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <>
      <div className="flex justify-end pt-4"><LangSwitch /></div>
      <Logo />
      {sent
        ? <CodeStep phone={phone} verify={verify} onChange={() => setSent(false)} side={side} onDone={(account) => {
          // Nothing of the last person on this phone may stay on screen.
          client.clear();
          onDone({ ...account, phone });
        }} />
        : <PhoneStep title={title} sub={sub} phone={phone} setPhone={setPhone} onSent={() => setSent(true)} />}
      {!sent && footer}
    </>
  );
}

function PhoneStep({ title, sub, phone, setPhone, onSent }: { title: string; sub: string; phone: string; setPhone: (p: string) => void; onSent: () => void }) {
  const { t } = useI18n();
  const [bad, setBad] = useState(false);
  const send = useMutation({ mutationFn: sendCode, onSuccess: onSent });
  const failed = useProblem()(send.error);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (send.isPending) return;
    if (/^[6-9]\d{9}$/.test(phone)) send.mutate(phone);
    else setBad(true);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className="mt-6 text-center">
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        <p className="mt-2 text-soft text-balance">{sub}</p>
      </div>
      <label htmlFor="phone" className="mt-9 mb-2 font-semibold">{t.login.phone}</label>
      <div className="flex min-h-15 items-center rounded-2xl border-[1.5px] border-edge bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand">
        <span className="border-r border-line px-4 text-lg">+91</span>
        <input
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={phone}
          onChange={(e) => {
            setBad(false);
            send.reset();
            setPhone(digits(e.target.value).replace(/^(91|0)(?=\d{10})/, '').slice(0, 10));
          }}
          aria-invalid={bad}
          aria-describedby="phone-hint"
          className="min-w-0 flex-1 self-stretch rounded-r-2xl px-4 text-lg font-semibold tracking-wide outline-none"
        />
      </div>
      <p id="phone-hint" role={bad || failed ? 'alert' : undefined} className={bad || failed ? 'mt-2 font-medium text-alarm' : 'mt-2 text-soft'}>
        {bad ? t.login.phoneBad : failed ?? t.login.phoneHint}
      </p>
      <Button type="submit" disabled={send.isPending} className="mt-6">{t.login.send}</Button>
    </form>
  );
}

function CodeStep({ side, phone, verify, onChange, onDone }: {
  side: Side; phone: string; verify: string; onChange: () => void; onDone: (account: Account) => void;
}) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(RESEND_SECONDS);
  const check = useMutation({ mutationFn: session.verify, onSuccess: onDone, onError: () => setCode('') });
  const resend = useMutation({
    mutationFn: sendCode,
    onSuccess: () => {
      check.reset();
      setWait(RESEND_SECONDS);
      dispatch(showToast(t.login.resent));
    },
  });
  const failed = useProblem()(resend.error ?? check.error);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === 4 && !check.isPending) check.mutate({ phone, code, side });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col text-center">
      <h1 className="mt-6 text-2xl font-bold">{t.login.codeTitle}</h1>
      <p className="mt-2 text-soft">
        {t.login.codeSent(`+91 ${phone.slice(0, 5)} ${phone.slice(5)}`)}{' '}
        <button type="button" onClick={onChange} className="min-h-11 font-semibold text-brand">{t.login.change}</button>
      </p>
      {/* One real field, drawn as four boxes, so SMS autofill and paste both work. */}
      <div className="relative mx-auto mt-6 flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            aria-hidden
            className={`grid h-16 w-14 place-items-center rounded-2xl border-2 bg-white text-2xl font-bold ${i === Math.min(code.length, 3) ? 'border-brand' : 'border-edge'}`}
          >
            {code[i]}
          </span>
        ))}
        <input
          aria-label={t.login.code}
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(digits(e.target.value).slice(0, 4))}
          className="absolute inset-0 size-full rounded-2xl opacity-0"
        />
      </div>
      {failed && <p role="alert" className="mt-4 font-medium text-alarm">{failed}</p>}
      <p className="mt-6 text-soft">
        {t.login.noCode}{' '}
        <button
          type="button"
          disabled={wait > 0 || resend.isPending}
          onClick={() => resend.mutate(phone)}
          className="min-h-11 font-semibold text-brand disabled:text-soft"
        >
          {wait > 0 ? t.login.resendIn(wait) : t.login.resend}
        </button>
      </p>
      <Button type="submit" disabled={code.length < 4 || check.isPending} className="mt-4">{verify}</Button>
      <p className="mt-3 text-sm text-soft">{t.login.codeOnce}</p>
    </form>
  );
}
