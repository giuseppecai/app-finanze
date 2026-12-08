// R3 · Residuo delle buste, "Puoi ancora spendere", colore delle barre.
import type { Cents, Envelope, EnvelopeKind, Period, Transaction } from './types';

export interface EnvelopeBalance {
  envelope: Envelope;
  /** tetto fotografato all'inizio del periodo */
  allocated: Cents;
  /** avanzo portato dal mese prima (solo opzione "Lascia nel Budget del mese"), anche negativo */
  carryIn: Cents;
  /** R26: soldi "da assegnare" messi nella busta durante il mese */
  assigned: Cents;
  /** R28: soldi presi dai Risparmi per coprire la busta durante il mese */
  covered: Cents;
  /** messo = tetto + riportato + assegnati nel mese */
  put: Cents;
  /** spese − rimborsi */
  spent: Cents;
  /** residuo = messo − speso */
  remaining: Cents;
}

export type BarState = 'over' | 'empty' | 'low' | 'committed' | 'ok';

/** Soldi messi in una busta durante il mese, oltre al tetto e al riporto (R26 assegnati, R28 coperti). */
export type PeriodExtras = Partial<Pick<Period, 'assigned' | 'covered'>>;

/** assegnati + coperti da Risparmi per una busta nel mese */
export function extraIn(period: PeriodExtras, envelopeId: string): Cents {
  return (period.assigned?.[envelopeId] ?? 0) + (period.covered?.[envelopeId] ?? 0);
}

type PeriodAmounts = Pick<Period, 'allocations' | 'carryIn' | 'unassigned'> & PeriodExtras;

/** Spese − rimborsi di una busta tra i movimenti dati. */
export function netSpent(envelopeId: string, txs: readonly Transaction[]): Cents {
  let spent = 0;
  for (const tx of txs) {
    if (tx.envelopeId !== envelopeId) continue;
    if (tx.type === 'expense') spent += tx.amount;
    else if (tx.type === 'refund') spent -= tx.amount;
  }
  return spent;
}

/** Buste visibili nel periodo: quelle con un tetto fotografato e quelle non archiviate, in ordine. */
export function envelopesForPeriod(
  envelopes: readonly Envelope[],
  period: Pick<Period, 'allocations' | 'carryIn'> & PeriodExtras,
): Envelope[] {
  return envelopes
    .filter((e) => !e.archived || e.id in period.allocations || e.id in period.carryIn || extraIn(period, e.id) !== 0)
    .slice()
    .sort((a, b) => a.order - b.order);
}

/** residuo(busta) = tetto + riportato + assegnati nel mese − Σ spese + Σ rimborsi. `txs` = movimenti del periodo. */
export function envelopeBalances(
  envelopes: readonly Envelope[],
  period: PeriodAmounts,
  txs: readonly Transaction[],
): EnvelopeBalance[] {
  return envelopesForPeriod(envelopes, period).map((envelope) => {
    const allocated = period.allocations[envelope.id] ?? 0;
    const carryIn = period.carryIn[envelope.id] ?? 0;
    const assigned = period.assigned?.[envelope.id] ?? 0;
    const covered = period.covered?.[envelope.id] ?? 0;
    const put = allocated + carryIn + assigned + covered;
    const spent = netSpent(envelope.id, txs);
    return { envelope, allocated, carryIn, assigned, covered, put, spent, remaining: put - spent };
  });
}

/** Σ dei soldi "da assegnare" già messi nelle buste in questo mese (R26). */
export function assignedTotal(period: Partial<Pick<Period, 'assigned'>>): Cents {
  return Object.values(period.assigned ?? {}).reduce((s, v) => s + v, 0);
}

/**
 * "Da assegnare": quota iniziale del periodo (opzione Metà e metà) + entrate registrate − quanto già
 * messo nelle buste (R26). Può diventare negativo se si cancella un'entrata già assegnata.
 */
export function unassignedAmount(period: PeriodAmounts, txs: readonly Transaction[]): Cents {
  const base = txs.reduce((sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum), period.unassigned);
  return base - assignedTotal(period);
}

export type AssignError = 'invalidAmount' | 'tooMuch' | 'unknownEnvelope';

/**
 * R26 · Mette `amount` dei soldi "da assegnare" nella busta `envelopeId`, solo per questo mese.
 * Il tetto della busta non cambia: cresce "messo" e quindi il residuo. "Puoi ancora spendere" resta
 * uguale (i soldi passano da "da assegnare" a una busta), "da assegnare" cala di `amount`.
 */
