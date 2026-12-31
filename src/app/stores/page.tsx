'use client';
import { useWallets } from '@/api/hooks';
import { useI18n } from '@/i18n';
import { Header, List, Pending } from '@/ui/kit';
import { WalletRow } from '@/ui/ShopRows';

export default function Stores() {
  const { t } = useI18n();
  const wallets = useWallets();
  return (
    <>
      <Header title={t.stores.title} back="/wallet/" />
      {wallets.data ? <List>{wallets.data.map((w) => <WalletRow key={w.shop.id} wallet={w} />)}</List> : <Pending queries={[wallets]} />}
    </>
  );
}
