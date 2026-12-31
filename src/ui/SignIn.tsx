import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button } from './kit';
import { LangSwitch } from './LangSwitch';

const RESEND_SECONDS = 30;
const digits = (s: string) => s.replace(/\D/g, '');

const Logo = () => (
  <div aria-hidden className="mx-auto mt-10 grid size-18 place-items-center rounded-3xl bg-brand text-2xl font-bold text-white">PW</div>
);

/** Phone number, then the code sent to it. Customers and shops sign in the same way. */
export function SignIn({ title, sub, verify, onDone, footer }: {
  title: string; sub: string; verify: string; onDone: (phone: string) => void; footer: ReactNode;
}) {
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <>
      <div className="flex justify-end pt-4"><LangSwitch /></div>
      <Logo />
      {sent
        ? <CodeStep phone={phone} verify={verify} onChange={() => setSent(false)} onDone={() => onDone(phone)} />
        : <PhoneStep title={title} sub={sub} phone={phone} setPhone={setPhone} onSent={() => setSent(true)} />}
      {!sent && footer}
    </>
  );
}

function PhoneStep({ title, sub, phone, setPhone, onSent }: { title: string; sub: string; phone: string; setPhone: (p: string) => void; onSent: () => void }) {
  const { t } = useI18n();
  const [bad, setBad] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (/^[6-9]\d{9}$/.test(phone)) onSent();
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
            setPhone(digits(e.target.value).replace(/^(91|0)(?=\d{10})/, '').slice(0, 10));
          }}
          aria-invalid={bad}
          aria-describedby="phone-hint"
          className="min-w-0 flex-1 self-stretch rounded-r-2xl px-4 text-lg font-semibold tracking-wide outline-none"
        />
      </div>
      <p id="phone-hint" role={bad ? 'alert' : undefined} className={bad ? 'mt-2 font-medium text-alarm' : 'mt-2 text-soft'}>
        {bad ? t.login.phoneBad : t.login.phoneHint}
      </p>
      <Button type="submit" className="mt-6">{t.login.send}</Button>
    </form>
  );
}

function CodeStep({ phone, verify, onChange, onDone }: { phone: string; verify: string; onChange: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === 4) onDone();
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
      <p className="mt-6 text-soft">
        {t.login.noCode}{' '}
        <button
          type="button"
          disabled={wait > 0}
          onClick={() => {
            setWait(RESEND_SECONDS);
            dispatch(showToast(t.login.resent));
          }}
          className="min-h-11 font-semibold text-brand disabled:text-soft"
        >
          {wait > 0 ? t.login.resendIn(wait) : t.login.resend}
        </button>
      </p>
      <Button type="submit" disabled={code.length < 4} className="mt-4">{verify}</Button>
      <p className="mt-3 text-sm text-soft">{t.login.codeOnce}</p>
    </form>
  );
}
