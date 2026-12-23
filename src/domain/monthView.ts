// Redesign Viola · dati di Movimenti (calendario del mese, barra divisa tra le buste, riquadri) e
// dello Storico (striscia dei mesi, ritmo della stima). Logica pura.
import { addDays, diffDays, weekday } from './dates';
import type { Cents, ISODate, Transaction } from './types';

/** Speso del giorno = spese (i rimborsi non le riducono qui, come "Speso € 448,50 · 16 spese"). */
export function spentByDay(txs: readonly Transaction[], envelopeId: string | null = null): Map<ISODate, Cents> {
  const out = new Map<ISODate, Cents>();
  for (const t of txs) {
    if (t.type !== 'expense') continue;
    if (envelopeId !== null && t.envelopeId !== envelopeId) continue;
    out.set(t.date, (out.get(t.date) ?? 0) + t.amount);
  }
  return out;
}

export type CalendarCell =
  | { kind: 'blank' }
  | { kind: 'day'; date: ISODate; day: number; spent: Cents; level: 0 | 1 | 2 | 3 | 4; future: boolean; today: boolean };

/**
 * Livello di intensità (0…4) di un importo rispetto al giorno più caro del mese: 0 = niente speso,
 * poi quattro gradini uguali.
 */
export function heatLevel(spent: Cents, max: Cents): 0 | 1 | 2 | 3 | 4 {
  if (spent <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((spent / max) * 4))) as 1 | 2 | 3 | 4;
}

/** Settimane del periodo da lunedì, con le caselle vuote prima del primo giorno. */
export function calendarWeeks(start: ISODate, end: ISODate, spent: Map<ISODate, Cents>, today: ISODate): CalendarCell[][] {
  const max = Math.max(0, ...spent.values());
  const cells: CalendarCell[] = [];
  const lead = (weekday(start) + 6) % 7; // lunedì = 0
  for (let i = 0; i < lead; i++) cells.push({ kind: 'blank' });
  for (let d = start; diffDays(d, end) >= 0; d = addDays(d, 1)) {
    const s = spent.get(d) ?? 0;
    cells.push({ kind: 'day', date: d, day: Number(d.slice(8)), spent: s, level: heatLevel(s, max), future: d > today, today: d === today });
  }
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export interface MonthStats {
  /** speso / giorni passati (oggi compreso), 0 se il mese non è iniziato */
  perDay: Cents;
  impulse: { total: Cents; count: number; share: number };
  auto: { total: Cents; count: number };
}

/** I tre riquadri di Movimenti: al giorno, d'impulso, automatici. */
export function monthStats(txs: readonly Transaction[], start: ISODate, end: ISODate, today: ISODate, envelopeId: string | null = null): MonthStats {
  const expenses = txs.filter((t) => t.type === 'expense' && (envelopeId === null || t.envelopeId === envelopeId));
  const total = expenses.reduce((s, t) => s + t.amount, 0);
  const last = today > end ? end : today;
  const days = today < start ? 0 : diffDays(start, last) + 1;
  const impulse = expenses.filter((t) => t.impulse);
  const impulseTotal = impulse.reduce((s, t) => s + t.amount, 0);
  const auto = expenses.filter((t) => t.source === 'recurring');
  return {
    perDay: days > 0 ? Math.round(total / days) : 0,
    impulse: { total: impulseTotal, count: impulse.length, share: total > 0 ? impulseTotal / total : 0 },
    auto: { total: auto.reduce((s, t) => s + t.amount, 0), count: auto.length },
  };
}

/** Speso del mese busta per busta (spese − rimborsi, mai sotto zero), nell'ordine dato. */
export function spentSplit(envelopeIds: readonly string[], txs: readonly Transaction[]): { id: string; spent: Cents }[] {
  return envelopeIds.map((id) => {
    let s = 0;
    for (const t of txs) {
      if (t.envelopeId !== id) continue;
      if (t.type === 'expense') s += t.amount;
      else if (t.type === 'refund' && !t.potId) s -= t.amount;
    }
    return { id, spent: Math.max(0, s) };
  });
}

/** Movimenti si apre su una settimana sola: quella con `date`, o l'ultima del mese se la data è fuori. */
export function weekWith(weeks: readonly CalendarCell[][], date: ISODate): CalendarCell[] {
  return weeks.find((w) => w.some((c) => c.kind === 'day' && c.date === date)) ?? weeks[weeks.length - 1] ?? [];
}

/** Giorno più caro del mese (spese − rimborsi delle buste) e la sua spesa più grande; null se non c'è speso. */
export function dearestDay(txs: readonly Transaction[]): { date: ISODate; spent: Cents; top: Transaction } | null {
  const days = new Map<ISODate, { spent: Cents; top: Transaction | null }>();
  for (const t of txs) {
    if (t.envelopeId === null || (t.type !== 'expense' && t.type !== 'refund')) continue;
    const d = days.get(t.date) ?? { spent: 0, top: null };
    d.spent += t.type === 'expense' ? t.amount : -t.amount;
    if (t.type === 'expense' && (!d.top || t.amount > d.top.amount)) d.top = t;
    days.set(t.date, d);
  }
  let best: { date: ISODate; spent: Cents; top: Transaction } | null = null;
  for (const [date, d] of days) {
    if (!d.top || d.spent <= 0) continue;
    if (!best || d.spent > best.spent || (d.spent === best.spent && date > best.date)) best = { date, spent: d.spent, top: d.top };
  }
  return best;
}

export type MonthMood = 'under' | 'fast' | 'over' | 'closed';

/** La frase in cima allo Storico: mese chiuso, oltre la stima, sopra il ritmo, o dentro. */
export function monthMood(m: { inProgress: boolean; spent: Cents; estimate: Cents }, gap: Cents): MonthMood {
  if (!m.inProgress) return 'closed';
  if (m.spent > m.estimate) return 'over';
  return gap > 0 ? 'fast' : 'under';
}
