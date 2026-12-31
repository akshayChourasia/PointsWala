'use client';
import { useI18n } from '@/i18n';
import { setSide, shopSignedIn, useAppDispatch } from '@/store';
import { Button } from '@/ui/kit';
import { SignIn } from '@/ui/SignIn';

export default function ShopLogin() {
  const { login } = useI18n().t.counter;
  const dispatch = useAppDispatch();
  return (
    <SignIn
      title={login.title}
      sub={login.sub}
      verify={login.verify}
      side="shop"
      onDone={(account) => dispatch(shopSignedIn(account))}
      footer={<Button look="plain" className="mt-6" onClick={() => dispatch(setSide('customer'))}>{login.iAmACustomer}</Button>}
    />
  );
}
