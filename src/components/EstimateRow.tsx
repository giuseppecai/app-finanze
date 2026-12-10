import { Link } from 'react-router-dom';
import type { EstimateRow as Row } from '../domain/estimates';
import { formatEuro } from '../domain/money';
import { symbolFor } from '../domain/symbols';
import { it } from '../i18n/it';
import { useCountUp, useFromLast } from './motion';
import { Tile } from './Symbol';

type Props = {
  row: Row;
  /** dove siamo nel mese (0…1): la tacca sulla barra */
  pace: number;
  to: string;
};

/**
 * R29 · Riga di una busta come stima: "€ 168 di € 60", barra che si RIEMPIE con lo speso
 * (arancione sopra la stima) e una tacca al punto del mese in cui siamo.
 */
export function EstimateRow({ row, pace, to }: Props) {
  const spent = useCountUp(`est:${row.envelope.id}:spent`, row.spent);
  const fill = useFromLast(`est:${row.envelope.id}:bar`, row.fill);
  const label = it.est.rowLabel(row.envelope.name, formatEuro(row.spent), formatEuro(row.estimate), row.over ? formatEuro(row.diff) : null);
  return (
    <li>
      <Link to={to} className={row.over ? 'est is-over' : 'est'} aria-label={label}>
        <Tile symbol={symbolFor(row.envelope)} />
        <span className="est-body">
          <span className="est-top">
            <span className="est-name">{row.envelope.name}</span>
            <span className="est-amt">{formatEuro(spent)} <span className="est-of">{it.est.of(formatEuro(row.estimate))}</span></span>
          </span>
          {/* sopra la stima: "+ € 107,58" accanto alla barra, nella stessa riga (niente riga in più) */}
          <span className="est-bot">
            <span className="est-bar" aria-hidden="true">
              <i style={{ width: `${fill * 100}%` }} />
              <u style={{ left: `${Math.min(100, pace * 100)}%` }} />
            </span>
            {row.over ? <span className="est-over" aria-hidden="true">{formatEuro(row.diff, { sign: 'always' })}</span> : null}
          </span>
        </span>
      </Link>
    </li>
  );
}
