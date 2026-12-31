import type { ReactNode } from 'react';
import { cx } from './kit';

const LOOK = {
  green: ['paper bg-brand text-white', 'paper bg-[#076f5d] text-white', 'border-white/70'],
  amber: ['paper bg-[#fbe3b5]', 'paper bg-[#f7d798]', 'border-[#b98a2f]'],
  mint: ['bg-mint', 'bg-mint', 'border-[#b3cfc5]'],
} as const;

/** The passbook-style ticket. The two parts meet at a tear line with a notch on each side. */
export function Ticket({ look, top, children }: { look: keyof typeof LOOK; top: ReactNode; children: ReactNode }) {
  const [upper, lower, tear] = LOOK[look];
  return (
    <section>
      <div className={cx('ticket-top rounded-t-3xl px-6 pt-6 pb-5', upper)}>{top}</div>
      <div className={cx('ticket-bottom relative rounded-b-3xl px-6 pt-5 pb-6', lower)}>
        <div aria-hidden className={cx('absolute inset-x-4 top-0 border-t-2 border-dashed', tear)} />
        {children}
      </div>
    </section>
  );
}
