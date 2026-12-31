'use client';
import { useAlerts, useShops } from '@/api/hooks';
import { useI18n } from '@/i18n';
import { setSide, signedIn, useAppDispatch } from '@/store';
import { Button } from '@/ui/kit';
import { SignIn } from '@/ui/SignIn';

export default function Login() {
  const { t, num } = useI18n();
  const dispatch = useAppDispatch();
  const alerts = useAlerts().data?.items;
  const shops = useShops().data;
  const earned = alerts?.find((a) => a.kind === 'earned');
  const shop = shops?.find((s) => s.id === earned?.shopId);
  return (
    <SignIn
      title={earned ? t.login.earned(num(earned.points)) : t.login.welcome}
      sub={earned && shop ? t.login.earnedFrom(shop.name) : t.login.welcomeSub}
      verify={t.login.verify}
      side="customer"
      onDone={(account) => dispatch(signedIn(account))}
      footer={<Button look="plain" className="mt-6" onClick={() => dispatch(setSide('shop'))}>{t.counter.login.iOwnAShop}</Button>}
    />
  );
}