export function assignToEnvelope(
  period: PeriodAmounts,
  txs: readonly Transaction[],
  envelopes: readonly Envelope[],
  envelopeId: string,
  amount: Cents,
): { assigned: Record<string, Cents> } | { error: AssignError } {
  if (!Number.isInteger(amount) || amount <= 0) return { error: 'invalidAmount' };
  if (!envelopesForPeriod(envelopes, period).some((e) => e.id === envelopeId && !e.archived)) return { error: 'unknownEnvelope' };
  if (amount > unassignedAmount(period, txs)) return { error: 'tooMuch' };
  const assigned = { ...(period.assigned ?? {}) };
  assigned[envelopeId] = (assigned[envelopeId] ?? 0) + amount;
  return { assigned };
}

function sumRemaining(balances: readonly EnvelopeBalance[], kind?: EnvelopeKind): Cents {
  return balances.reduce((s, b) => (kind && b.envelope.kind !== kind ? s : s + b.remaining), 0);
}

export interface PeriodSummary {
  balances: EnvelopeBalance[];
  unassigned: Cents;
  /** Puoi ancora spendere = Σ residui delle buste da spendere + da assegnare (i negativi riducono) */
  spendable: Cents;
  /** Impegnate · rimasti */
  committedRemaining: Cents;
  /** Σ residui di tutte le buste */
  envelopesTotal: Cents;
}

export function summarizePeriod(
  envelopes: readonly Envelope[],
  period: PeriodAmounts,
  txs: readonly Transaction[],
): PeriodSummary {
  const balances = envelopeBalances(envelopes, period, txs);
  const unassigned = unassignedAmount(period, txs);
  return {
    balances,
    unassigned,
    spendable: sumRemaining(balances, 'spendable') + unassigned,
    committedRemaining: sumRemaining(balances, 'committed'),
    envelopesTotal: sumRemaining(balances),
  };
}

/**
 * Colore della barra. Sforata → arancione; residuo esattamente zero → grigio chiaro (busta svuotata);
 * impegnata → grigio (si scala da sola, l'ambra sarebbe quasi sempre accesa); sotto il 20% di quanto
 * messo → ambra; altrimenti accento.
 */
export function barState(balance: Pick<EnvelopeBalance, 'remaining' | 'put'> & { envelope: Pick<Envelope, 'kind'> }): BarState {
  if (balance.remaining < 0) return 'over';
  if (balance.remaining === 0 && balance.put > 0) return 'empty';
  if (balance.envelope.kind === 'committed') return 'committed';
  if (balance.put > 0 && balance.remaining * 5 < balance.put) return 'low';
  if (balance.put <= 0) return 'low';
  return 'ok';
}

/**
 * Larghezza della barra: quanto RESTA, residuo / messo tra 0 e 1. Si svuota spendendo, come un
 * serbatoio. Una busta sforata ha la barra piena (tutta arancione, vedi barState).
 */
export function barFill(balance: Pick<EnvelopeBalance, 'remaining' | 'put'>): number {
  if (balance.remaining < 0) return 1;
  if (balance.put <= 0) return 0;
  return Math.max(0, Math.min(1, balance.remaining / balance.put));
}

// ── R28 · Copri da Risparmi ──────────────────────────────────────────────────

export type CoverError = 'invalidAmount' | 'unknownEnvelope';

/** Quanto manca nelle buste sforate (Σ dei residui negativi delle buste da spendere), come numero positivo. */
export function overTotal(balances: readonly Pick<EnvelopeBalance, 'remaining' | 'envelope'>[]): Cents {
  return balances.reduce((s, b) => (b.envelope.kind === 'spendable' && b.remaining < 0 ? s - b.remaining : s), 0);
}

/** La busta da proporre: la più sforata (null se nessuna lo è). */
export function mostOver<B extends Pick<EnvelopeBalance, 'remaining' | 'envelope'>>(balances: readonly B[]): B | null {
  return balances.reduce<B | null>((worst, b) => (b.remaining < 0 && !b.envelope.archived && (!worst || b.remaining < worst.remaining) ? b : worst), null);
}

/**
 * R28 · Prende `amount` dai Risparmi e lo mette nella busta `envelopeId`, solo per questo mese.
 * Il tetto non cambia e "da assegnare" nemmeno: cresce "messo" della busta, Risparmi scende di `amount`.
 */
export function coverFromSavings(
  period: PeriodAmounts,
  envelopes: readonly Envelope[],
  envelopeId: string,
  amount: Cents,
): { covered: Record<string, Cents>; savingsDelta: Cents } | { error: CoverError } {
  if (!Number.isInteger(amount) || amount <= 0) return { error: 'invalidAmount' };
  if (!envelopesForPeriod(envelopes, period).some((e) => e.id === envelopeId && !e.archived)) return { error: 'unknownEnvelope' };
  const covered = { ...(period.covered ?? {}) };
  covered[envelopeId] = (covered[envelopeId] ?? 0) + amount;
  return { covered, savingsDelta: -amount };
}
