import { CloudOff, Delete, Minus, PencilLine, Plus, User } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { ShopCustomer, ShopEntry } from '@/api/shopTypes';
import { reversedIds } from '@/domain/ledger';
import { toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { amountText, signed } from '@/ui/EntryRow';
import { Button, cx, List, Row } from '@/ui/kit';

export const digits = (s: string) => s.replace(/\D/g, '');
export const prettyPhone = (p: string) => (p.length > 5 ? `${p.slice(0, 5)}\u00a0${p.slice(5)}` : p);
export const initialsOf = (name: string) => name.split(' ').map((w) => w[0]).slice(0, 2).join('');
/** What to call a customer who may not have given a name yet. */
export const nameOf = (c: { name: string; phone: string }) => c.name || prettyPhone(c.phone);
export const useWhoIsHere = () => useApp((s) => s.operator?.name ?? s.owner);

export const FIELD = 'w-full rounded-2xl border-[1.5px] border-edge bg-white px-4 text-base placeholder:text-soft';

const KEY = 'grid min-h-12 place-items-center rounded-2xl bg-white text-2xl font-semibold active:bg-mint-deep disabled:opacity-40';

/** Big number keys. They leave the focus where it is, so a real keyboard works too. */
export function NumPad({ onKey, extra = '00', disabled }: { onKey: (key: string) => void; extra?: string; disabled?: boolean }) {
  const { t } = useI18n();
  const key = (k: string, face: ReactNode = k, label?: string) => (
    <button key={k} type="button" disabled={disabled} aria-label={label} onPointerDown={(e) => e.preventDefault()} onClick={() => onKey(k)} className={KEY}>
      {face}
    </button>
  );
  return (
    <div className="grid grid-cols-3 gap-2">
      {[...'123456789'].map((k) => key(k))}
      {extra ? key(extra) : <span />}
      {key('0')}
      {key('back', <Delete aria-hidden size={28} />, t.counter.bill.backspace)}
    </div>
  );
}

export const typed = (value: string, key: string, max: number) =>
  key === 'back' ? value.slice(0, -1) : (value + key).replace(/^0+/, '').slice(0, max);

export const CustomerMark = ({ customer }: { customer: { name: string } }) => (
  <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-mint-deep font-bold text-brand-deep">
    {customer.name ? initialsOf(customer.name) : <User />}
  </span>
);

const ICON = { earn: Plus, redeem: Minus, adjust: PencilLine };

/** Ledger lines, headed by the customer or, on a customer's own page, by what happened. */
export function ShopEntries({ entries, all, customers }: { entries: ShopEntry[]; all: ShopEntry[]; customers?: ShopCustomer[] }) {
  const i18n = useI18n();
  const { t, rs, time, day } = i18n;
  const gone = reversedIds(all);
  const what = (e: ShopEntry) =>
    e.kind === 'earn' ? t.counter.ledger.billRow(rs(e.bill))
      : e.kind === 'redeem' ? t.counter.ledger.discountRow(rs(toRupees(e.points)), rs(e.bill))
        : e.reason;
  return (
    <List>
      {entries.map((e) => {
        const Icon = ICON[e.kind];
        const amount = signed(e);
        const customer = customers?.find((c) => c.id === e.customerId);
        const colour = gone.has(e.id) ? 'text-soft' : amount < 0 ? 'text-alarm' : 'text-brand';
        return (
          <Row
            key={e.id}
            href={`/counter/entry/?id=${e.id}`}
            mark={customer ? <CustomerMark customer={customer} /> : (
              <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full bg-page', colour)}><Icon /></span>
            )}
            title={customer ? nameOf(customer) : t.counter.entry[e.kind]}
            sub={`${what(e)} · ${customer ? time(e.at) : day(e.at)}`}
            end={
              <span className={colour}>
                <span className={cx(gone.has(e.id) && 'line-through')}>{amountText(i18n, amount)}</span>
                {gone.has(e.id) && <span className="block text-sm">{t.counter.ledger.takenBack}</span>}
              </span>
            }
          />
        );
      })}
    </List>
  );
}

export function UnsentBanner() {
  const { t } = useI18n();
  const count = useApp((s) => s.unsent.length);
  const locked = useApp((s) => s.counterMode);
  if (count === 0) return null;
  const body = (
    <>
      <CloudOff aria-hidden className="shrink-0 text-wait" />
      <span>
        <span className="block font-semibold">{t.counter.unsent.banner(count)}</span>
        <span className="block text-sm">{t.counter.unsent.bannerSub}</span>
      </span>
    </>
  );
  const look = 'mt-3 flex items-center gap-4 rounded-3xl bg-note p-4';
  return locked ? <div className={look}>{body}</div> : <Link href="/counter/unsent/" className={look}>{body}</Link>;
}

/** Segmented choice. */
export function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-white p-1">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={cx('min-h-12 flex-1 rounded-xl px-1 font-semibold', id === value ? 'bg-brand text-white' : 'text-ink')}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** Free text with ready-made answers one tap away. */
export function QuickText({ id, label, value, onChange, ideas }: {
  id: string; label: string; value: string; onChange: (v: string) => void; ideas: string[];
}) {
  return (
    <>
      <label htmlFor={id} className="mt-5 mb-2 font-semibold">{label}</label>
      <div className="mb-3 flex flex-wrap gap-2">
        {ideas.map((idea) => (
          <button
            key={idea}
            type="button"
            aria-pressed={value === idea}
            onClick={() => onChange(idea)}
            className={cx('min-h-11 rounded-2xl border-[1.5px] px-4 py-2 text-left text-sm font-medium', value === idea ? 'border-brand bg-mint-deep' : 'border-edge bg-white')}
          >
            {idea}
          </button>
        ))}
      </div>
      <textarea id={id} rows={2} maxLength={300} value={value} onChange={(e) => onChange(e.target.value)} className={`${FIELD} py-3`} />
    </>
  );
}

/** Needs a second tap within a few seconds, so nothing is removed by accident. */
export function SureButton({ sure, onSure, children, ...p }: Omit<ComponentProps<typeof Button>, 'onClick'> & { sure: string; onSure: () => void }) {
  const [asked, setAsked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Button
      look="plain"
      {...p}
      onClick={() => {
        clearTimeout(timer.current);
        if (asked) onSure();
        else timer.current = setTimeout(() => setAsked(false), 4000);
        setAsked(!asked);
      }}
    >
      <span className={cx(asked && 'text-alarm')}>{asked ? sure : children}</span>
    </Button>
  );
}
