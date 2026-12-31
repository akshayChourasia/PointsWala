'use client';
import { ArrowRight, ChevronDown, CloudOff, IndianRupee, KeyRound, MessageCircle, Percent, Phone } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { billForFull, RULES, toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { setSide, useAppDispatch } from '@/store';
import { cx } from '@/ui/kit';
import { LangSwitch } from '@/ui/LangSwitch';
import { Ticket } from '@/ui/Ticket';
import { Street, STREET, type StreetShop } from './Street';

const WRAP = 'mx-auto w-full max-w-[1200px] pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))]';
const TITLE = 'font-sign text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.12] text-balance';
const BUTTON = 'inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl px-6 py-3 text-center text-base font-semibold';
const FACT_ICONS = [CloudOff, Percent, KeyRound, IndianRupee];
const pointsFor = (rupees: number) => Math.floor(rupees / RULES.rupeesPerPoint);
/** Where new shopkeepers reach us. Shown publicly at the owner's request. */
const CONTACT = '9074748161';
const FIRST_OFF = toRupees(RULES.minRedeem);

/** Opens the app on the customer's or the shopkeeper's side. */
function AppLink({ side, className, children }: { side: 'customer' | 'shop'; className?: string; children: ReactNode }) {
  const dispatch = useAppDispatch();
  return <Link href={side === 'shop' ? '/counter/' : '/'} onClick={() => dispatch(setSide(side))} className={className}>{children}</Link>;
}

export function Home() {
  const { lang } = useI18n();
  useEffect(() => void (document.documentElement.lang = lang), [lang]);
  return (
    <div className="min-h-dvh overflow-x-clip bg-white">
      <Hero />
      <main>
        <How />
        <ForShops />
        <Questions />
        <End />
      </main>
      <Foot />
    </div>
  );
}

const Logo = () => (
  <span className="flex items-center gap-2.5 text-lg font-bold">
    <span aria-hidden className="grid size-11 place-items-center rounded-2xl bg-brand text-base text-white">PW</span>
    PointsWala
  </span>
);

function Sections({ className }: { className: string }) {
  const { nav } = useI18n().t.site;
  return (
    <nav aria-label={nav.label} className={className}>
      {(['how', 'shops', 'questions'] as const).map((id) => (
        <a key={id} href={`#${id}`} className="flex min-h-11 items-center font-semibold underline-offset-4 hover:underline">{nav[id]}</a>
      ))}
    </nav>
  );
}

function Hero() {
  const { t, num, rs } = useI18n();
  const s = t.site;
  const [shop, setShop] = useState<StreetShop>(STREET[0]);
  const [points, setPoints] = useState<Partial<Record<StreetShop['id'], number>>>({ sharma: pointsFor(STREET[0].bill) });
  const have = points[shop.id] ?? 0;
  const left = RULES.minRedeem - have;

  const buy = (next: StreetShop) => {
    setShop(next);
    setPoints((p) => ({ ...p, [next.id]: (p[next.id] ?? 0) + pointsFor(next.bill) }));
  };
  return (
    <div className="bg-marigold pt-[env(safe-area-inset-top)]">
      <header className={cx(WRAP, 'flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-4 lg:gap-x-8')}>
        <Logo />
        <Sections className="ml-auto hidden gap-7 lg:flex" />
        <LangSwitch />
      </header>

      <section className={cx(WRAP, 'grid items-center gap-x-16 gap-y-8 pt-6 pb-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:pt-10')}>
        <div>
          <h1 className="font-sign text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.08] text-balance">{s.hero.title}</h1>
          <p className="mt-4 max-w-[34rem] text-lg">{s.hero.sub}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <AppLink side="customer" className={cx(BUTTON, 'bg-ink text-white hover:bg-black')}>{s.open}<ArrowRight aria-hidden size={20} /></AppLink>
            <AppLink side="shop" className={cx(BUTTON, 'border-2 border-ink hover:bg-ink/10')}>{s.openShop}</AppLink>
          </div>
        </div>
        <div aria-live="polite" className="w-full max-w-md md:justify-self-end">
          <div key={`${shop.id}${have}`} className="motion-safe:animate-rise">
            <Ticket
              look="green"
              top={
                <>
                  <p className="font-semibold">{shop.name}</p>
                  <p className="mt-1 text-[3.25rem] leading-none font-bold">{num(have)} <span className="text-2xl font-semibold">{t.pts}</span></p>
                  <p className="mt-2">{s.hero.earned(rs(shop.bill), num(pointsFor(shop.bill)))}</p>
                </>
              }
            >
              <div aria-hidden className="h-3 overflow-hidden rounded-full bg-black/25">
                <div className="h-full rounded-full bg-marigold" style={{ width: `${Math.min(100, (have / RULES.minRedeem) * 100)}%` }} />
              </div>
              <p className="mt-3 font-semibold">{left > 0 ? s.hero.toGo(num(left), rs(FIRST_OFF)) : s.hero.ready(rs(toRupees(have)))}</p>
            </Ticket>
          </div>
        </div>
      </section>

      <p className={cx(WRAP, 'pb-3 text-center font-semibold')}>{s.hero.tap} <span className="font-normal">{s.hero.example}</span></p>
      <Street current={shop.id} onBuy={buy} />
    </div>
  );
}

function How() {
  const { t } = useI18n();
  const s = t.site.how;
  return (
    <section id="how" className="scroll-mt-4 py-16 lg:py-24">
      <div className={WRAP}>
        <h2 className={TITLE}>{s.title}</h2>
        <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-2">
          <ol className="grid content-between gap-7">
            {s.steps.map(([title, text], i) => (
              <li key={title} className="flex gap-5">
                <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-marigold text-2xl font-bold">{i + 1}</span>
                <div>
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mt-1 text-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Sum />
        </div>
      </div>
    </section>
  );
}

function Sum() {
  const { t, num, rs } = useI18n();
  const s = t.site.sum;
  const [spend, setSpend] = useState(2000);
  const points = pointsFor(spend);
  const enough = points >= RULES.minRedeem;
  return (
    <Ticket
      look="amber"
      top={
        <>
          <h3 className="text-xl font-bold">{s.title}</h3>
          <label htmlFor="spend" className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4">
            <span>{s.spend}</span>
            <output htmlFor="spend" className="text-2xl font-bold">{rs(spend)}</output>
          </label>
          <input
            id="spend"
            type="range"
            min={500}
            max={10000}
            step={500}
            value={spend}
            aria-valuetext={rs(spend)}
            onChange={(e) => setSpend(Number(e.target.value))}
            className="mt-1 h-11 w-full cursor-pointer accent-brand"
          />
        </>
      }
    >
      <p className="font-semibold">{s.points(num(points))}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="text-[3.25rem] leading-none font-bold">{rs(enough ? toRupees(points) : 0)}</span>
        <span className="font-semibold">{s.off}</span>
      </p>
      <p className="mt-4 lg:min-h-[4.5em]">
        {enough ? s.full(rs(billForFull(points))) : s.short(rs(RULES.minRedeem * RULES.rupeesPerPoint - spend), rs(FIRST_OFF))}
      </p>
    </Ticket>
  );
}

function ForShops() {
  const { t } = useI18n();
  const s = t.site.shop;
  return (
    <section id="shops" className="scroll-mt-0 bg-brand-deep py-16 text-white lg:py-24">
      <div className={cx(WRAP, 'grid items-center gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_340px]')}>
        <div>
          <h2 className={TITLE}>{s.title}</h2>
          <p className="mt-4 max-w-[36rem] text-lg">{s.sub}</p>
          <ul className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {s.facts.map(([title, text], i) => {
              const Icon = FACT_ICONS[i]!;
              return (
                <li key={title}>
                  <Icon aria-hidden size={30} className="text-marigold" />
                  <h3 className="mt-2 text-lg font-bold">{title}</h3>
                  <p className="mt-1 text-white/85">{text}</p>
                </li>
              );
            })}
          </ul>
          <AppLink side="shop" className={cx(BUTTON, 'mt-10 bg-marigold text-ink hover:bg-sun')}>{t.site.openShop}<ArrowRight aria-hidden size={20} /></AppLink>
        </div>
        <BillPhone />
      </div>
      <Join />
    </section>
  );
}

function Join() {
  const s = useI18n().t.site.join;
  return (
    <div className={cx(WRAP, 'mt-16')}>
      <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-3xl bg-marigold p-6 text-ink sm:p-9">
        <div>
          <h3 className="font-sign text-[clamp(1.75rem,3vw,2.25rem)] leading-tight text-balance">{s.title}</h3>
          <p className="mt-2">{s.sub(s.person)}</p>
          <p className="mt-1 text-2xl font-bold tracking-wide">{CONTACT.slice(0, 5)} {CONTACT.slice(5)}</p>
        </div>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <a href={`https://wa.me/91${CONTACT}?text=${encodeURIComponent(s.message)}`} target="_blank" rel="noopener" className={cx(BUTTON, 'flex-1 bg-ink text-white hover:bg-black')}><MessageCircle aria-hidden size={20} />{s.whatsapp}</a>
          <a href={`tel:+91${CONTACT}`} className={cx(BUTTON, 'flex-1 border-2 border-ink hover:bg-ink/10')}><Phone aria-hidden size={20} />{s.call}</a>
        </div>
      </div>
    </div>
  );
}

/** A small copy of the shopkeeper's bill screen. Its keys work. */
function BillPhone() {
  const { t, num, rs } = useI18n();
  const s = t.site.shop;
  const [amount, setAmount] = useState('500');
  const press = (key: string) => setAmount((a) => (key === '⌫' ? a.slice(0, -1) : `${a}${key}`.replace(/^0+/, '').slice(0, 5)));
  return (
    <div className="mx-auto w-full max-w-[340px] rounded-[2.75rem] bg-ink p-3 shadow-[0_24px_0_-8px_#00000040]">
      <div className="rounded-[2.1rem] bg-page p-4 pt-3 text-ink">
        <span aria-hidden className="mx-auto mb-3 block h-1.5 w-20 rounded-full bg-ink" />
        <p className="text-lg font-bold">{s.screen}</p>
        <p className="mt-3 text-sm text-soft">{s.phone}</p>
        <p className="font-semibold tracking-wide">98••• ••210</p>
        <p className="mt-3 text-sm text-soft">{s.amount}</p>
        <p aria-live="polite" className="text-[2.75rem] leading-tight font-bold">{rs(Number(amount))}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map((key) => (
            <button key={key} type="button" aria-label={key === '⌫' ? s.erase : undefined} onClick={() => press(key)} className="min-h-12 rounded-xl bg-white text-xl font-semibold active:bg-mint-deep">{key}</button>
          ))}
        </div>
        <p className="mt-3 rounded-2xl bg-brand px-4 py-3.5 text-center font-semibold text-white">{s.give(num(pointsFor(Number(amount))))}</p>
      </div>
    </div>
  );
}

function Questions() {
  const { t } = useI18n();
  const s = t.site.questions;
  return (
    <section id="questions" className="scroll-mt-0 py-16 lg:py-24">
      <div className={cx(WRAP, 'grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]')}>
        <h2 className={TITLE}>{s.title}</h2>
        <div>
          {s.list.map(([question, answer], i) => (
            <details key={question} open={i === 0} className="group border-b-2 border-dashed border-edge/50">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown aria-hidden className="shrink-0 text-brand group-open:rotate-180" />
              </summary>
              <p className="max-w-[40rem] pb-5 text-soft">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function End() {
  const { t } = useI18n();
  const s = t.site.end;
  return (
    <section className="bg-marigold py-16 lg:py-24">
      <div className={WRAP}>
        <h2 className={cx(TITLE, 'text-center')}>{s.title}</h2>
        <div className="mt-9 grid gap-5 md:grid-cols-2">
          {([['customer', s.customer, s.customerSub, t.site.open], ['shop', s.shop, s.shopSub, t.site.openShop]] as const).map(([side, title, sub, go]) => (
            <Ticket key={side} look={side === 'customer' ? 'green' : 'mint'} top={<><h3 className="text-2xl font-bold">{title}</h3><p className="mt-1">{sub}</p></>}>
              <AppLink side={side} className={cx(BUTTON, 'w-full', side === 'customer' ? 'bg-white text-brand-deep hover:bg-mint' : 'bg-brand text-white hover:bg-brand-deep')}>{go}<ArrowRight aria-hidden size={20} /></AppLink>
            </Ticket>
          ))}
        </div>
      </div>
    </section>
  );
}

function Foot() {
  const { t } = useI18n();
  return (
    <footer className="bg-ink pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-white">
      <div className={cx(WRAP, 'flex flex-wrap items-center justify-between gap-x-10 gap-y-5')}>
        <div>
          <Logo />
          <p className="mt-3 text-white/80">{t.site.foot}</p>
        </div>
        <Sections className="flex flex-wrap gap-x-7" />
      </div>
    </footer>
  );
}
