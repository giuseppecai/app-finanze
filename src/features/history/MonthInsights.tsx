// Le card dello Storico che spiegano il mese: quando spendi (R20), tutto lo stipendio (R18), quanto
// metti da parte nei mesi, proposito (R24).
import { useState } from 'react';
import { Tile } from '../../components/Symbol';
import { monthSavings, weekdaySpending } from '../../domain/insights';
import { formatEuro } from '../../domain/money';
import { roundToEuro } from '../../domain/stats';
import type { MonthlyItem, Period, Transaction } from '../../domain/types';
import { inMonth, it } from '../../i18n/it';
import { monthName, monthShort } from './monthNames';

type Part = 'fixed' | 'envelopes' | 'savings' | 'pots';
const PARTS: Part[] = ['fixed', 'envelopes', 'savings', 'pots'];
/** sotto questa parte della barra il nome non ci sta: si legge nella frase sotto */
const MIN_LABEL = 0.22;
const euros = (cents: number) => formatEuro(roundToEuro(cents));

type Items = readonly MonthlyItem[];

/** R18 · Tutto lo stipendio: come l'hai diviso, e quanto hai messo da parte. */
export function WholeMonth({ period, previous, items }: { period: Period; previous: Period | null; items: Items }) {
  if (period.salary <= 0) return null;
  const m = monthSavings(period, items);
  // Le spese fisse comprendono i pagamenti come l'affitto (escono dallo stipendio, non dalla Pocket).
  const amounts: Record<Part, number> = { fixed: m.split.fixed + m.split.payments, envelopes: m.split.envelopes, savings: m.split.savings, pots: m.split.pots };
  const shown = PARTS.filter((p) => amounts[p] > 0);
  const total = shown.reduce((s, p) => s + amounts[p], 0);
  const closing = m.saved - m.split.savings;
  const prevRate = previous && previous.salary > 0 ? monthSavings(previous, items).rate : null;
  const notes = [
    ...shown.filter((p) => amounts[p] / total < MIN_LABEL).map((p) => it.insights.partNote[p](euros(amounts[p]))),
    m.saved < 0 ? it.insights.savedEroded(euros(-m.saved)) : m.saved === 0 ? it.insights.savedNothing
      : it.insights.savedRate(`${m.rate}%`, previous && prevRate !== null ? it.insights.prevRate(inMonth(monthName(previous.id)), `${prevRate}%`) : null),
    closing !== 0 ? it.insights.savedClosing(`${closing > 0 ? '+' : '−'}${formatEuro(Math.abs(closing))}`) : null,
  ].filter(Boolean);
  return (
    <section className="card whole" aria-labelledby="whole-title">
      <div className="card-head">
        <h2 id="whole-title">{it.insights.wholeTitle}</h2>
        <span className="card-head__amount">{formatEuro(period.salary)}</span>
      </div>
      <ul className="whole__bar" aria-label={it.insights.wholeLabel(monthName(period.id))}>
        {shown.map((p) => (
          <li key={p} className={`whole__part whole__part--${p}`} style={{ flexGrow: amounts[p] / total }}>
            <span className={amounts[p] / total < MIN_LABEL ? 'visually-hidden' : ''}>{it.insights.parts[p]}<b>{euros(amounts[p])}</b></span>
          </li>
        ))}
      </ul>
      <p className="card-note">{notes.join(' ')}</p>
    </section>
  );
}

/** R18 · Percentuale di stipendio messa da parte negli ultimi mesi. */
export function SavingsTrend({ periods, selected, items }: { periods: Period[]; selected: string; items: Items }) {
  const rates = periods.filter((p) => p.salary > 0).map((p) => ({ id: p.id, rate: monthSavings(p, items).rate ?? 0 }));
  if (rates.length < 2) return null;
  const max = Math.max(10, ...rates.map((r) => r.rate));
  return (
    <section className="card" aria-labelledby="trend-title">
      <div className="card-head">
        <h2 id="trend-title">{it.insights.rateTrend}</h2>
        <span>{it.insights.rateTrendNote}</span>
      </div>
      <ul className="trend">
        {rates.map((r) => (
          <li key={r.id} className={r.id === selected ? 'is-selected' : ''} aria-label={it.insights.rateBar(monthName(r.id), `${r.rate}%`)}>
            <b>{r.rate}%</b>
            <i style={{ height: `${Math.max(4, (Math.max(0, r.rate) / max) * 72)}px` }} />
            <span>{monthShort(r.id)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** R20 · Quando spendi: barre lunedì → domenica; si apre sul giorno più caro, tocca per gli altri. */
export function WhenCard({ txs }: { txs: Transaction[] }) {
  const w = weekdaySpending(txs);
  const [picked, setPicked] = useState<number | null>(null);
  if (w.activeDays < 7 || w.top === null || w.total <= 0) return null;
  const at = picked ?? w.top;
  const max = Math.max(...w.days);
  const value = w.days[at]!;
  const day = it.insights.weekdaysLong[at]!;
  return (
    <section className="card--notte when" aria-labelledby="when-title">
      <div>
        <h2 id="when-title">{it.insights.whenTitle}</h2>
        <p className="when__text" aria-live="polite">{value > 0 ? it.insights.whenDay(day, euros(value), Math.round((value * 100) / w.total)) : it.insights.whenDayNothing(day)}</p>
      </div>
      <div className="when__bars" role="group" aria-label={it.insights.whenLabel}>
        {w.days.map((v, i) => (
          <button key={i} type="button" aria-pressed={i === at} aria-label={`${it.insights.weekdaysLong[i]}, ${formatEuro(Math.max(0, v))}`} onClick={() => setPicked(i)}>
            <i style={{ height: `${Math.max(6, (v / max) * 104)}px` }} />
            {it.insights.weekdaysShort[i]}
          </button>
        ))}
      </div>
    </section>
  );
}

/** R24 · Il proposito del mese e com'è andata. */
export function IntentionCard({ period }: { period: Period }) {
  if (!period.intention) return null;
  return (
    <div className="card intention-card intention-card--row">
      <Tile symbol="star" tone="save-1" size="sm" />
      <span>
        <span className="intention-card__label">{it.insights.intentionOf(monthName(period.id))}</span>
        <span className="intention-card__text">{period.intention}</span>
      </span>
      {period.intentionOutcome ? (
        <span className={`outcome-chip outcome-chip--${period.intentionOutcome}`}>{it.insights.outcomes[period.intentionOutcome]}</span>
      ) : null}
    </div>
  );
}
