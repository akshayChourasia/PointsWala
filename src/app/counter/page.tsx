'use client';
import { Lock, LogOut, MessageCircleWarning, ReceiptIndianRupee, ScanLine } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useCustomers, useLeave, useShopEntries, useShopIssues } from '@/api/shopHooks';
import type { ShopCustomer, ShopEntry } from '@/api/shopTypes';
import { ShopEntries, UnsentBanner } from '@/counter/ui';
import { owed, todayAt } from '@/domain/ledger';
import { useI18n } from '@/i18n';
import { leaveCounter, lockCounter, showToast, useApp, useAppDispatch } from '@/store';
import { Button, Card, Empty, Pending, SectionTitle, ShopMark } from '@/ui/kit';
import { Ticket } from '@/ui/Ticket';

export default function CounterHome() {
  const operator = useApp((s) => s.operator);
  return operator ? <StaffHome name={operator.name} owner={operator.owner} /> : <OwnerHome />;
}

function Top({ sub, children }: { sub?: string; children?: ReactNode }) {
  const shop = useApp((s) => s.shop);
  return (
    <header className="flex items-center gap-3 py-4">
      {shop && <ShopMark shop={shop} />}
      <div className="min-w-0 flex-1">
        <h1 className="text-lg font-semibold">{shop?.name}</h1>
        <p className="text-sm text-soft">{sub ?? shop?.area}</p>
      </div>
      {children}
    </header>
  );
}

function MainActions() {
  const { home } = useI18n().t.counter;
  const look = 'flex min-h-38 flex-col justify-between gap-3 rounded-3xl p-4';
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link href="/counter/bill/" className={`${look} paper bg-brand text-white active:bg-brand-deep`}>
        <ReceiptIndianRupee aria-hidden size={36} />
        <span><span className="block text-xl font-bold">{home.bill}</span><span className="block text-sm">{home.billSub}</span></span>
      </Link>
      <Link href="/counter/discount/" className={`${look} bg-mint-deep text-brand-deep active:bg-[#b9dccf]`}>
        <ScanLine aria-hidden size={36} />
        <span><span className="block text-xl font-bold">{home.discount}</span><span className="block text-sm">{home.discountSub}</span></span>
      </Link>
    </div>
  );
}

/** What staff see: two actions and a lock. Nothing about the shop's money. */
function StaffHome({ name, owner }: { name: string; owner?: boolean }) {
  const { home, noSignal } = useI18n().t.counter;
  const dispatch = useAppDispatch();
  const leave = useLeave();
  const goBack = () => leave.mutate(undefined, {
    onSuccess: () => dispatch(leaveCounter()),
    // The server wants the owner's PIN again when it was entered a while ago.
    onError: (e) => dispatch(e.message === 'No connection' ? showToast(noSignal) : lockCounter()),
  });
  return (
    <>
      <Top sub={home.atCounter(name)} />
      <MainActions />
      <UnsentBanner />
      <div className="mt-auto grid gap-3 pt-6">
        <Button look="plain" onClick={() => dispatch(lockCounter())}><Lock aria-hidden />{home.lockNow}</Button>
        {owner && <Button look="plain" disabled={leave.isPending} onClick={goBack}><LogOut aria-hidden />{home.leave}</Button>}
      </div>
    </>
  );
}

function OwnerHome() {
  const { t } = useI18n();
  const customers = useCustomers();
  const entries = useShopEntries();
  const open = useShopIssues().data?.filter((i) => !i.resolvedAt).length ?? 0;
  return (
    <>
      <Top>
        <Link href="/counter/lock/" aria-label={t.counter.home.lock} className="grid size-12 place-items-center rounded-full bg-white"><Lock aria-hidden /></Link>
      </Top>
      <MainActions />
      <UnsentBanner />
      {open > 0 && (
        <Link href="/counter/problems/" className="mt-3 flex items-center gap-4 rounded-3xl bg-alarm-soft p-4 font-semibold">
          <MessageCircleWarning aria-hidden className="shrink-0 text-alarm" />
          {t.counter.home.problems(open)}
        </Link>
      )}
      {!customers.data || !entries.data
        ? <Pending queries={[customers, entries]} />
        : <Books customers={customers.data} entries={entries.data} />}
    </>
  );
}

function Books({ customers, entries }: { customers: ShopCustomer[]; entries: ShopEntry[] }) {
  const { t, num, rs } = useI18n();
  const { home } = t.counter;
  const debt = owed(entries, Date.now());
  const today = todayAt(entries, new Date().setHours(0, 0, 0, 0));
  return (
    <>
      <div className="mt-3">
        <Ticket
          look="amber"
          top={
            <>
              <h2 className="font-medium">{home.owe}</h2>
              <p className="text-4xl font-bold tracking-tight">{rs(debt.ready + debt.locked)}</p>
              <p className="text-sm">{home.oweSub(num(debt.people))}</p>
            </>
          }
        >
          <div className="flex justify-between gap-4">
            <p><span className="block text-sm">{home.ready}</span><span className="text-lg font-semibold">{rs(debt.ready)}</span></p>
            <p className="text-right"><span className="block text-sm">{home.locked}</span><span className="text-lg font-semibold">{rs(debt.locked)}</span></p>
          </div>
        </Ticket>
      </div>
      <SectionTitle>{home.today}</SectionTitle>
      <Card className="grid grid-cols-3 px-2 py-4 text-center">
        {[[home.billed, rs(today.billed)], [home.discounts, rs(today.discounts)], [home.served, num(today.customers)]].map(([name, value]) => (
          <p key={name} className="flex flex-col-reverse justify-end border-line px-1 not-last:border-r">
            <span className="text-sm text-soft">{name}</span>
            <span className="text-xl font-bold">{value}</span>
          </p>
        ))}
      </Card>
      <SectionTitle href="/counter/ledger/">{home.recent}</SectionTitle>
      {entries.length > 0 ? <ShopEntries entries={entries.slice(0, 4)} all={entries} customers={customers} /> : <Empty title={home.empty} />}
    </>
  );
}
