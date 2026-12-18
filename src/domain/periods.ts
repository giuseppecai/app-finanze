// R2 · Periodi da stipendio a stipendio.
import { addDays, clampedDate, diffDays, nextMonthId, parseISODate } from './dates';
import type { ISODate, Period, PeriodId } from './types';
import { it } from '../i18n/it';

export const DEFAULT_PERIOD_START_DAY = 27;

export interface CalendarPeriod {
  id: PeriodId;
  name: string;
  calendarStart: ISODate;
  calendarEnd: ISODate;
}

/** "Novembre" per '2026-11' */
export function periodName(id: PeriodId): string {
  const m = Number(id.slice(5, 7));
  const name = it.months.long[m - 1] ?? id;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Periodo "di calendario" di una data: dallo `startDay` al giorno prima dello `startDay` successivo.
 * Prende id e nome del mese in cui finisce. Se `startDay` supera i giorni del mese, vale l'ultimo giorno.
 */
export function calendarPeriodFor(date: ISODate, startDay: number): CalendarPeriod {
  const { y, m } = parseISODate(date);
  const startThisMonth = clampedDate(y, m, startDay);
  const start = date >= startThisMonth ? startThisMonth : clampedDate(y, m - 1, startDay);
  const { y: sy, m: sm } = parseISODate(start);
  const end = addDays(clampedDate(sy, sm + 1, startDay), -1);
  const id = end.slice(0, 7);
  return { id, name: periodName(id), calendarStart: start, calendarEnd: end };
}

/** Il periodo di calendario con un certo id ('2026-11' → 27 ott – 26 nov). */
export function calendarPeriodById(id: PeriodId, startDay: number): CalendarPeriod {
  // Il primo giorno del mese finale cade sempre nel periodo che finisce in quel mese.
  return calendarPeriodFor(`${id}-01`, startDay);
}

/** Periodo corrente: l'ultimo iniziato e non chiuso. */
export function currentPeriod(periods: readonly Period[]): Period | null {
  const open = periods.filter((p) => p.closedAt === null);
  if (open.length === 0) return null;
  return open.reduce((a, b) => (b.id > a.id ? b : a));
}

/**
 * Quale periodo crea "Inizio del mese". È il successivo dell'ultimo periodo; se però è passato
 * più tempo (app non usata per mesi), è il periodo di domani. Per il primo periodo in assoluto:
 * il periodo di domani (così lo stipendio arrivato il 26 apre già il periodo nuovo).
 *
 * Stipendio in anticipo (R2): se oggi è prima dell'inizio di calendario, il periodo comincia oggi
 * (es. stipendio il 18 dic → Gennaio dal 18 dic al 26 gen). Gli addebiti dal 18 al 26 dic restano
 * da pagare e cadono nel periodo nuovo.
 */
export function nextPeriodToStart(lastPeriod: Pick<Period, 'id'> | null, today: ISODate, startDay: number): CalendarPeriod {
  const byTomorrow = calendarPeriodFor(addDays(today, 1), startDay);
  if (!lastPeriod) return byTomorrow;
  const successor = calendarPeriodById(nextMonthId(lastPeriod.id), startDay);
  const target = byTomorrow.id > successor.id ? byTomorrow : successor;
  return today < target.calendarStart ? { ...target, calendarStart: today } : target;
}

/**
 * Fine del periodo che si chiude: se lo stipendio arriva prima della fine di calendario, il giorno
 * prima dell'inizio del periodo nuovo (mai prima del suo inizio); altrimenti la fine di calendario.
 * Se nel periodo ci sono già movimenti con data successiva (scritti il giorno dello stipendio prima
 * di iniziare il mese), finisce quel giorno: i due periodi lo condividono.
 */
export function closingEnd(period: Pick<Period, 'calendarStart' | 'calendarEnd'>, nextStart: ISODate, lastTxDate?: ISODate | null): ISODate {
  if (nextStart > period.calendarEnd) return period.calendarEnd;
  let end = addDays(nextStart, -1);
  // al massimo fino al giorno dello stipendio (una spesa datata più avanti non allunga il mese)
  if (lastTxDate && lastTxDate > end) end = nextStart;
  return end < period.calendarStart ? period.calendarStart : end;
}

/** Data dell'ultimo movimento scritto a mano (non automatico) di un periodo. */
export function lastManualTxDate(txs: readonly { periodId: string; date: ISODate; recurringId: string | null }[], periodId: string): ISODate | null {
  return txs.reduce<ISODate | null>((m, t) => (t.periodId === periodId && t.recurringId === null && (!m || t.date > m) ? t.date : m), null);
}

/** Id del periodo del prossimo "Inizio del mese" (dove andrà il prossimo giroconto). */
export function nextOpeningId(periods: readonly Pick<Period, 'id'>[], today: ISODate, startDay: number): PeriodId {
  const last = periods.reduce<Pick<Period, 'id'> | null>((a, p) => (!a || p.id > a.id ? p : a), null);
  return nextPeriodToStart(last, today, startDay).id;
}

/**
 * È ora di chiudere? Dal giorno prima dello stipendio (la fine di calendario del periodo) in poi.
 * Così il link compare il 26 nov, non subito dopo l'inizio del periodo.
 */
export function isTimeToClose(period: Pick<Period, 'calendarEnd'>, today: ISODate): boolean {
  return today >= period.calendarEnd;
}

/** "Stipendio tra 8 giorni": giorni da oggi al giorno dopo la fine di calendario. */
export function daysUntilSalary(period: Pick<Period, 'calendarEnd'>, today: ISODate): number {
  return diffDays(today, addDays(period.calendarEnd, 1));
}

export interface EarlyStartRepair {
  /** periodi con l'intervallo corretto (quello aperto e quello chiuso prima) */
  periods: Period[];
  /** id dei movimenti automatici da spostare nel periodo aperto */
  moveTxIds: string[];
}

/**
 * Dati salvati prima della regola dello stipendio in anticipo (R2): il periodo aperto era iniziato
 * prima del 27 ma partiva dal 27, e alla chiusura gli addebiti fino al 26 erano finiti nel mese vecchio.
 * Il periodo aperto parte da `startedAt`, il mese prima finisce il giorno prima e i suoi addebiti
 * automatici con data da `startedAt` in poi passano al periodo aperto. Null se non serve.
 */
export function repairEarlyStart(
  periods: readonly Period[],
  txs: readonly { id: string; periodId: string; date: ISODate; recurringId: string | null }[],
): EarlyStartRepair | null {
  const open = currentPeriod(periods);
  if (!open || open.startedAt >= open.calendarStart) return null;
  const prev = periods.filter((p) => p.id < open.id).reduce<Period | null>((a, p) => (!a || p.id > a.id ? p : a), null);
  if (!prev || open.startedAt <= prev.calendarStart) return null;
  const end = closingEnd(prev, open.startedAt, lastManualTxDate(txs, prev.id));
  return {
    periods: [{ ...open, calendarStart: open.startedAt }, { ...prev, calendarEnd: end }],
    moveTxIds: txs.filter((t) => t.periodId === prev.id && t.recurringId !== null && t.date >= open.startedAt).map((t) => t.id),
  };
}

/**
 * Correzione per chi ha già avuto la prima versione di `repairEarlyStart` (che chiudeva il mese
 * prima il giorno prima dello stipendio anche con movimenti scritti quel giorno): il periodo chiuso
 * subito prima di quello aperto si allunga fino al suo ultimo movimento scritto a mano. Null se non serve.
 */
export function repairClosedEnd(
  periods: readonly Period[],
  txs: readonly { periodId: string; date: ISODate; recurringId: string | null }[],
): Period | null {
  const open = currentPeriod(periods);
  if (!open) return null;
  const prev = periods.filter((p) => p.id < open.id).reduce<Period | null>((a, p) => (!a || p.id > a.id ? p : a), null);
  if (!prev) return null;
  const last = lastManualTxDate(txs, prev.id);
  // solo fino al giorno dello stipendio: il mese prima non va oltre l'inizio di quello aperto
  if (!last || last <= prev.calendarEnd || prev.calendarEnd >= open.calendarStart) return null;
  return { ...prev, calendarEnd: open.calendarStart };
}
