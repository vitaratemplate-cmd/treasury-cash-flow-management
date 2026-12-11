import { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import clsx from 'clsx';
import { useT } from '../lib/i18n';

// Small dropdown with the native language names. Hidden when only one language is left.
export default function LanguageSwitcher({ className = '', align = 'end', dark = false }: { className?: string; align?: 'start' | 'end'; dark?: boolean }) {
  const { t, lang, languages, setLanguage } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (languages.length < 2) return null;
  const active = languages.find((l) => l.code === lang);
  return (
    <div className={clsx('relative', className)} ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('common.language')}
        className={clsx('flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-semibold', dark ? 'border-white/20 text-white/80 hover:bg-white/10' : 'border-line bg-white text-ink-soft hover:bg-primary-50')}
      >
        <Globe className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">{active?.name}</span>
        <span className="sm:hidden">{lang.split('-')[0].toUpperCase()}</span>
      </button>
      {open && (
        <ul role="listbox" className={clsx('card absolute z-50 mt-2 min-w-48 overflow-hidden py-1', align === 'end' ? 'end-0' : 'start-0')}>
          {languages.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === lang}>
              <button onClick={() => { setLanguage(l.code); setOpen(false); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start text-sm text-ink hover:bg-primary-50">
                <span className={l.code === lang ? 'font-bold text-primary' : ''}>{l.name}</span>
                {l.code === lang && <Check className="h-4 w-4 text-primary" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
