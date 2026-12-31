'use client';
import { useShops, useWallets } from '@/api/hooks';
import { useI18n } from '@/i18n';
import { Header, List, Pending } from '@/ui/kit';
import { NearbyRow } from '@/ui/ShopRows';

export default function Nearby() {
  const { t } = useI18n();
  const shops = useShops();
  const wallets = useWallets();
  const mine = new Set(wallets.data?.map((w) => w.shop.id));
  // Shops that are new to the customer come first.
  const sorted = [...(shops.data ?? [])].sort((a, b) => Number(mine.has(a.id)) - Number(mine.has(b.id)) || a.walkMinutes - b.walkMinutes);
  return (
    <>
      <Header title={t.nearby.title} back="/wallet/" />
      <p className="mb-4 text-soft">{t.nearby.sub}</p>
      {shops.data && wallets.data ? (
        <List>{sorted.map((s) => <NearbyRow key={s.id} shop={s} mine={mine.has(s.id)} />)}</List>
      ) : (
        <Pending queries={[shops, wallets]} />
      )}
    </>
  );
}
