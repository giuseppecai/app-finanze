// R8 · Abbonamenti (ricorrenze) che si scalano da soli.
import { addMonthsId, clampedDate, diffDays, monthsBetween, parseISODate } from './dates';
import { calendarPeriodById, calendarPeriodFor } from './periods';
import { savingQuota } from './saving';
import type { Cents, ISODate, Period, PeriodId, Recurring, RecurringFrequency, Transaction } from './types';

export const RECURRING_FREQUENCIES: readonly RecurringFrequency[] = [1, 2, 3, 6, 12];

type PeriodRange = Pick<Period, 'calendarStart' | 'calendarEnd'>;

/**
 * Data dell'addebito nel periodo: l'unica data dell'intervallo di calendario con quel giorno del mese
 * (l'ultimo giorno se il mese è più corto). Con inizio il 27: giorni 27–31 nel primo mese, 1–26 nel secondo.
 */
export function chargeDateInPeriod(dayOfMonth: number, period: PeriodRange): ISODate | null {
  const start = parseISODate(period.calendarStart);
  for (let offset = 0; offset <= 1; offset++) {
    const date = clampedDate(start.y, start.m + offset, dayOfMonth);
    if (date >= period.calendarStart && date <= period.calendarEnd) return date;
  }
  return null;
}

/** Ogni quanti mesi (1 se non indicato o senza mese di riferimento). */
export function frequencyOf(recurring: Pick<Recurring, 'frequency' | 'anchorMonth'>): RecurringFrequency {
  return recurring.frequency && recurring.frequency > 1 && recurring.anchorMonth ? recurring.frequency : 1;
}

/**
 * Il mese di calendario 'YYYY-MM' è un mese di addebito? Ogni N mesi a partire da `anchorMonth`
 * (il "Prossimo addebito" scelto), solo in avanti: i mesi prima sono addebiti già passati, fuori dall'app.
 */
export function isChargeMonth(recurring: Pick<Recurring, 'frequency' | 'anchorMonth'> & Partial<Pick<Recurring, 'lastDue'>>, month: string): boolean {
  // R32: dopo l'ultima rata non si addebita più
  if (recurring.lastDue && month > recurring.lastDue) return false;
  const freq = frequencyOf(recurring);
  if (freq === 1) return true;
  const diff = monthsBetween(recurring.anchorMonth!, month);
  return diff >= 0 && diff % freq === 0;
}

/**
 * Data dell'addebito di un abbonamento nel periodo: come `chargeDateInPeriod`, ma per quelli non
 * mensili solo se quel mese di calendario è un mese di addebito; altrimenti null.
 */
export function recurringDateInPeriod(
  recurring: Pick<Recurring, 'dayOfMonth' | 'frequency' | 'anchorMonth'> & Partial<Pick<Recurring, 'lastDue'>>,
  period: PeriodRange,
): ISODate | null {
  const date = chargeDateInPeriod(recurring.dayOfMonth, period);
  return date !== null && isChargeMonth(recurring, date.slice(0, 7)) ? date : null;
}

/** R32 · C'è ancora un addebito con data ≥ `from`? (no dopo l'ultima rata) */
export function hasChargeFrom(recurring: Pick<Recurring, 'dayOfMonth' | 'frequency' | 'anchorMonth'> & Partial<Pick<Recurring, 'lastDue'>>, from: ISODate): boolean {
  if (!recurring.lastDue) return true;
  for (let month = from.slice(0, 7); month <= recurring.lastDue; month = addMonthsId(month, 1)) {
    if (!isChargeMonth(recurring, month)) continue;
    const [y, m] = month.split('-').map(Number) as [number, number];
    if (clampedDate(y, m, recurring.dayOfMonth) >= from) return true;
  }
  return false;
}

/** Primo addebito con data ≥ `from` (per mostrare quando arriva un annuale). */
export function nextChargeDate(recurring: Pick<Recurring, 'dayOfMonth' | 'frequency' | 'anchorMonth'> & Partial<Pick<Recurring, 'lastDue'>>, from: ISODate): ISODate {
  let month = from.slice(0, 7);
  // Prima del mese di riferimento non ci sono addebiti: si parte da lì.
  if (frequencyOf(recurring) > 1 && recurring.anchorMonth! > month) month = recurring.anchorMonth!;
  for (let i = 0; i <= 12; i++, month = addMonthsId(month, 1)) {
    if (!isChargeMonth(recurring, month)) continue;
    const [y, m] = month.split('-').map(Number) as [number, number];
    const date = clampedDate(y, m, recurring.dayOfMonth);
    if (date >= from) return date;
  }
  return from; // non succede: entro 13 mesi c'è sempre un mese di addebito
}

