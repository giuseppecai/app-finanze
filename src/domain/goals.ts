// R27 · Obiettivi: parti dei Risparmi prenotate per una cosa da comprare entro un mese.
import { monthsBetween, nextMonthId } from './dates';
import type { Cents, Goal, PeriodId } from './types';

/** Obiettivi ancora aperti (non comprati), dal più vicino alla scadenza. */
export function openGoals<G extends Pick<Goal, 'doneAt' | 'dueMonth' | 'createdAt'>>(goals: readonly G[]): G[] {
  return goals
    .filter((g) => g.doneAt === null)
    .sort((a, b) => (a.dueMonth === b.dueMonth ? a.createdAt.localeCompare(b.createdAt) : a.dueMonth < b.dueMonth ? -1 : 1));
}

/** Obiettivi completati, dal più recente. */
export function doneGoals<G extends Pick<Goal, 'doneAt'>>(goals: readonly G[]): G[] {
  return goals.filter((g) => g.doneAt !== null).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
}

/** prenotati = Σ saved degli obiettivi aperti */
export function reservedTotal(goals: readonly Pick<Goal, 'saved' | 'doneAt'>[]): Cents {
  return goals.reduce((s, g) => (g.doneAt === null ? s + g.saved : s), 0);
}

/** Risparmi liberi = saldo Risparmi nell'app − prenotati (può essere negativo: i Risparmi non bastano). */
export function freeSavings(savingsBalance: Cents, goals: readonly Pick<Goal, 'saved' | 'doneAt'>[]): Cents {
  return savingsBalance - reservedTotal(goals);
}

/** Mesi da `from` a `dueMonth` compresi (0 o meno = scaduto). */
export function monthsLeft(dueMonth: PeriodId, from: PeriodId): number {
  return monthsBetween(from, dueMonth) + 1;
}

/** Quanto manca: max(0, target − saved). */
export function missing(goal: Pick<Goal, 'target' | 'saved'>): Cents {
  return Math.max(0, goal.target - goal.saved);
}

/**
 * Quota proposta per il mese `period`: quanto manca diviso i mesi che restano (fino a dueMonth compreso),
 * arrotondato per eccesso all'euro ma mai oltre quanto manca. 0 se raggiunto o scaduto.
 */
export function suggestedQuota(goal: Pick<Goal, 'target' | 'saved' | 'dueMonth'>, period: PeriodId): Cents {
  const left = missing(goal);
  const months = monthsLeft(goal.dueMonth, period);
  if (left === 0 || months < 1) return 0;
  return Math.min(left, Math.ceil(left / months / 100) * 100);
}

export type GoalStatus =
  | { kind: 'reached' }
  | { kind: 'overdue' }
  /** `quota` al mese dal mese dopo quello aperto fino a dueMonth */
  | { kind: 'saving'; quota: Cents; months: number };

/** Stato con `current` = il mese aperto (null se nessuno: si guarda il mese di oggi). */
export function goalStatus(goal: Pick<Goal, 'target' | 'saved' | 'dueMonth'>, current: PeriodId): GoalStatus {
  if (goal.saved >= goal.target) return { kind: 'reached' };
  if (current > goal.dueMonth) return { kind: 'overdue' };
  const next = nextMonthId(current);
  const months = monthsLeft(goal.dueMonth, next);
  // scade proprio nel mese aperto: quello che manca va messo adesso
  if (months < 1) return { kind: 'saving', quota: missing(goal), months: 0 };
  return { kind: 'saving', quota: suggestedQuota(goal, next), months };
}

/** Avanzamento 0…1 per la barra. */
export function goalProgress(goal: Pick<Goal, 'target' | 'saved'>): number {
  if (goal.target <= 0) return 1;
  return Math.min(1, Math.max(0, goal.saved / goal.target));
}

export type GoalMoveError = 'invalidAmount' | 'notEnoughFree' | 'notEnoughSaved';

