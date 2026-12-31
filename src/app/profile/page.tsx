'use client';
import { CUSTOMER } from '@/api/sample';
import { useI18n } from '@/i18n';
import { signedOut, useApp, useAppDispatch } from '@/store';
import { Button, Card, Header } from '@/ui/kit';
import { LangSwitch } from '@/ui/LangSwitch';

export default function Profile() {
  const { t } = useI18n();
  const phone = useApp((s) => s.phone);
  const dispatch = useAppDispatch();
  return (
    <>
      <Header title={t.profile.title} back="/wallet/" />
      <Card className="p-5">
        <p className="text-xl font-semibold">{CUSTOMER}</p>
        <p className="mt-3 text-sm text-soft">{t.profile.phone}</p>
        <p className="font-semibold">+91 ••••• {phone.slice(5)}</p>
      </Card>
      <h2 className="mt-6 mb-2 text-lg font-semibold">{t.profile.lang}</h2>
      <LangSwitch />
      <div className="mt-auto pt-8">
        <Button look="plain" onClick={() => dispatch(signedOut())}>{t.profile.signOut}</Button>
        <p className="mt-3 text-center text-sm text-soft">{t.profile.signOutSub}</p>
      </div>
    </>
  );
}
