// R36 · Liberi da spendere: quanto resta nelle buste normali, quanto al giorno, come finisce il mese.
import { addDays, diffDays } from './dates';
import type { EstimateRow } from './estimates';
import { spentBetween } from './insights';
import type { Cents, ISODate, Period, Transaction } from './types';

export type FreeStatus = 'finished' | 'slow' | 'ok';

export interface Forecast {
  /** quanto resta alla fine del mese con lo stesso ritmo (negativo = non bastano) */
  end: Cents;
  /** giorno in cui finiscono i soldi; null se bastano */
  runsOutOn: ISODate | null;
}

export interface FreeToSpend {
  budget: Cents;
  spent: Cents;
  /** buste impegnate con qualcosa ancora da scalare */
  committed: { name: string; left: Cents }[];
  /** budget − speso − impegnate */
  free: Cents;
  /** stime delle buste da spendere: l'acqua piena */
  capacity: Cents;
  /** 0..1, quanto è alta l'acqua */
  level: number;
  daysLeft: number;
  /** euro interi per difetto, in centesimi */
  perDay: Cents;
  forecast: Forecast | null;
  status: FreeStatus;
}

const isCommitted = (r: EstimateRow) => r.envelope.kind === 'committed';

/** Con meno di 3 giorni finiti è troppo presto per una previsione. */
export const FORECAST_MIN_DAYS = 3;

export function freeToSpend(rows: readonly EstimateRow[], txs: readonly Transaction[], period: Pick<Period, 'calendarStart' | 'calendarEnd'>, today: ISODate): FreeToSpend {
  const budget = rows.reduce((s, r) => s + r.estimate, 0);
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  const committed = rows.filter((r) => isCommitted(r) && r.spent < r.estimate).map((r) => ({ name: r.envelope.shortName, left: r.estimate - r.spent }));
  const free = budget - spent - committed.reduce((s, c) => s + c.left, 0);
  const spendable = rows.filter((r) => !isCommitted(r));
  const capacity = spendable.reduce((s, r) => s + r.estimate, 0);
  const daysLeft = Math.max(1, diffDays(today, period.calendarEnd) + 1);
  const perDay = Math.floor(Math.max(0, free) / 100 / daysLeft) * 100;

  let forecast: Forecast | null = null;
  const finishedDays = diffDays(period.calendarStart, today);
  if (finishedDays >= FORECAST_MIN_DAYS && today <= period.calendarEnd) {
    // Il ritmo guarda solo i giorni già finiti: una spesa di oggi non lo stravolge.
    const ids = new Set(spendable.map((r) => r.envelope.id));
    const before = Math.max(0, spentBetween(txs, '0000-01-01', addDays(today, -1), ids));
    const end = Math.round(free - (before / finishedDays) * daysLeft);
    const runsOut = end < 0 && before > 0 ? addDays(today, Math.max(0, Math.floor((free * finishedDays) / before))) : null;
    forecast = { end, runsOutOn: runsOut };
  }
  const status: FreeStatus = free <= 0 ? 'finished' : forecast && forecast.end < 0 ? 'slow' : 'ok';
  return {
    budget, spent, committed, free, capacity,
    level: capacity > 0 ? Math.min(1, Math.max(0, free / capacity)) : 0,
    daysLeft, perDay, forecast, status,
  };
}

export interface DayPoint {
  date: ISODate;
  /** speso quel giorno (0 per i giorni futuri) */
  spent: Cents;
  /** liberi a fine giornata; dopo oggi è una stima, null senza previsione */
  free: Cents | null;
  estimated: boolean;
}

/** La linea "Se continui così": un punto per ogni giorno del mese. */
export function freeByDay(f: FreeToSpend, rows: readonly EstimateRow[], txs: readonly Transaction[], period: Pick<Period, 'calendarStart' | 'calendarEnd'>, today: ISODate): DayPoint[] {
  const ids = new Set(rows.filter((r) => !isCommitted(r)).map((r) => r.envelope.id));
  const days = diffDays(period.calendarStart, period.calendarEnd) + 1;
  const now = Math.min(days - 1, Math.max(0, diffDays(period.calendarStart, today)));
  const last = days - 1;
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(period.calendarStart, i);
    if (i > now) {
      return { date, spent: 0, free: f.forecast ? Math.round(f.free + ((f.forecast.end - f.free) * (i - now)) / (last - now)) : null, estimated: true };
    }
    // il primo giorno raccoglie anche i movimenti con una data precedente, oggi quelli con una data successiva
    const from = i === 0 ? '0000-01-01' : date;
    const later = i === now ? spentBetween(txs, addDays(date, 1), '9999-12-31', ids) : 0;
    // all'indietro da "liberi": così la linea arriva sempre al numero grande
    const after = i === now ? 0 : spentBetween(txs, addDays(date, 1), '9999-12-31', ids);
    return { date, spent: spentBetween(txs, from, date, ids) + later, free: f.free + after, estimated: false };
  });
}

/** Buste da spendere del mese (i vasi della Home). */
export function spendableRows(rows: readonly EstimateRow[]): EstimateRow[] {
  return rows.filter((r) => !isCommitted(r));
}

/** La busta da spendere più sotto zero, se c'è. */
export function worstOver(rows: readonly EstimateRow[]): EstimateRow | null {
  return spendableRows(rows).filter((r) => r.over).sort((a, b) => b.diff - a.diff)[0] ?? null;
}

/** R36 · "Copri da…": la busta da spendere con più margine, se da sola basta a coprire `target`. */
export function coverSource(rows: readonly EstimateRow[], target: EstimateRow): EstimateRow | null {
  if (!target.over) return null;
  const rich = spendableRows(rows).filter((r) => r.envelope.id !== target.envelope.id && !r.envelope.archived).sort((a, b) => a.diff - b.diff)[0];
  return rich && -rich.diff >= target.diff ? rich : null;
}

/** Sposta una parte della stima da una busta all'altra, solo nel mese aperto. Il totale non cambia. */
export function moveEstimate(allocations: Readonly<Record<string, Cents>>, from: string, to: string, amount: Cents): Record<string, Cents> {
  const have = allocations[from] ?? 0;
  if (!Number.isInteger(amount) || amount <= 0 || from === to || amount > have) throw new Error('Spostamento non valido');
  return { ...allocations, [from]: have - amount, [to]: (allocations[to] ?? 0) + amount };
}