/** Aggiungi (da Risparmi liberi) o togli (torna libero): il nuovo `saved`, o l'errore. */
export function moveGoalMoney(
  goal: Pick<Goal, 'saved'>,
  amount: Cents,
  direction: 'add' | 'remove',
  free: Cents,
): { saved: Cents } | { error: GoalMoveError } {
  if (!Number.isInteger(amount) || amount <= 0) return { error: 'invalidAmount' };
  if (direction === 'add') {
    if (amount > free) return { error: 'notEnoughFree' };
    return { saved: goal.saved + amount };
  }
  if (amount > goal.saved) return { error: 'notEnoughSaved' };
  return { saved: goal.saved - amount };
}

/**
 * "L'ho comprato" a `price`: Risparmi scende di `price`; quello che supera `saved` esce dai liberi,
 * quello che avanza torna libero. `fromFree` = la parte presa dai Risparmi liberi (0 se è costato meno).
 */
export function planPurchase(goal: Pick<Goal, 'saved'>, price: Cents): { savingsDelta: Cents; fromFree: Cents; backToFree: Cents } {
  return {
    savingsDelta: -price,
    fromFree: Math.max(0, price - goal.saved),
    backToFree: Math.max(0, goal.saved - price),
  };
}

export type GoalInputError = 'name' | 'target' | 'dueMonth';

/** Controlli di un obiettivo nuovo o modificato. `firstMonth` = il primo mese che si può scegliere. */
export function validateGoal(input: { name: string; target: Cents | null; dueMonth: PeriodId }, firstMonth: PeriodId): GoalInputError | null {
  if (input.name.trim() === '') return 'name';
  if (input.target === null || !Number.isInteger(input.target) || input.target <= 0) return 'target';
  if (!/^\d{4}-\d{2}$/.test(input.dueMonth) || input.dueMonth < firstMonth) return 'dueMonth';
  return null;
}

/**
 * Prenotazioni a "Inizia il mese" (quote) e alla chiusura (avanzi): controlla che siano importi validi
 * e che gli avanzi non superino quello che va a Risparmi. Restituisce il `saved` nuovo di ogni obiettivo.
 */
export function applyGoalReservations(
  goals: readonly Pick<Goal, 'id' | 'saved' | 'doneAt'>[],
  quotas: Readonly<Record<string, Cents>>,
  leftovers: Readonly<Record<string, Cents>>,
  leftoverToSavings: Cents,
): Record<string, Cents> {
  const all = [...Object.values(quotas), ...Object.values(leftovers)];
  if (all.some((v) => !Number.isInteger(v) || v < 0)) throw new Error('Importo di un obiettivo non valido');
  const fromLeftovers = Object.values(leftovers).reduce((s, v) => s + v, 0);
  if (fromLeftovers > Math.max(0, leftoverToSavings)) throw new Error('Agli obiettivi più di quanto va a Risparmi');
  const next: Record<string, Cents> = {};
  for (const g of goals) {
    if (g.doneAt !== null) continue;
    const add = (quotas[g.id] ?? 0) + (leftovers[g.id] ?? 0);
    if (add > 0) next[g.id] = g.saved + add;
  }
  return next;
}

/** Importi per obiettivo nell'indirizzo (dalla chiusura a "Inizia il mese"): { a: 1000, b: 500 } ⇄ "a:1000,b:500". Gli zeri non si scrivono. */
export function encodeGoalAmounts(amounts: Readonly<Record<string, Cents>>): string {
  return Object.entries(amounts).filter(([, v]) => v > 0).map(([id, v]) => `${id}:${v}`).join(',');
}

export function parseGoalAmounts(text: string | null): Record<string, Cents> {
  const out: Record<string, Cents> = {};
  for (const part of (text ?? '').split(',')) {
    const m = /^([\w-]+):(\d{1,9})$/.exec(part);
    if (m && Number(m[2]) > 0) out[m[1]!] = Number(m[2]);
  }
  return out;
}
