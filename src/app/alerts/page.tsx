'use client';
import { Clock, Medal, MessageCircle, Plus } from 'lucide-react';
import { useEffect } from 'react';
import { useAlerts, useMarkAlertsRead, useShops } from '@/api/hooks';
import type { Alert } from '@/domain/types';
import { useI18n, type I18n } from '@/i18n';
import { Empty, Header, List, Pending, Row } from '@/ui/kit';

const ICON = { earned: Plus, expiring: Clock, tier: Medal, resolved: MessageCircle };

function say({ t, num }: I18n, a: Alert, shop: string) {
  if (a.kind === 'earned') return t.alerts.earned(num(a.points), shop);
  if (a.kind === 'expiring') return t.alerts.expiring(num(a.points), shop, a.days);
  if (a.kind === 'tier') return t.alerts.tier(t.tier[a.tier], shop);
  return t.alerts.resolved(shop);
}

export default function Alerts() {
  const i18n = useI18n();
  const { t, day } = i18n;
  const alerts = useAlerts();
  const shops = useShops();
  const { mutate: markRead } = useMarkAlertsRead();
  const unread = alerts.data?.unread;
  useEffect(() => {
    if (unread) markRead();
  }, [unread, markRead]);
  return (
    <>
      <Header title={t.alerts.title} back="/wallet/" />
      {!alerts.data || !shops.data ? (
        <Pending queries={[alerts, shops]} />
      ) : alerts.data.items.length === 0 ? (
        <Empty title={t.alerts.empty} sub={t.alerts.emptySub} />
      ) : (
        <List>
          {alerts.data.items.map((a) => {
            const Icon = ICON[a.kind];
            return (
              <Row
                key={a.id}
                href={a.kind === 'resolved' ? `/issue/?id=${a.issueId}` : `/shop/?id=${a.shopId}`}
                mark={<span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-mint text-brand"><Icon /></span>}
                title={say(i18n, a, shops.data.find((s) => s.id === a.shopId)?.name ?? '')}
                sub={day(a.at)}
              />
            );
          })}
        </List>
      )}
    </>
  );
}
