import { useI18n } from '@/i18n';
import type { Shop, Wallet } from '@/domain/types';
import { useProgressText } from './RedeemProgress';
import { Row, ShopMark } from './kit';

export function WalletRow({ wallet: { shop, balance } }: { wallet: Wallet }) {
  const { t, num } = useI18n();
  const progress = useProgressText(balance);
  return (
    <Row
      href={`/shop/?id=${shop.id}`}
      mark={<ShopMark shop={shop} />}
      title={shop.name}
      sub={progress ? <span className="font-medium text-brand">{progress}</span> : balance.pending > 0 ? t.wallet.unlockingRow(num(balance.pending)) : shop.area}
      end={`${num(balance.available)} ${t.pts}`}
    />
  );
}

export function NearbyRow({ shop, mine }: { shop: Shop; mine?: boolean }) {
  const { t } = useI18n();
  return (
    <Row
      href={`/shop/?id=${shop.id}`}
      mark={<ShopMark shop={shop} />}
      title={shop.name}
      sub={
        <>
          {t.category[shop.category]} · {t.walk(shop.walkMinutes)}
          <span className="mt-1 block font-medium text-brand">{mine ? t.nearby.have : t.wallet.earnRate}</span>
        </>
      }
    />
  );
}