/** Periodo del primo addebito a partire dal periodo `from` (compreso). */
export function recurringDuePeriod(recurring: Pick<Recurring, 'dayOfMonth' | 'frequency' | 'anchorMonth'>, from: PeriodId, startDay: number): PeriodId {
  const start = calendarPeriodById(from, startDay).calendarStart;
  return calendarPeriodFor(nextChargeDate(recurring, start), startDay).id;
}

/**
 * Quota da mettere nella Pocket Spese fisse all'"Inizio del mese" del periodo `opening` (R16):
 * - mensili: l'importo (meno quello che è già nel fondo);
 * - non mensili accantonati: quello che manca diviso per i giroconti prima della scadenza (R15);
 * - non mensili non accantonati: tutto nel mese della scadenza, 0 negli altri.
 */
export function recurringQuota(recurring: Recurring, opening: PeriodId, startDay: number): Cents {
  // Pagato da un altro conto (es. rata iPhone da Isybank): non passa dalla Pocket Spese fisse.
  if (!recurring.active || recurring.payFrom) return 0;
  // R32: rata finita, niente più quote
  if (!hasChargeFrom(recurring, calendarPeriodById(opening, startDay).calendarStart)) return 0;
  const freq = frequencyOf(recurring);
  return savingQuota(
    {
      target: recurring.amount,
      fund: recurring.fund ?? 0,
      due: recurringDuePeriod(recurring, opening, startDay),
      saving: freq === 1 || recurring.saving === true,
      saveFrom: freq === 1 ? null : recurring.saveFrom ?? null,
      frequency: freq,
    },
    opening,
  );
}

export function recurringQuotaTotal(recurrings: readonly Recurring[], opening: PeriodId, startDay: number): Cents {
  return recurrings.reduce((s, r) => s + recurringQuota(r, opening, startDay), 0);
}

/** Quote e fondi degli abbonamenti (tutti nella Pocket Spese fisse), per il giroconto (`billsTransfer`). */
export function savedSubscriptions(recurrings: readonly Recurring[], opening: PeriodId, startDay: number): { quota: Cents; funds: Cents } {
  return {
    quota: recurringQuotaTotal(recurrings, opening, startDay),
    funds: recurrings.reduce((s, r) => s + (r.fund ?? 0), 0),
  };
}

export interface DueCharge {
  recurring: Recurring;
  date: ISODate;
}

/**
 * Addebiti da generare nel periodo: ricorrenze attive con data ≤ `upTo` e senza un movimento
 * con la stessa coppia (recurringId, periodId). Idempotente: dopo averli creati restituisce [].
 * `upTo` è oggi; alla chiusura si passa la fine del periodo per non perdere gli ultimi addebiti.
 */
