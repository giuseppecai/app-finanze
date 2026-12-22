// Hook di lettura: la fonte di verità è Dexie, i componenti si aggiornano da soli (useLiveQuery).
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { envelopeColors, type EnvelopeColor } from '../domain/envelopeColor';
import { currentPeriod } from '../domain/periods';
import type { Bill, Envelope, Goal, Loan, PotEvent, Period, Person, Pot, Recurring, Settings, Transaction } from '../domain/types';

/** `undefined` finché i dati non sono caricati. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(() => db.settings.get('settings'));
}

export function useEnvelopes(): Envelope[] | undefined {
  return useLiveQuery(() => db.envelopes.orderBy('order').toArray());
}

/** Colore di ogni busta (id → colore della tavolozza). Le buste archiviate non tolgono colori a quelle attive. */
export function useEnvelopeColors(): Map<string, EnvelopeColor> {
  const envelopes = useEnvelopes();
  if (!envelopes) return new Map();
  const all = envelopeColors(envelopes);
  for (const [id, c] of envelopeColors(envelopes.filter((e) => !e.archived))) all.set(id, c);
  return all;
}

export function usePeriods(): Period[] | undefined {
  return useLiveQuery(() => db.periods.toArray());
}

/** Periodo corrente: `null` se non ce n'è uno aperto, `undefined` durante il caricamento. */
export function useCurrentPeriod(): Period | null | undefined {
  return useLiveQuery(async () => currentPeriod(await db.periods.toArray()));
}

export function usePeriodTransactions(periodId: string | null | undefined): Transaction[] | undefined {
  return useLiveQuery(
    async (): Promise<Transaction[]> => (periodId ? db.transactions.where('periodId').equals(periodId).toArray() : []),
    [periodId],
  );
}

/** Tutte le registrazioni di una bolletta, in ogni mese (R33). */
export function useBillTransactions(billId: string): Transaction[] | undefined {
  return useLiveQuery(() => db.transactions.where('billId').equals(billId).toArray(), [billId]);
}

/** Movimenti degli ultimi giorni (ordine delle buste per uso, R12). */
export function useTransactionsSince(date: string): Transaction[] | undefined {
  return useLiveQuery(() => db.transactions.where('date').aboveOrEqual(date).toArray(), [date]);
}

/** Tutti i movimenti (R19 · Cerca); con `enabled` false non legge niente. */
export function useAllTransactions(enabled: boolean): Transaction[] | undefined {
  return useLiveQuery(async (): Promise<Transaction[]> => (enabled ? db.transactions.toArray() : []), [enabled]);
}

/** Movimenti di una busta (R25 · le spese più grandi); con id null non legge niente. */
export function useEnvelopeTransactions(envelopeId: string | null): Transaction[] | undefined {
  return useLiveQuery(
    async (): Promise<Transaction[]> => (envelopeId ? db.transactions.where('envelopeId').equals(envelopeId).toArray() : []),
    [envelopeId],
  );
}

export function useTransaction(id: string | null): Transaction | null | undefined {
  return useLiveQuery(async () => (id ? (await db.transactions.get(id)) ?? null : null), [id]);
}

export function useRecurring(): Recurring[] | undefined {
  return useLiveQuery(() => db.recurring.toArray());
}

export function useBills(): Bill[] | undefined {
  return useLiveQuery(() => db.bills.orderBy('order').toArray());
}

export function usePots(): Pot[] | undefined {
  return useLiveQuery(() => db.pots.toArray());
}

/** R30 · movimenti delle Pocket tra due date (comprese) */
export function usePotEvents(from: string | null, to: string | null): PotEvent[] | undefined {
  return useLiveQuery(() => (from && to ? db.potEvents.where('date').between(from, to, true, true).toArray() : Promise.resolve([] as PotEvent[])), [from, to]);
}

/** R27 · tutti gli obiettivi (aperti e completati) */
export function useGoals(): Goal[] | undefined {
  return useLiveQuery(() => db.goals.toArray());
}

export function useLoans(): Loan[] | undefined {
  return useLiveQuery(() => db.loans.toArray());
}

export function usePeople(): Person[] | undefined {
  return useLiveQuery(() => db.people.toArray());
}

