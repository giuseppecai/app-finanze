// R29 · Buste come stime: speso contro stima, busta per busta. R30 · movimenti delle Pocket.
import { diffDays } from './dates';
import { netSpent } from './envelopes';
import type { Cents, Envelope, ISODate, Period, PotEvent, Transaction } from './types';

export interface EstimateRow {
  envelope: Envelope;
  /** stima del mese = tetto scelto a "Inizia il mese" */
  estimate: Cents;
  /** spese − rimborsi */
  spent: Cents;
  /** speso − stima: > 0 sopra la stima */
  diff: Cents;
  /** larghezza della barra: min(1, speso / stima) */
  fill: number;
  over: boolean;
}

/** Buste del mese (quelle con una stima, più le archiviate con movimenti), in ordine. */
export function estimateRows(envelopes: readonly Envelope[], period: Pick<Period, 'allocations'>, txs: readonly Transaction[]): EstimateRow[] {
  return envelopes
    .filter((e) => !e.archived || e.id in period.allocations || txs.some((t) => t.envelopeId === e.id))
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((envelope) => estimateRowOf(envelope, period.allocations[envelope.id] ?? 0, netSpent(envelope.id, txs)));
}

/** Una riga: speso contro stima (usata anche dall'anteprima del pannello della busta). */
export function estimateRowOf(envelope: Envelope, estimate: Cents, spent: Cents): EstimateRow {
  const diff = spent - estimate;
  const fill = estimate > 0 ? Math.min(1, Math.max(0, spent / estimate)) : spent > 0 ? 1 : 0;
  return { envelope, estimate, spent, diff, fill, over: diff > 0 };
}

export interface MonthOverview {
  spent: Cents;
  estimate: Cents;
  /** buste sopra la stima, dalla più sopra */
  over: EstimateRow[];
  /** speso − stima del mese (0 se sotto) */
  overTotal: Cents;
}

export function monthOverview(rows: readonly EstimateRow[]): MonthOverview {
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  const estimate = rows.reduce((s, r) => s + r.estimate, 0);
  const over = rows.filter((r) => r.over).sort((a, b) => b.diff - a.diff);
  return { spent, estimate, over, overTotal: Math.max(0, spent - estimate) };
}

/** Dove siamo nel mese: giorno N di M, e la frazione del mese già passata. */
export function monthProgress(period: Pick<Period, 'calendarStart' | 'calendarEnd'>, today: ISODate): { day: number; days: number; fraction: number } {
  const days = diffDays(period.calendarStart, period.calendarEnd) + 1;
  const day = Math.min(days, Math.max(1, diffDays(period.calendarStart, today) + 1));
  return { day, days, fraction: day / days };
}

export interface MonthReport {
  /** buste dallo scostamento più alto al più basso */
  rows: EstimateRow[];
  total: Cents;
  overCount: number;
  overSum: Cents;
  underCount: number;
  underSum: Cents;
  /** per ogni busta sopra la stima (dalla più sopra) le sue 2 spese più grandi */
  cuts: { envelope: Envelope; txs: Transaction[] }[];
}

/** R29 · Com'è andata. */
export function monthReport(rows: readonly EstimateRow[], txs: readonly Transaction[]): MonthReport {
  const sorted = rows.slice().sort((a, b) => b.diff - a.diff);
  const over = sorted.filter((r) => r.diff > 0);
  const under = sorted.filter((r) => r.diff < 0);
  const cuts = over.map((r) => ({
    envelope: r.envelope,
    txs: txs
      .filter((t) => t.type === 'expense' && t.envelopeId === r.envelope.id)
      .slice()
      .sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 2),
  }));
  return {
    rows: sorted,
    total: rows.reduce((s, r) => s + r.diff, 0),
    overCount: over.length,
    overSum: over.reduce((s, r) => s + r.diff, 0),
    underCount: under.length,
    underSum: under.reduce((s, r) => s + r.diff, 0),
    cuts,
  };
}

/** R29 · Inizia il mese: Risparmi = stipendio − spese fisse − Σ stime − Σ quote delle Pocket. */
export function openingSavings(salary: Cents, fixed: Cents, estimates: Cents, potQuotas: Cents): Cents {
  return salary - fixed - estimates - potQuotas;
}

// ── R30 · Pocket ─────────────────────────────────────────────────────────────

/** Entrate e uscite di una Pocket tra due date (comprese). Le correzioni non contano: riallineano a Revolut, non sono movimenti. */
export function potFlows(events: readonly PotEvent[], potId: string, from: ISODate, to: ISODate): { in: Cents; out: Cents } {
  let inn = 0;
  let out = 0;
  for (const e of events) {
    if (e.potId !== potId || e.kind === 'correct' || e.date < from || e.date > to) continue;
    if (e.amount > 0) inn += e.amount;
    else out -= e.amount;
  }
  return { in: inn, out };
}

/** Presi dai Risparmi "per il Budget del mese" nel periodo. */
export function takenForBudget(events: readonly PotEvent[], from: ISODate, to: ISODate): Cents {
  return events
    .filter((e) => e.potId === 'savings' && e.kind === 'take' && e.reason === 'budget' && e.date >= from && e.date <= to)
    .reduce((s, e) => s - e.amount, 0);
}

/** Importo proposto per "Prendi dai Risparmi": lo sforamento del mese all'euro per eccesso. */
export function suggestedTake(overTotal: Cents): Cents {
  return overTotal <= 0 ? 0 : Math.ceil(overTotal / 100) * 100;
}

export type PotEventInput = { kind: 'put' | 'take'; amount: Cents; reason?: PotEventEnum } | { kind: 'correct'; balance: Cents };
type PotEventEnum = NonNullable<PotEvent['reason']>;

/** Effetto di Metti / Prendi / Correggi sul saldo: il movimento da salvare (importo con segno). */
export function potEventDelta(balance: Cents, input: PotEventInput): Cents | null {
  if (input.kind === 'correct') {
    if (!Number.isInteger(input.balance)) return null;
    return input.balance - balance;
  }
  if (!Number.isInteger(input.amount) || input.amount <= 0) return null;
  if (input.kind === 'take' && input.amount > balance) return null; // da una Pocket non si prende più di quello che c'è
  return input.kind === 'put' ? input.amount : -input.amount;
}

/**
 * R31 · Il saldo di Risparmi nell'app è quello di Revolut (Correggi lo riscrive). Il numero grande
 * aggiunge i prestiti da riavere: quanto avresti se tutti ti restituissero i soldi.
 */
export function savingsWithLoans(revolut: Cents, loansOwed: Cents): Cents {
  return revolut + Math.max(0, loansOwed);
}

/**
 * Barre di "Busta per busta": dove sta lo zero (in %) e quanto vale un centesimo, così la barra più lunga
 * da ogni parte ci sta. Lo zero resta tra il 20 e l'80%.
 */
export function divergingScale(diffs: readonly Cents[]): { zero: number; perCent: number } {
  const over = Math.max(0, ...diffs);
  const under = Math.max(0, ...diffs.map((d) => -d));
  if (over + under === 0) return { zero: 50, perCent: 0 };
  const zero = Math.min(80, Math.max(20, (under / (over + under)) * 100));
  return { zero, perCent: Math.min(under > 0 ? zero / under : Infinity, over > 0 ? (100 - zero) / over : Infinity) };
}
