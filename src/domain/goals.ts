// R27/R34 · Obiettivi: cose da comprare entro un mese. I soldi stanno nella Pocket Obiettivi, separata dai Risparmi:
// il suo saldo non si salva, è la somma degli obiettivi aperti.
import { addMonthsId, monthsBetween, nextMonthId } from './dates';
import type { ItemQuota } from './opening';
import type { Cents, Goal, PeriodId } from './types';

/** Id della Pocket Obiettivi nei movimenti, nelle quote e nei PotEvent (non esiste tra i salvadanai). */
export const GOALS_POT = 'goals';

/** R34 · Le quote degli obiettivi come una sola voce di "Inizia il mese": un giroconto verso la Pocket Obiettivi. */
export function goalsQuotaItem(goals: readonly Pick<Goal, 'id' | 'doneAt'>[], quotas: Readonly<Record<string, Cents>>, name: string): ItemQuota[] {
  const amount = goals.reduce((s, g) => (g.doneAt === null ? s + (quotas[g.id] ?? 0) : s), 0);
  return amount > 0 ? [{ item: { id: GOALS_POT, name, kind: 'pot' }, amount }] : [];
}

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

/** Saldo della Pocket Obiettivi = Σ saved degli obiettivi aperti */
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

/** R35 · Quota del mese `period` come per le spese fisse: 0 se l'obiettivo non accantona (ci metti soldi solo a mano). */
export function monthlyQuota(goal: Pick<Goal, 'target' | 'saved' | 'dueMonth' | 'saving'>, period: PeriodId): Cents {
  return goal.saving === false ? 0 : suggestedQuota(goal, period);
}

/** R35 · Il giroconto verso la Pocket Obiettivi nel mese `period`: la somma delle quote degli obiettivi aperti. */
export function monthlyTransfer(goals: readonly Pick<Goal, 'target' | 'saved' | 'dueMonth' | 'saving' | 'doneAt'>[], period: PeriodId): Cents {
  return goals.reduce((s, g) => (g.doneAt === null ? s + monthlyQuota(g, period) : s), 0);
}

export interface GoalPace {
  dueMonth: PeriodId;
  quota: Cents;
  /** mesi di anticipo rispetto alla scadenza di adesso */
  sooner: number;
}

/**
 * R35 · "Metti un po' di più": i ritmi possibili dal mese `from`. Il primo è quello di adesso, gli altri
 * anticipano la scadenza e hanno una quota più alta (a parità di quota, il mese più vicino).
 * Vuoto se non c'è un ritmo (raggiunto, scaduto, solo a mano).
 */
export function paceOptions(goal: Pick<Goal, 'target' | 'saved' | 'dueMonth' | 'saving'>, from: PeriodId): GoalPace[] {
  const quota = monthlyQuota(goal, from);
  if (quota === 0) return [];
  const months = monthsLeft(goal.dueMonth, from);
  const options: GoalPace[] = [{ dueMonth: goal.dueMonth, quota, sooner: 0 }];
  for (let sooner = 1; sooner < months; sooner++) {
    const dueMonth = addMonthsId(goal.dueMonth, -sooner);
    const option = { dueMonth, quota: suggestedQuota({ ...goal, dueMonth }, from), sooner };
    const last = options[options.length - 1]!;
    if (option.quota === last.quota) {
      if (last.sooner > 0) options[options.length - 1] = option;
    } else options.push(option);
  }
  return options;
}

export type GoalStatus =
  | { kind: 'reached' }
  | { kind: 'overdue' }
  /** non accantona: soldi solo a mano */
  | { kind: 'manual' }
  /** `quota` al mese dal mese dopo quello aperto fino a dueMonth */
  | { kind: 'saving'; quota: Cents; months: number };

/** Stato con `current` = il mese aperto (null se nessuno: si guarda il mese di oggi). */
export function goalStatus(goal: Pick<Goal, 'target' | 'saved' | 'dueMonth' | 'saving'>, current: PeriodId): GoalStatus {
  if (goal.saved >= goal.target) return { kind: 'reached' };
  if (current > goal.dueMonth) return { kind: 'overdue' };
  if (goal.saving === false) return { kind: 'manual' };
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

/** Metti o Prendi: il nuovo `saved`, o l'errore. `free` = quanto si può mettere (il saldo dei Risparmi, se vengono da lì). */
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
 * R34 · "L'ho comprato" a `price`: si paga con i soldi dell'obiettivo. Quello che avanza va nei Risparmi,
 * quello che manca lo metti dal Budget del mese.
 */
export function planPurchase(goal: Pick<Goal, 'saved'>, price: Cents): { fromGoal: Cents; toSavings: Cents; fromBudget: Cents } {
  const saved = Math.max(0, goal.saved);
  return { fromGoal: Math.min(saved, price), toSavings: Math.max(0, saved - price), fromBudget: Math.max(0, price - saved) };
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