export function dueCharges(
  recurrings: readonly Recurring[],
  period: PeriodRange & Pick<Period, 'id'>,
  periodTxs: readonly Transaction[],
  upTo: ISODate,
): DueCharge[] {
  const done = new Set(
    periodTxs.filter((t) => t.recurringId !== null && t.periodId === period.id).map((t) => t.recurringId),
  );
  const due: DueCharge[] = [];
  for (const recurring of recurrings) {
    if (!recurring.active || done.has(recurring.id)) continue;
    const date = recurringDateInPeriod(recurring, period);
    if (date !== null && date <= upTo) due.push({ recurring, date });
  }
  return due.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Il movimento 'expense' generato da un addebito automatico. */
export function chargeToTransaction(charge: DueCharge, periodId: string, id: string, createdAt: string): Transaction {
  return {
    id,
    periodId,
    date: charge.date,
    type: 'expense',
    amount: charge.recurring.amount,
    // Si paga dalla Pocket Spese fisse, senza busta (R16).
    envelopeId: null,
    note: charge.recurring.name,
    // Da un altro conto (Isybank): niente carta Revolut, si segna il conto (e la carta, se ne ha più di una).
    card: charge.recurring.payFrom ? null : charge.recurring.card,
    ...(charge.recurring.payFrom ? { accountId: charge.recurring.payFrom, accountCardId: charge.recurring.payCard ?? null } : {}),
    source: 'recurring',
    recurringId: charge.recurring.id,
    personId: null,
    loanAllocations: null,
    billId: null,
    createdAt,
  };
}

/** Totale mensile delle ricorrenze attive mensili (quelle in pausa e quelle non mensili non contano). */
export function monthlyTotal(recurrings: readonly Recurring[]): Cents {
  return recurrings.reduce((s, r) => (r.active && frequencyOf(r) === 1 ? s + r.amount : s), 0);
}

export type RecurringStatus =
  | { kind: 'paused' }
  | { kind: 'charged'; date: ISODate }
  | { kind: 'upcoming'; date: ISODate; inDays: number }
  /** non mensile, non tocca questo periodo: il prossimo addebito è più avanti */
  | { kind: 'later'; date: ISODate }
  | { kind: 'none' };

/** Stato nel periodo corrente: scalato, tra N giorni (1 = domani), in pausa. */
export function recurringStatus(
  recurring: Recurring,
  period: PeriodRange & Pick<Period, 'id'>,
  periodTxs: readonly Transaction[],
  today: ISODate,
): RecurringStatus {
  if (!recurring.active) return { kind: 'paused' };
  const date = recurringDateInPeriod(recurring, period);
  if (date === null) {
    if (frequencyOf(recurring) === 1) return { kind: 'none' };
    return { kind: 'later', date: nextChargeDate(recurring, period.calendarEnd > today ? period.calendarEnd : today) };
  }
  const charged = periodTxs.find((t) => t.recurringId === recurring.id && t.periodId === period.id);
  if (charged) return { kind: 'charged', date: charged.date };
  if (date <= today) return { kind: 'charged', date };
  return { kind: 'upcoming', date, inDays: diffDays(today, date) };
}

export interface RecurringRow {
  recurring: Recurring;
  /** data dell'addebito nel periodo (null se quel giorno non cade nel periodo) */
  date: ISODate | null;
  /** data da mostrare: quella nel periodo, altrimenti il prossimo addebito */
  shownDate: ISODate;
  status: RecurringStatus;
}

/**
 * Righe della schermata Abbonamenti: in ordine di addebito, le pause in fondo.
 * Le righe con `date === null` (non mensili che non toccano il periodo) vanno nel gruppo "Più avanti".
 */
export function recurringRows(
  recurrings: readonly Recurring[],
  period: PeriodRange & Pick<Period, 'id'>,
  periodTxs: readonly Transaction[],
  today: ISODate,
): RecurringRow[] {
  return recurrings
    .map((recurring) => {
      const date = recurringDateInPeriod(recurring, period);
      const status = recurringStatus(recurring, period, periodTxs, today);
      const after = period.calendarEnd > today ? period.calendarEnd : today;
      const shownDate = date ?? (status.kind === 'later' ? status.date : nextChargeDate(recurring, after));
      return { recurring, date, shownDate, status };
    })
    .sort((a, b) => {
      const pa = a.recurring.active ? 0 : 1;
      const pb = b.recurring.active ? 0 : 1;
      if (pa !== pb) return pa - pb;
      const da = a.shownDate;
      const dbb = b.shownDate;
      return da < dbb ? -1 : da > dbb ? 1 : a.recurring.name.localeCompare(b.recurring.name, 'it');
    });
}

/** La busta da cui si scalano (quella con più abbonamenti). */
export function mainRecurringEnvelope(recurrings: readonly Recurring[]): string | null {
  const counts = new Map<string, number>();
  for (const r of recurrings) counts.set(r.envelopeId, (counts.get(r.envelopeId) ?? 0) + 1);
  let best: string | null = null;
  for (const [id, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = id;
  return best;
}

/** Il prossimo addebito del periodo (Home, sotto Rate & Abbonamenti): il primo "tra N giorni". */
export function nextUpcomingCharge(rows: readonly RecurringRow[]): (RecurringRow & { status: Extract<RecurringStatus, { kind: 'upcoming' }> }) | null {
  const upcoming = rows.filter((r): r is RecurringRow & { status: Extract<RecurringStatus, { kind: 'upcoming' }> } => r.status.kind === 'upcoming');
  return upcoming.sort((a, b) => (a.status.date < b.status.date ? -1 : a.status.date > b.status.date ? 1 : 0))[0] ?? null;
}
