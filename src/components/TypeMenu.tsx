import { useEffect, useRef, useState } from 'react';
import { IconChevronDown } from './icons';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (v: T) => void;
};

/** Redesign Viola · pillola scura con il tipo ("Spesa ▾") che apre un piccolo menu. */
export function TypeMenu<T extends string>({ label, options, value, onChange }: Props<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    // il primo elemento prende il fuoco, così il menu si usa anche da tastiera / VoiceOver
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open]);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <div ref={ref} className="type-menu">
      <button type="button" className="type-menu__pill" aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${current}`} onClick={() => setOpen((v) => !v)}>
        {current}<IconChevronDown size={18} />
      </button>
      {open ? (
        <div className="type-menu__list" role="menu" aria-label={label}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitemradio"
              aria-checked={o.value === value}
              className="type-menu__item"
              onClick={() => { onChange(o.value); setOpen(false); }}
            >
              {o.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
