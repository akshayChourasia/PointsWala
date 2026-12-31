'use client';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState, type ComponentProps, type FormEvent } from 'react';
import { useCreateIssue, useWallets } from '@/api/hooks';
import type { IssueType, Shop } from '@/domain/types';
import { useI18n } from '@/i18n';
import { showToast, useAppDispatch } from '@/store';
import { Button, Empty, Header, Pending } from '@/ui/kit';
import { useReplace } from '@/ui/nav';

const TYPES: IssueType[] = ['missing', 'balance', 'redeem', 'other'];
const FIELD = 'w-full rounded-2xl border-[1.5px] border-edge bg-white px-4 text-base';

export default function Report() {
  const { t } = useI18n();
  const wallets = useWallets();
  return (
    <>
      <Header title={t.report.title} back="/support/" />
      {!wallets.data ? (
        <Pending queries={[wallets]} />
      ) : wallets.data.length === 0 ? (
        <Empty title={t.report.noShops} />
      ) : (
        <Form shops={wallets.data.map((w) => w.shop)} />
      )}
    </>
  );
}

function Form({ shops }: { shops: Shop[] }) {
  const { t } = useI18n();
  const params = useSearchParams();
  const replace = useReplace();
  const dispatch = useAppDispatch();
  const create = useCreateIssue();
  const [shopId, setShopId] = useState(shops.find((s) => s.id === params.get('shop'))?.id ?? shops[0]!.id);
  const [type, setType] = useState<IssueType>(TYPES.find((x) => x === params.get('type')) ?? 'missing');
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return setBad(true);
    create.mutate({ shopId, type, text: text.trim() }, {
      onSuccess: () => {
        dispatch(showToast(t.report.sent));
        replace('/support/');
      },
      onError: () => dispatch(showToast(t.report.failed)),
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <Label htmlFor="shop">{t.report.shop}</Label>
      <Select id="shop" value={shopId} onChange={(e) => setShopId(e.target.value)}>
        {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select>
      <Label htmlFor="type">{t.report.what}</Label>
      <Select id="type" value={type} onChange={(e) => setType(e.target.value as IssueType)}>
        {TYPES.map((x) => <option key={x} value={x}>{t.issueType[x]}</option>)}
      </Select>
      <Label htmlFor="details">{t.report.details}</Label>
      <textarea
        id="details"
        rows={4}
        maxLength={1000}
        value={text}
        placeholder={t.report.placeholder}
        aria-invalid={bad}
        aria-describedby={bad ? 'details-bad' : undefined}
        onChange={(e) => {
          setBad(false);
          setText(e.target.value);
        }}
        className={`${FIELD} py-3 placeholder:text-soft`}
      />
      {bad && <p id="details-bad" role="alert" className="mt-2 font-medium text-alarm">{t.report.need}</p>}
      <Button type="submit" disabled={create.isPending} className="mt-6">{t.report.send}</Button>
    </form>
  );
}

const Label = (p: ComponentProps<'label'>) => <label {...p} className="mt-4 mb-2 font-semibold first:mt-0" />;

const Select = (p: ComponentProps<'select'>) => (
  <span className="relative block">
    <select {...p} className={`${FIELD} min-h-14 appearance-none pr-12`} />
    <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" />
  </span>
);
