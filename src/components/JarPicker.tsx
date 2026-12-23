import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { colorVars, type EnvelopeColor } from '../domain/envelopeColor';

export type JarItem = {
  id: string;
  title: string;
  /** quanto c'è dentro, corto: "€ 57" */
  sub: string;
  /** livello, da 0 a 1 */
  fill: number;
  /** sotto zero: vaso arancione */
  over?: boolean;
  /** colore della busta; assente = viola dell'app (Pocket, persone) */
  color?: EnvelopeColor;
};

type Props = {
  label: string;
  items: readonly JarItem[];
  value: string | null;
  onChange: (id: string) => void;
  /** quanti ne stanno in larghezza; oltre, la fila scorre */
  max?: number;
  /** in fondo alla fila (es. "+ Persona") */
  extra?: ReactNode;
};

/** Scelta con i vasi (Nuovo): il livello di quello scelto cambia mentre scrivi l'importo. */
export function JarPicker({ label, items, value, onChange, max = 6, extra }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const count = items.length + (extra ? 1 : 0);
  const scrolls = count > max;
  // la scelta iniziale (es. una busta in fondo alla fila) deve vedersi senza scorrere a mano
  useEffect(() => {
    const row = ref.current;
    const el = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !el) return;
    const left = el.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (left + el.offsetWidth > row.clientWidth) row.scrollLeft += left - 20;
  }, []);
  return (
    <div
      ref={ref} role="radiogroup" aria-label={label} className={scrolls ? 'jar-row jar-row--scroll' : 'jar-row'}
      style={{ '--cols': scrolls ? max - 0.5 : Math.max(count, 1) } as CSSProperties}
    >
      {items.map((x) => (
        <button
          key={x.id} type="button" role="radio" aria-checked={x.id === value} aria-label={`${x.title}, ${x.sub}`}
          className={x.over ? 'jar is-over' : 'jar'} style={colorVars(x.color) as CSSProperties} onClick={() => onChange(x.id)}
        >
          <span className="jar__glass">
            <span className="jar__level" style={{ height: `${Math.round(Math.min(1, Math.max(0, x.fill)) * 1000) / 10}%` }} />
            <span className="jar__left">{x.sub}</span>
          </span>
          <span className="jar__name">{x.title}</span>
        </button>
      ))}
      {extra}
    </div>
  );
}
