import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';

/** The shops in the picture. One tap pays one bill. */
export const STREET = [
  { id: 'sharma', name: 'Sharma Kirana Store', bill: 500 },
  { id: 'cafe', name: 'Cafe Delight', bill: 120 },
  { id: 'nagar', name: 'Nagar Pharmacy', bill: 340 },
  { id: 'newlook', name: 'New Look Salon', bill: 250 },
  { id: 'gupta', name: 'Gupta Sweets', bill: 420 },
] as const;
export type StreetShop = (typeof STREET)[number];
type Id = StreetShop['id'];

interface Look { wall: string; shade: string; sign: string; signInk: string; awning: string; inside: string; top: number }
const LOOK: Record<Id, Look> = {
  sharma: { wall: '#f4efe2', shade: '#d9d0ba', sign: '#087f6a', signInk: '#fff', awning: '#c32a10', inside: '#5b3a1e', top: 24 },
  cafe: { wall: '#f08a6c', shade: '#d06a4d', sign: '#fff4d8', signInk: '#8e2410', awning: '#055848', inside: '#4a2418', top: 52 },
  nagar: { wall: '#bfe3d6', shade: '#94c6b4', sign: '#ffffff', signInk: '#055848', awning: '#087f6a', inside: '#e9f6f1', top: 12 },
  newlook: { wall: '#4b55b8', shade: '#363f96', sign: '#ffe08a', signInk: '#262c74', awning: '#f3cfe6', inside: '#232a68', top: 44 },
  gupta: { wall: '#f7b7a3', shade: '#de9079', sign: '#a3107a', signInk: '#ffe9a8', awning: '#fff4d8', inside: '#6d1450', top: 20 },
};

const each = (n: number, draw: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => draw(i));

/** What is on show in each shop, drawn inside x 24 to 196 and y 146 to 262. */
const GOODS: Record<Id, ReactNode> = {
  sharma: (
    <>
      {[172, 200].map((y) => <rect key={y} x="28" y={y} width="164" height="4" fill="#a9713c" />)}
      {each(8, (i) => <g key={i}><rect x={33 + i * 20} y="154" width="14" height="18" rx="3" fill={['#ffc933', '#f08a6c', '#bfe3d6'][i % 3]} /><rect x={35 + i * 20} y="150" width="10" height="5" fill="#c32a10" /></g>)}
      {each(6, (i) => <rect key={i} x={34 + i * 26} y="184" width="20" height="16" rx="2" fill={['#fff4d8', '#6fbfa9', '#ffc933'][i % 3]} />)}
      <rect x="24" y="222" width="172" height="40" fill="#8a5a2c" /><rect x="24" y="222" width="172" height="6" fill="#b98046" />
      {[['#c32a10', 46], ['#ffc933', 92], ['#e8dcc0', 138]].map(([c, x]) => (
        <g key={x} transform={`translate(${x} 226)`}><path d="M-3 44Q-7 16 3 12H31Q41 16 37 44Z" fill="#d8bd8a" /><path d="M20 12H31Q41 16 37 44H25Q30 26 20 12Z" fill="#bd9c62" /><ellipse cx="17" cy="12" rx="16" ry="7" fill={c as string} /></g>
      ))}
    </>
  ),
  cafe: (
    <>
      <rect x="34" y="154" width="70" height="42" rx="3" fill="#2b140c" /><path d="M42 166h38M42 175h50M42 184h30" stroke="#fff4d8" strokeWidth="3" strokeLinecap="round" />
      <path d="M150 146v18" stroke="#2b140c" strokeWidth="3" /><path d="M134 178a16 16 0 0 1 32 0z" fill="#ffc933" />
      <rect x="24" y="222" width="172" height="40" fill="#a04a2e" /><rect x="24" y="216" width="172" height="8" fill="#fff4d8" />
      <path d="M118 214q-10-26 14-28h16q24 2 14 28z" fill="#cfd6d4" /><path d="M146 186q22 2 16 28h-10q6-18-6-28z" fill="#9aa5a2" /><path d="M118 200l-14-10 3-4 14 6z" fill="#9aa5a2" /><path d="M126 186q14-16 28 0" fill="none" stroke="#2b140c" strokeWidth="4" />
      <path d="M104 180q-7-7 0-14" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
      {each(3, (i) => <g key={i}><path d={`M${40 + i * 20} 198h12l-2 18h-8z`} fill="#fff" /><path d={`M${41 + i * 20} 203h10l-1.5 13h-7z`} fill="#b5662e" /></g>)}
    </>
  ),
  nagar: (
    <>
      {[170, 192, 214].map((y, r) => (
        <g key={y}><rect x="28" y={y} width="164" height="3" fill="#6fae9b" />{each(9, (i) => <rect key={i} x={32 + i * 18} y={y - 14 + ((i + r) % 3) * 2} width="13" height={14 - ((i + r) % 3) * 2} fill={['#fff', '#f08a6c', '#4b55b8', '#6fbfa9'][(i * 2 + r) % 4]} stroke="#6fae9b" />)}</g>
      ))}
      <rect x="24" y="222" width="172" height="40" fill="#fff" /><rect x="24" y="222" width="172" height="6" fill="#087f6a" />
      <path d="M103 232h14v8h8v12h-8v8h-14v-8h-8v-12h8z" fill="#087f6a" />
    </>
  ),
  newlook: (
    <>
      <rect x="38" y="150" width="56" height="66" rx="28" fill="#ffe08a" /><rect x="43" y="155" width="46" height="56" rx="23" fill="#cfe3ee" /><path d="M52 196l26-32M64 200l18-22" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="28" y="222" width="76" height="6" fill="#f3cfe6" />{each(3, (i) => <rect key={i} x={36 + i * 14} y={208 - i * 3} width="9" height={14 + i * 3} rx="2" fill={['#f08a6c', '#6fbfa9', '#ffc933'][i]} />)}
      <path d="M116 176q0-10 10-10h16q8 0 8 10l4 44h-34z" fill="#c32a10" /><path d="M142 166q8 0 8 10l4 44h-10z" fill="#96200c" /><rect x="112" y="216" width="58" height="13" rx="6" fill="#c32a10" /><path d="M138 229v22M122 255h34" stroke="#cfd6d4" strokeWidth="7" strokeLinecap="round" />
      <rect x="178" y="160" width="16" height="66" rx="8" fill="#fff" /><path d="M178 178l16-10v11l-16 10zM178 200l16-10v11l-16 10z" fill="#c32a10" /><path d="M178 189l16-10v5l-16 10z" fill="#4b55b8" />
    </>
  ),
  gupta: (
    <>
      <path d="M28 184h164" stroke="#a3107a" strokeWidth="4" />
      {each(4, (i) => <g key={i}><rect x={34 + i * 40} y="160" width="30" height="22" fill={['#ffe08a', '#f08a6c'][i % 2]} /><path d={`M${49 + i * 40} 160v22M${34 + i * 40} 171h30`} stroke="#a3107a" strokeWidth="2.5" /></g>)}
      <rect x="24" y="200" width="172" height="62" fill="#fff4d8" /><rect x="30" y="206" width="160" height="38" fill="#fbdcec" />
      {[0, 1].map((p) => [4, 3, 2, 1].map((n, r) => each(n, (i) => <circle key={`${p}${r}${i}`} cx={48 + p * 84 + r * 6 + i * 12} cy={237 - r * 9} r="6.5" fill={p ? '#f2ece0' : '#f39a1e'} stroke={p ? '#cdbf9f' : '#c9720a'} />)))}
      {each(3, (i) => <path key={i} d={`M${96 + i * 9} 243l5-12h5l-5 12z`} fill={['#6fbfa9', '#f7b7a3', '#6fbfa9'][i]} />)}
      <path d="M36 210l14 0-12 28z" fill="#fff" opacity=".6" /><rect x="24" y="244" width="172" height="18" fill="#a3107a" />
    </>
  ),
};

