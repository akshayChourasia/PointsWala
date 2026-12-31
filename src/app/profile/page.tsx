'use client';
import { useState, type FormEvent } from 'react';
import { useSetName } from '@/api/hooks';
import { session } from '@/api/session';
import { FIELD } from '@/counter/ui';
import { useI18n } from '@/i18n';
import { named, showToast, signedOut, useApp, useAppDispatch } from '@/store';
import { Button, Card, Header } from '@/ui/kit';
import { LangSwitch } from '@/ui/LangSwitch';

export default function Profile() {
  const { t } = useI18n();
  const phone = useApp((s) => s.phone);
  const saved = useApp((s) => s.name);
  const dispatch = useAppDispatch();
  const [name, setName] = useState(saved);
  const save = useSetName();
  const clean = name.trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!clean || clean === saved || save.isPending) return;
    save.mutate(clean, {
      onSuccess: () => {
        dispatch(named(clean));
        dispatch(showToast(t.profile.nameSaved));
      },
      onError: () => dispatch(showToast(t.profile.nameFailed)),
    });
  };
  return (
    <>
      <Header title={t.profile.title} back="/wallet/" />
      <Card className="p-5">
        <form onSubmit={submit}>
          <label htmlFor="name" className="mb-2 block font-semibold">{t.profile.name}</label>
          <input id="name" autoComplete="name" maxLength={40} aria-describedby="name-hint" value={name} onChange={(e) => setName(e.target.value)} className={`${FIELD} min-h-14`} />
          <p id="name-hint" className="mt-2 text-sm text-soft">{t.profile.nameHint}</p>
          {clean && clean !== saved && <Button type="submit" disabled={save.isPending} className="mt-3">{t.profile.saveName}</Button>}
        </form>
        <p className="mt-4 text-sm text-soft">{t.profile.phone}</p>
        <p className="font-semibold">+91 ••••• {phone.slice(5)}</p>
      </Card>
      <h2 className="mt-6 mb-2 text-lg font-semibold">{t.profile.lang}</h2>
      <LangSwitch />
      <div className="mt-auto pt-8">
        <Button
          look="plain"
          onClick={() => {
            void session.signOut('customer');
            dispatch(signedOut());
          }}
        >
          {t.profile.signOut}
        </Button>
        <p className="mt-3 text-center text-sm text-soft">{t.profile.signOutSub}</p>
      </div>
    </>
  );
}
