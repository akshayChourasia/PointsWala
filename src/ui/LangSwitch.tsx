import { setLang, useApp, useAppDispatch, type Lang } from '@/store';
import { cx } from './kit';

const LANGS: [Lang, string][] = [['en', 'English'], ['hi', 'हिंदी']];

export function LangSwitch() {
  const lang = useApp((s) => s.lang);
  const dispatch = useAppDispatch();
  return (
    <div className="flex rounded-2xl bg-white p-1">
      {LANGS.map(([id, name]) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={lang === id}
          onClick={() => dispatch(setLang(id))}
          className={cx('min-h-11 flex-1 rounded-xl px-5 font-semibold', lang === id ? 'bg-brand text-white' : 'text-ink')}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