function Building({ id, sign }: { id: Id; sign: string }) {
  const l = LOOK[id];
  return (
    <svg viewBox="0 0 220 280" aria-hidden className="block w-full">
      <rect y={l.top} width="220" height={272 - l.top} fill={l.wall} />
      <path d={`M204 ${l.top}h16v${272 - l.top}h-16z`} fill={l.shade} />
      <rect x="-2" y={l.top - 7} width="224" height="9" fill={l.shade} />
      {l.top < 40 && [36, 134].map((x) => (
        <g key={x} transform={`translate(${x} ${l.top + 12})`}><rect width="44" height={62 - l.top} fill={l.shade} /><rect x="4" y="4" width="36" height={58 - l.top} fill="#05463a" /><path d={`M22 4v${58 - l.top}`} stroke={l.shade} strokeWidth="3" /></g>
      ))}
      <rect x="12" y="78" width="196" height="42" rx="3" fill="#0000002e" transform="translate(3 4)" />
      <rect x="12" y="78" width="196" height="42" rx="3" fill={l.sign} />
      <rect x="16" y="82" width="188" height="34" rx="2" fill="none" stroke={l.signInk} strokeWidth="1.5" opacity=".6" />
      <text x="110" y="109" textAnchor="middle" fontSize="29" fill={l.signInk} className="font-sign">{sign}</text>
      <rect x="20" y="126" width="180" height="140" fill={l.inside} />
      {GOODS[id]}
      <path d="M20 126h180v32H20z" fill="#00000038" />
      {each(8, (i) => {
        const x = 8 + i * 25.5;
        return <path key={i} d={`M${x + 4} 124h${i === 7 ? 18 : 25.5}L${x + 25.5} 146a12.75 11 0 0 1-25.5 0z`} fill={i % 2 ? '#fffaf0' : l.awning} />;
      })}
      <path d="M8 122h204v5H8z" fill="#00000030" />
      <rect y="262" width="220" height="10" fill="#cbb98f" /><rect y="271" width="220" height="9" fill="#055848" />
    </svg>
  );
}

export function Street({ current, onBuy }: { current: Id; onBuy: (shop: StreetShop) => void }) {
  const { t, rs } = useI18n();
  const s = t.site;
  return (
    <div className="relative bg-[linear-gradient(#0000_calc(100%-12px),#055848_0)]">
      <ul aria-label={s.hero.street} className="mx-auto flex max-w-[1400px] snap-x overflow-x-auto pt-7 [scrollbar-width:none]">
        {STREET.map((shop) => (
          <li key={shop.id} className="min-w-[43vw] flex-1 snap-start sm:min-w-[180px] lg:min-w-0">
            <button
              type="button"
              aria-pressed={current === shop.id}
              aria-label={s.hero.buy(shop.name, rs(shop.bill))}
              onClick={() => onBuy(shop)}
              className="group relative block w-full -outline-offset-4 focus-visible:outline-white"
            >
              <Building id={shop.id} sign={s.signs[shop.id]} />
              <span
                aria-hidden
                className={`absolute inset-x-0 -top-6 mx-auto w-fit rounded-full px-3.5 py-1 text-sm font-bold transition-transform group-hover:-translate-y-0.5 ${current === shop.id ? 'bg-ink text-white' : 'bg-white text-ink'}`}
              >
                {rs(shop.bill)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
