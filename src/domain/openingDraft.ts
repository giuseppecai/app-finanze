// Bozza di "Com'è andata" e "Inizia il mese": quello che hai già scritto e i giroconti già spuntati.
// Serve perché, mentre fai i giroconti su Revolut, iOS può chiudere l'app. Non fa parte dei dati: niente database, niente backup.
import type { ChecklistItem } from './monthEnd';
import type { Cents, IntentionOutcome, PeriodId } from './types';

export interface OpeningDraft {
  /** il mese che stai per iniziare: una bozza di un altro mese non vale */
  period: PeriodId;
  salary: string;
  /** solo quello che hai cambiato rispetto alla proposta */
  caps: Record<string, Cents>;
  quotas: Record<string, Cents>;
  goals: Record<string, Cents>;
  /** giroconto spuntato → importo che aveva: se l'importo cambia, è da rifare */
  done: Record<string, Cents>;
  intention: string;
  outcome: IntentionOutcome | null;
}

export function emptyDraft(period: PeriodId): OpeningDraft {
  return { period, salary: '', caps: {}, quotas: {}, goals: {}, done: {}, intention: '', outcome: null };
}

function amounts(x: unknown, negative = false): Record<string, Cents> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return {};
  return Object.fromEntries(Object.entries(x).filter((e): e is [string, Cents] => Number.isInteger(e[1]) && (negative || (e[1] as number) >= 0)));
}

/** Legge una bozza salvata; se è rovinata o di un altro mese si riparte da vuota. */
export function parseDraft(text: string | null, period: PeriodId): OpeningDraft {
  const empty = emptyDraft(period);
  if (!text) return empty;
  let raw: Partial<Record<keyof OpeningDraft, unknown>>;
  try {
    raw = JSON.parse(text) as typeof raw;
  } catch {
    return empty;
  }
  if (typeof raw !== 'object' || raw === null || raw.period !== period) return empty;
  return {
    period,
    salary: typeof raw.salary === 'string' ? raw.salary : '',
    caps: amounts(raw.caps),
    quotas: amounts(raw.quotas),
    goals: amounts(raw.goals),
    done: amounts(raw.done, true),
    intention: typeof raw.intention === 'string' ? raw.intention : '',
    outcome: raw.outcome === 'done' || raw.outcome === 'partly' || raw.outcome === 'no' ? raw.outcome : null,
  };
}

type Move = Pick<ChecklistItem, 'key' | 'amount'>;

export function isMoveDone(done: OpeningDraft['done'], move: Move): boolean {
  return done[move.key] === move.amount;
}

export function toggleMove(done: OpeningDraft['done'], move: Move): OpeningDraft['done'] {
  if (!isMoveDone(done, move)) return { ...done, [move.key]: move.amount };
  const { [move.key]: _, ...rest } = done;
  return rest;
}
