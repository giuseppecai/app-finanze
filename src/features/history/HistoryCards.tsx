// I pezzi dello Storico "Viva": i mesi in colonna, la card "Speso a novembre" con la curva da
// trascinare, i numeri chiave, "Dove sono andati".
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { ScrubChart } from '../../components/ScrubChart';
import { addDays, formatShortDate } from '../../domain/dates';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { formatEuro } from '../../domain/money';
import type { MonthMood } from '../../domain/monthView';
import { bulletScale, estimatePace, whereItWent, type HistoryPeriod } from '../../domain/stats';
import type { Cents, Envelope, ISODate } from '../../domain/types';
import { it } from '../../i18n/it';
import { monthName, monthShort } from './monthNames';

/** Gli ultimi mesi in colonna: più è pieno, più hai speso; tocca per cambiare mese. */
export function MonthColumns({ history, selected, onSelect }: { history: HistoryPeriod[]; selected: string; onSelect: (id: string) => void }) {
  const max = Math.max(1, ...history.map((h) => Math.max(h.spent, h.capsTotal))) * 1.04;
  return (
    <div className="months" role="radiogroup" aria-label={it.history.chooseMonth}>
      {history.map((m) => (
        <button
          key={m.periodId} type="button" role="radio" aria-checked={m.periodId === selected} className={m.overBudget ? 'is-above' : ''}
          aria-label={it.history.barLabel(monthName(m.periodId), formatEuro(m.spent), m.inProgress, m.overBudget)} onClick={() => onSelect(m.periodId)}
        >
          <i style={{ height: `${Math.max(0, m.spent / max) * 100}%` }} />
          <span>{monthShort(m.periodId)}</span>
        </button>
      ))}
    </div>
  );
}

type SpentProps = {
  sel: HistoryPeriod;
  mood: MonthMood;
  /** speso giorno per giorno, cumulato; null se il mese non ha i movimenti */
  curve: Cents[] | null;
  days: number;
  start: ISODate;
  /** "14%" */
  savedRate: string | null;
};

const W = 318;
const H = 140;
const BOTTOM = 134;

/** "Speso a novembre": totale, stima e curva contro il ritmo, da trascinare. */
export function SpentCard({ sel, mood, curve, days, start, savedRate }: SpentProps) {
  const last = (curve?.length ?? 0) - 1;
  const [picked, setPicked] = useState<number | null>(null);
  const at = Math.min(picked ?? last, last);
  const pill = mood === 'closed' ? (sel.overBudget ? 'over' : 'inside') : mood;
  const good = pill === 'under' || pill === 'inside';

  let chart = null;
  if (curve && last >= 0) {
    const max = Math.max(1, sel.capsTotal, ...curve);
    const x = (i: number) => 4 + ((i + 1) / days) * (W - 8);
    const y = (v: number) => BOTTOM - (Math.max(0, v) / max) * 124;
    const line = `M4 ${BOTTOM} ${curve.map((v, i) => `L${x(i)} ${y(v)}`).join(' ')}`;
    const { gap } = estimatePace(curve[at]!, sel.capsTotal, at + 1, days);
    const name = sel.inProgress && at === last ? it.history.paceToday : formatShortDate(addDays(start, at));
    chart = (
      <>
        <ScrubChart width={W} height={H} days={days} last={last} at={at} px={x(at)} tip={it.history.paceTip(name, formatEuro(curve[at]!))} label={it.history.paceSlider} onPick={setPicked}>
          <path d={`${line} V${BOTTOM} H4 Z`} fill="#fff" fillOpacity=".14" />
          <path d={`M4 ${BOTTOM} L${W - 4} ${y(sel.capsTotal)}`} className="spent__pace" />
          <path d={line} className="spent__line" />
          <circle cx={x(at)} cy={y(curve[at]!)} r="8" fill="#fff" />
          <circle cx={x(at)} cy={y(curve[at]!)} r="4" fill="#6A1F8E" />
        </ScrubChart>
        <p className="spent__hint">{gap > 0 ? it.history.paceOver(formatEuro(gap)) : it.history.paceUnder(formatEuro(-gap))}</p>
      </>
    );
  }

  const amount = formatEuro(sel.spent);
  return (
    <section className="card--prugna spent" aria-labelledby="spent-title">
      <div className="spent__head">
        <h2 id="spent-title">{it.history.spentIn(monthName(sel.periodId))}</h2>
        <span className={good ? 'spent__pill' : 'spent__pill is-above'}>{it.history.pill[pill]}</span>
      </div>
      <div>
        <p className={amount.length > 9 ? 'spent__amount spent__amount--s' : 'spent__amount'}>{amount}</p>
        <p className="spent__of">{it.history.onEstimateOf(formatEuro(sel.capsTotal), savedRate)}</p>
      </div>
      {chart}
    </section>
  );
}

export type Kpi = { k: string; v: string; n: string; tone?: 'impulse' | 'good' };

export function KpiGrid({ tiles }: { tiles: Kpi[] }) {
  return (
    <dl className="kpis">
      {tiles.map((t) => (
        <div key={t.k} className={t.tone ? `kpi kpi--${t.tone}` : 'kpi'}>
          <dt>{t.k}</dt>
          <dd className="kpi__v">{t.v}</dd>
          <dd>{t.n}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Dove sono andati": il binario è lungo quanto la stima della busta, sulla stessa scala per tutte. */
export function WhereCard({ sel, envById, colors }: { sel: HistoryPeriod; envById: Map<string, Envelope>; colors: Map<string, EnvelopeColor> }) {
  const rows = whereItWent(sel.rows);
  const scale = bulletScale(rows);
  return (
    <section className="card where" aria-labelledby="where-title">
      <div className="card-head">
        <h2 id="where-title">{it.history.whereTitle}</h2>
        <span>{monthName(sel.periodId)}</span>
      </div>
      {rows.length === 0 ? <p className="where__empty">{it.history.nothingSpent}</p> : (
        <ul>
          {rows.map((r) => {
            const b = scale.get(r.envelopeId)!;
            const over = r.final < 0;
            const put = formatEuro(r.put);
            return (
              <li key={r.envelopeId}>
                <Link to={`${routes.movements}?busta=${encodeURIComponent(r.envelopeId)}&periodo=${sel.periodId}`} className={over ? 'where__row is-above' : 'where__row'} style={colorVars(colors.get(r.envelopeId)) as CSSProperties}>
                  <span className="where__top">
                    <span><b>{envById.get(r.envelopeId)?.shortName ?? '—'}</b> <small>{over ? it.history.overBy(formatEuro(-r.final), put) : it.history.leftOf(formatEuro(r.final), put)}</small></span>
                    <span className="where__v">{formatEuro(r.spent)}</span>
                  </span>
                  <span className="where__track" style={{ width: `${b.track * 100}%` }} aria-hidden="true"><i style={{ width: `${b.track > 0 ? (b.fill / b.track) * 100 : 0}%` }} /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
