import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { demo } from '@/api/mock';
import { useWaitingRedemption } from '@/api/hooks';
import type { Persona } from '@/api/sample';
import { billForFull } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { setSide, useApp, useAppDispatch } from '@/store';
import { Button, cx } from '@/ui/kit';

const PERSONAS: Persona[] = ['regular', 'first', 'empty'];

/** Switches between the two apps and plays the other person. Delete this folder once the server is real. */
export function DemoBar() {
  const { t, rs } = useI18n();
  const signedIn = useApp((s) => s.signedIn);
  const { data: code } = useWaitingRedemption();
  const { data: persona } = useQuery({ queryKey: ['persona'], queryFn: demo.persona });
  const client = useQueryClient();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const shop = useApp((s) => s.side === 'shop');
  const phone = useApp((s) => s.phone);
  const { data: weak } = useQuery({ queryKey: ['weak'], queryFn: demo.weakSignal });
  const { data: staff } = useQuery({ queryKey: ['demo-staff'], queryFn: demo.staff });
  // A bill added for the number used to sign in as the customer reaches that customer.
  useEffect(() => {
    if (!phone) return;
    demo.setPhone(phone);
    client.invalidateQueries();
  }, [phone, client]);
  const sheet = useRef<HTMLDialogElement>(null);

  const act = (change: () => unknown, goTo?: string) => async () => {
    await change();
    sheet.current?.close();
    client.invalidateQueries();
    if (goTo) router.push(goTo);
  };
  const full = code ? billForFull(code.asked) * 2 : 0;
  const small = code ? Math.round((billForFull(code.asked) * 0.4) / 10) * 10 : 0;

  return (
    <>
      <button
        type="button"
        onClick={() => sheet.current?.showModal()}
        className="flex min-h-11 shrink-0 items-center justify-between bg-note px-4 text-sm font-semibold text-[#5a4300]"
      >
        <span>{t.demo.bar}</span>
        <span className="flex items-center gap-1.5"><SlidersHorizontal aria-hidden size={16} />{t.demo.open}</span>
      </button>
      <dialog
        ref={sheet}
        aria-labelledby="demo-title"
        onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}
        className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-[440px] rounded-t-3xl bg-white backdrop:bg-black/50 open:animate-rise"
      >
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="demo-title" className="pt-2 text-xl font-semibold">{t.demo.title}</h2>
            <button type="button" aria-label={t.close} onClick={() => sheet.current?.close()} className="grid size-11 shrink-0 place-items-center">
              <X aria-hidden />
            </button>
          </div>
          <p className="text-soft">{t.demo.sub}</p>

          <Button className="mt-5" onClick={act(() => dispatch(setSide(shop ? 'customer' : 'shop')))}>{shop ? t.demo.toCustomer : t.demo.toShop}</Button>
          {shop ? (
            <>
              <h3 className="mt-6 mb-3 font-semibold">{t.demo.asCustomer}</h3>
              {code ? <p className="rounded-2xl bg-page p-4 text-lg font-semibold">{t.demo.code(code.code)}</p> : <Button look="plain" onClick={act(demo.ask)}>{t.demo.ask}</Button>}
              <h3 className="mt-6 mb-3 font-semibold">{t.demo.signal}</h3>
              <Button look="plain" onClick={act(() => demo.setWeakSignal(!weak))}>{weak ? t.demo.signalOn : t.demo.signalOff}</Button>
              <h3 className="mt-6 mb-3 font-semibold">{t.demo.pins}</h3>
              <ul className="rounded-2xl bg-page p-4">
                {staff?.map((s) => <li key={s.id} className="flex justify-between gap-4 py-1">{s.name}<b className="tracking-widest">{s.pin}</b></li>)}
              </ul>
            </>
          ) : (
            <>
            <h3 className="mt-6 mb-3 font-semibold">{t.demo.shopkeeper}</h3>
            {code ? (
              <div className="grid gap-2.5">
                <Button onClick={act(() => demo.approve(full), `/code/?id=${code.id}`)}>{t.demo.big(rs(full))}</Button>
                <Button look="plain" onClick={act(() => demo.approve(small), `/code/?id=${code.id}`)}>{t.demo.small(rs(small))}</Button>
                <Button look="plain" onClick={act(demo.expire, `/code/?id=${code.id}`)}>{t.demo.expire}</Button>
              </div>
            ) : (
              <p className="rounded-2xl bg-page p-4">{t.demo.noCode}</p>
            )}

            <h3 className="mt-6 mb-3 font-semibold">{t.demo.customer}</h3>
            <div className="grid gap-2.5">
              {PERSONAS.map((p) => (
                <Button
                  key={p}
                  look="plain"
                  className={cx(persona === p && 'border-brand bg-mint text-brand')}
                  onClick={act(() => demo.reset(p), signedIn ? '/wallet/' : undefined)}
                >
                  {t.demo[p]}
                </Button>
              ))}
            </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
