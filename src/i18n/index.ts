import { useMemo } from 'react';
import { DAY } from '@/domain/rules';
import { useApp } from '@/store';
import { en } from './en';
import { hi } from './hi';

const LOCALE = { en: 'en-IN', hi: 'hi-IN' } as const;
const STRINGS = { en, hi };

const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function useI18n() {
  const lang = useApp((s) => s.lang);
  return useMemo(() => {
    const t = STRINGS[lang];
    const locale = LOCALE[lang];
    const number = new Intl.NumberFormat(locale, { numberingSystem: 'latn' });
    const num = (n: number) => number.format(n);
    const rs = (n: number) => `₹${num(n)}`;
    const date = (at: number) => {
      const sameYear = new Date(at).getFullYear() === new Date().getFullYear();
      return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' }).format(at);
    };
    const time = (at: number) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(at);
    const day = (at: number) => {
      const diff = Math.round((dayStart(Date.now()) - dayStart(at)) / DAY);
      if (diff === 0) return t.history.today;
      if (diff === 1) return t.history.yesterday;
      return date(at);
    };
    return { t, lang, num, rs, date, time, day };
  }, [lang]);
}

export type I18n = ReturnType<typeof useI18n>;
