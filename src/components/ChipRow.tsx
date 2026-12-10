import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { colorVars, type EnvelopeColor } from '../domain/envelopeColor';

export type ChipItem = {
  id: string;
  /** iniziale nel cerchio (il colore non porta mai l'informazione da solo) */
  initial: string;
  title: string;
  sub: string;
  /** anello: quanto è già speso (0…1); null = anello vuoto */
  fill: number | null;
  /** sopra la stima: anello e sottotitolo arancioni */
  over?: boolean;
  /** colore della busta; assente = viola dell'app (Pocket, persone) */
  color?: EnvelopeColor;
};

type Props = {
  label: string;
  items: readonly ChipItem[];
  value: string | null;
  onChange: (id: string) => void;
  /** in fondo alla fila (es. "+ Persona") */
  extra?: ReactNode;
};

/**
 * Redesign Viola · fila di scelte che scorre orizzontalmente fino ai bordi (EnvelopeChip): anello con
 * quanto è speso, iniziale, nome e "restano € X". La scelta si riempie del colore della busta.
 */
export function ChipRow({ label, items, value, onChange, extra }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // la scelta iniziale (es. una busta in fondo alla fila) deve vedersi senza scorrere a mano
  useEffect(() => {
    const row = ref.current;
    const el = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !el) return;
    const left = el.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (left + el.offsetWidth > row.clientWidth) row.scrollLeft += left - 20;
  }, []);
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className="chip-row">
      {items.map((x) => {
        const pct = x.fill === null ? 0 : Math.round(Math.min(1, Math.max(0, x.fill)) * 100);
        return (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={x.id === value}
            className={x.over ? 'choice-chip is-over' : 'choice-chip'}
            style={{ ...colorVars(x.color), '--fill': `${pct}%` } as CSSProperties}
            onClick={() => onChange(x.id)}
          >
            <span className="choice-chip__ring" aria-hidden="true"><span>{x.initial}</span></span>
            <span className="choice-chip__text">
              <span className="choice-chip__title">{x.title}</span>
              <span className="choice-chip__sub">{x.sub}</span>
            </span>
          </button>
        );
      })}
      {extra}
    </div>
  );
}

/** Iniziale di un nome, per il cerchio. */
export function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toLocaleUpperCase('it-IT');
}
