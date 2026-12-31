'use client';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAddStaff, useNewPin, useRemoveStaff, useStaff } from '@/api/shopHooks';
import { FIELD, SureButton } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, Card, Header, Pending } from '@/ui/kit';

export default function StaffPage() {
  const { t } = useI18n();
  const words = t.counter.staff;
  const dispatch = useAppDispatch();
  const staff = useStaff();
  const add = useAddStaff();
  const renew = useNewPin();
  const remove = useRemoveStaff();
  const [name, setName] = useState('');
  const [shown, setShown] = useState<{ id: string; pin: string; fresh: boolean } | null>(null);
  const failed = { onError: () => dispatch(showToast(t.counter.noSignal)) };
  if (!staff.data) return <Pending queries={[staff]} />;

  const taken = staff.data.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || taken || add.isPending) return;
    add.mutate(name, {
      ...failed,
      onSuccess: (r) => {
        setName('');
        setShown({ ...r, fresh: true });
      },
    });
  };
  return (
    <>
      <Header title={words.title} sub={words.sub} back="/counter/more/" />
      <ul className="grid gap-3">
        {staff.data.map((s) => (
          <li key={s.id}>
            <Card className="p-4">
              <p className="text-lg font-semibold">{s.name}{s.owner && <span className="ml-2 text-sm font-normal text-soft">{words.owner}</span>}</p>
              {shown?.id === s.id && (
                <div role="status" className="mt-3 rounded-2xl bg-note p-4 text-center">
                  <p className="font-semibold">{words.pinFor(s.name)}</p>
                  <p className="my-1 pl-[0.3em] text-4xl font-bold tracking-[0.3em]">{shown.pin}</p>
                  <p className="text-sm">{words.pinOnce}{!shown.fresh && ` ${words.old}`}</p>
                </div>
              )}
              <div className="mt-3 flex gap-3">
                <Button look="plain" onClick={() => renew.mutate(s.id, { ...failed, onSuccess: (r) => setShown({ ...r, fresh: false }) })}>
                  <KeyRound aria-hidden size={20} />{words.newPin}
                </Button>
                {!s.owner && (
                  <SureButton sure={words.sure} onSure={() => remove.mutate(s.id, { ...failed, onSuccess: () => dispatch(showToast(words.removed(s.name))) })}>
                    {words.remove}
                  </SureButton>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="mt-7">
        <h2 className="mb-2 text-lg font-semibold">{words.add}</h2>
        <input aria-label={words.name} placeholder={words.name} autoComplete="off" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className={`${FIELD} min-h-14`} />
        {name.trim() && taken && <p role="alert" className="mt-2 font-medium text-alarm">{words.taken}</p>}
        <Button type="submit" disabled={!name.trim() || taken || add.isPending} className="mt-3">{words.save}</Button>
      </form>
    </>
  );
}
