import type { ReactNode } from 'react';
import { formatEuro } from '../domain/money';
import type { Cents } from '../domain/types';
import { useCountUp } from './motion';
import { Water } from './Water';

type Props = {
  title: string;
  /** pillola in alto a destra */
  pill?: string | null;
  /** pillola arancione: qualcosa non torna */
  warn?: boolean;
  /** importo grande, che conta fino al valore nuovo (`id` = chi è, per ripartire dal suo ultimo valore) */
  id: string;
  amount: Cents;
  sub?: ReactNode;
  /** quanto è piena l'acqua, da 0 a 1 */
  level: number;
  children?: ReactNode;
};

/** Card con l'acqua di Spese fisse, Obiettivi e Pocket: nome, importo grande, una riga sotto. */
export function HeroWater({ title, pill, warn = false, id, amount, sub, level, children }: Props) {
  const text = formatEuro(amount);
  return (
    <Water level={level} className="hero-water" label={title}>
      <div className="hero-water__head">
        <h2>{title}</h2>
        {pill ? <span className={warn ? 'pill-mark is-warn' : 'pill-mark'}>{pill}</span> : null}
      </div>
      <div>
        <p className={text.length > 10 ? 'hero-water__amount is-xlong' : text.length > 8 ? 'hero-water__amount is-long' : 'hero-water__amount'}>
          <span className="visually-hidden">{text}</span>
          <span aria-hidden="true">{formatEuro(useCountUp(id, amount))}</span>
        </p>
        {sub ? <div className="hero-water__sub">{sub}</div> : null}
      </div>
      {children}
    </Water>
  );
}

/** I riquadri scuri in fondo alla card. */
export function HeroFigures({ items }: { items: { name: string; value: string }[] }) {
  // Quattro in riga non ci stanno a 375 px con i centesimi: due per riga.
  return (
    <dl className={items.length > 3 ? 'hero-figures is-square' : 'hero-figures'}>
      {items.map((i) => <div key={i.name}><dt>{i.name}</dt><dd>{i.value}</dd></div>)}
    </dl>
  );
}
