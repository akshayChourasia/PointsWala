'use client';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCheckPin } from '@/api/shopHooks';
import { SHOPS } from '@/api/sample';
import { MY_SHOP } from '@/api/shopSample';
import { NumPad, UnsentBanner } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { lockCounter, unlockCounter, useApp, useAppDispatch } from '@/store';
import { Button, ButtonLink, cx, Header } from '@/ui/kit';

const TRIES = 5;
const WAIT_SECONDS = 30;

export default function LockPage() {
  return useApp((s) => s.counterMode) ? <PinPad /> : <Start />;
}

function Start() {
  const { lock } = useI18n().t.counter;
  const dispatch = useAppDispatch();
  return (
    <>
      <Header title={lock.startTitle} back="/counter/" />
      <span aria-hidden className="mx-auto mt-4 grid size-24 place-items-center rounded-full bg-mint-deep text-brand"><Lock size={44} /></span>
      <p className="mt-6 text-lg">{lock.startSub}</p>
      <p className="mt-4 rounded-3xl bg-note p-5">{lock.ownerPin}</p>
      <div className="mt-auto grid gap-3 pt-6">
        <Button onClick={() => dispatch(lockCounter())}>{lock.start}</Button>
        <ButtonLink look="plain" href="/counter/staff/">{lock.seePins}</ButtonLink>
      </div>
    </>
  );
}

function PinPad() {
  const { lock } = useI18n().t.counter;
  const dispatch = useAppDispatch();
  const check = useCheckPin();
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(0);
  const [wait, setWait] = useState(0);
  const busy = wait > 0 || check.isPending;

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const press = (key: string) => {
    if (busy) return;
    const next = key === 'back' ? pin.slice(0, -1) : pin + key;
    setPin(next);
    if (next.length < 4) return;
    check.mutate(next, {
      onSuccess: (staff) => {
        if (staff) return void dispatch(unlockCounter(staff));
        setPin('');
        setWrong(wrong + 1);
        if ((wrong + 1) % TRIES === 0) setWait(WAIT_SECONDS);
      },
      onError: () => setPin(''),
    });
  };

  useEffect(() => {
    const type = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
    };
    window.addEventListener('keydown', type);
    return () => window.removeEventListener('keydown', type);
  });

  return (
    <>
      <div className="pt-8 text-center">
        <p className="text-lg text-soft">{SHOPS.find((s) => s.id === MY_SHOP)!.name}</p>
        <h1 className="mt-1 text-2xl font-bold">{lock.title}</h1>
        <div role="img" aria-label={lock.entered(pin.length)} className="mt-6 flex justify-center gap-4">
          {[0, 1, 2, 3].map((i) => <span key={i} className={cx('size-5 rounded-full border-2 border-brand', i < pin.length && 'bg-brand')} />)}
        </div>
        <p role="alert" className="mt-4 min-h-6 font-medium text-alarm">{wait > 0 ? lock.wait(wait) : wrong > 0 && pin === '' && lock.wrong}</p>
      </div>
      <UnsentBanner />
      <div className="mt-auto pt-3"><NumPad onKey={press} extra="" disabled={busy} /></div>
      <p className="mt-4 text-center text-sm text-soft">{lock.forgot}</p>
    </>
  );
}
