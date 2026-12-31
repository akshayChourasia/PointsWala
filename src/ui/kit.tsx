import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Medal } from 'lucide-react';
import type { Shop, Tier } from '@/domain/types';
import { useI18n } from '@/i18n';
import { useGoBack } from './nav';

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const BUTTON = 'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-center text-base font-semibold';
const LOOK = {
  main: 'bg-brand text-white active:bg-brand-deep disabled:bg-[#6b726f]',
  plain: 'border-[1.5px] border-edge text-ink active:bg-black/5',
};
type Look = keyof typeof LOOK;

export const Button = ({ look = 'main', className, ...p }: ComponentProps<'button'> & { look?: Look }) => (
  <button type="button" {...p} className={cx(BUTTON, LOOK[look], className)} />
);
export const ButtonLink = ({ look = 'main', className, ...p }: ComponentProps<typeof Link> & { look?: Look }) => (
  <Link {...p} className={cx(BUTTON, LOOK[look], className)} />
);

export const Card = ({ className, ...p }: ComponentProps<'div'>) => (
  <div {...p} className={cx('rounded-3xl bg-white', className)} />
);

export function Header({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  const { t } = useI18n();
  const goBack = useGoBack();
  return (
    <header className="flex items-center gap-4 py-4">
      {back && (
        <button
          type="button"
          onClick={() => goBack(back)}
          aria-label={t.back}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-white"
        >
          <ChevronLeft aria-hidden />
        </button>
      )}
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-balance">{title}</h1>
        {sub && <p className="text-sm text-soft">{sub}</p>}
      </div>
    </header>
  );
}

export function SectionTitle({ children, href }: { children: ReactNode; href?: string }) {
  const { t } = useI18n();
  return (
    <div className="mt-7 mb-2 flex min-h-11 items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{children}</h2>
      {href && (
        <Link href={href} className="flex min-h-11 items-center font-semibold text-brand">
          {t.seeAll}
        </Link>
      )}
    </div>
  );
}

const TINT: Record<Shop['tint'], string> = {
  indigo: 'bg-[#cfd0ea] text-[#1b1f8a]',
  pink: 'bg-[#f3cfe6] text-[#a3107a]',
  green: 'bg-[#cdf3d2] text-[#0d6b22]',
  coral: 'bg-[#fbd5cd] text-[#b02a12]',
  amber: 'bg-[#fbe3b5] text-[#7a4b00]',
  teal: 'bg-[#c6ebec] text-[#0b5e63]',
};

export const ShopMark = ({ shop }: { shop: Shop }) => (
  <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full font-bold', TINT[shop.tint])}>
    {shop.initials}
  </span>
);

const TIER: Record<Tier, string> = {
  bronze: 'from-[#f7e2d2] to-[#efcfb4] text-[#7a3f14]',
  silver: 'from-[#d3dbe3] to-[#c3c9ca] text-[#39444e]',
  gold: 'from-[#fdeeb0] to-[#f3d56b] text-[#694a00]',
};

export function TierBadge({ tier }: { tier: Tier }) {
  const { t } = useI18n();
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full bg-linear-to-r px-3.5 py-2 font-semibold', TIER[tier])}>
      <Medal aria-hidden size={18} />
      {t.shop.member(t.tier[tier])}
    </span>
  );
}

/** A tappable line in a white card. */
export function Row({ href, mark, title, sub, end }: {
  href: string; mark: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode;
}) {
  return (
    <li className="border-line not-last:border-b">
      <Link href={href} className="flex min-h-18 items-center gap-3 py-3.5">
        {mark}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          {sub && <span className="block text-sm text-soft">{sub}</span>}
        </span>
        {end && <span className="shrink-0 text-right font-semibold">{end}</span>}
        <ChevronRight aria-hidden size={20} className="-mr-1 shrink-0 text-edge" />
      </Link>
    </li>
  );
}

export const List = ({ children }: { children: ReactNode }) => (
  <Card className="px-4"><ul>{children}</ul></Card>
);

export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl>
    {rows.map(([name, value]) => (
      <div key={name} className="flex justify-between gap-6 border-line py-3 not-last:border-b">
        <dt className="text-soft">{name}</dt>
        <dd className="text-right font-semibold">{value}</dd>
      </div>
    ))}
  </dl>
);

export const Empty = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <Card className="mt-2 px-6 py-10 text-center">
    <h2 className="text-lg font-semibold">{title}</h2>
    {sub && <p className="mt-1 text-soft">{sub}</p>}
    {children}
  </Card>
);

/** Stands in while data loads, and offers another try when it fails. */
export function Pending({ queries }: { queries: { isError: boolean; refetch: () => unknown }[] }) {
  const { t } = useI18n();
  const failed = queries.filter((q) => q.isError);
  if (failed.length === 0) return <p role="status" className="py-16 text-center text-soft">{t.loading}…</p>;
  return (
    <Empty title={t.loadFailed}>
      <Button className="mt-5" onClick={() => failed.forEach((q) => q.refetch())}>{t.retry}</Button>
    </Empty>
  );
}

export function NotFound({ back }: { back: string }) {
  const { t } = useI18n();
  return (
    <>
      <Header title="" back={back} />
      <Empty title={t.notFound} />
    </>
  );
}
