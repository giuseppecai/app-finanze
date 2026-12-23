// R13 · Bollette: tutte accantonate nella Pocket Bollette (mensili comprese), divisione con la coinquilina.
import { addMonthsId } from './dates';
import { savingQuota } from './saving';
import type { EnvelopeBalance } from './envelopes';
import type { Bill, Cents, LoanDirection, Period, PeriodId, PotId, Transaction } from './types';

export function isPeriodic(bill: Pick<Bill, 'frequency'>): boolean {
  return bill.frequency > 1;
}

/** Tua quota di una bolletta di importo B: tutta tua, oppure B − floor(B/2) (il centesimo dispari è tuo). */
export function myShare(amount: Cents, split: Bill['split']): Cents {
  return split === 'mine' ? amount : amount - Math.floor(amount / 2);
}

/** Parte dell'altra persona. */
export function otherShare(amount: Cents, split: Bill['split']): Cents {
  return amount - myShare(amount, split);
}

/** Tua quota prevista (sull'importo previsto). */
export function expectedShare(bill: Pick<Bill, 'estimate' | 'split'>): Cents {
  return myShare(bill.estimate, bill.split);
}

export { depositsLeft } from './saving';

/** Periodica che si accantona (default sì); false = tutta la quota nel mese in cui arriva (R15). */
export function isSaving(bill: Pick<Bill, 'frequency'> & Partial<Pick<Bill, 'saving'>>): boolean {
  return !isPeriodic(bill) || bill.saving !== false;
}

/**
 * Quota da accantonare ogni mese nella Pocket Bollette (al centesimo, per eccesso).
 * - mensili: tutta la tua quota prevista;
 * - periodiche con la prossima bolletta nota: quello che manca (quota prevista − fondo) diviso
 *   per i giroconti che restano prima di quel mese, così ci arrivi pronto;
 * - periodiche senza data: la tua quota divisa per i mesi del ciclo.
 */
export function monthlyQuota(
  bill: Pick<Bill, 'estimate' | 'split' | 'frequency'> & Partial<Pick<Bill, 'fund' | 'nextDue' | 'saving' | 'saveFrom' | 'unpaid'>>,
  nextOpening?: PeriodId,
): Cents {
  // Mensili: quello che è avanzato dal mese prima (bolletta più bassa del previsto) si sottrae.
  // R33: se ci sono mesi arretrati il fondo serve a quelli, non è un avanzo.
  if (!isPeriodic(bill)) {
    return Math.max(0, expectedShare(bill) * (1 + (bill.unpaid?.length ?? 0)) - Math.max(0, bill.fund ?? 0));
  }
  if (!nextOpening) return isSaving(bill) ? Math.ceil(expectedShare(bill) / bill.frequency) : 0;
  return savingQuota(
    {
      target: expectedShare(bill),
      fund: bill.fund ?? 0,
      due: bill.nextDue ?? null,
      saving: isSaving(bill),
      saveFrom: bill.saveFrom ?? null,
      frequency: bill.frequency,
    },
    nextOpening,
  );
}

/** Giroconto mensile → Bollette: Σ quote delle bollette attive (`nextOpening` = periodo del giroconto). */
export function billsQuotaTotal(bills: readonly Bill[], nextOpening?: PeriodId): Cents {
  return bills.reduce((s, b) => (b.active ? s + monthlyQuota(b, nextOpening) : s), 0);
}

export interface BillsTransfer {
  /** Σ quote del mese delle bollette attive */
  quota: Cents;
  /** soldi già nella Pocket che non appartengono a nessuna bolletta: si tolgono dal giroconto */
  credit: Cents;
  /** giroconto → Bollette = quota − credito (mai negativo) */
  amount: Cents;
}

/**
 * Giroconto → Bollette a inizio mese, tenendo conto di quello che c'è già nella Pocket:
 * servono 180 e ce ne sono 80 → ne metti 100. Il credito è il saldo della Pocket meno i fondi già
 * assegnati alle singole bollette (quelli delle periodiche restano lì ad accumularsi).
 */
export function billsTransfer(
  bills: readonly Bill[],
  potBalance: Cents,
  nextOpening?: PeriodId,
  /** abbonamenti accantonati nella stessa Pocket (R15): le loro quote e i loro fondi */
  subscriptions: { quota: Cents; funds: Cents } = { quota: 0, funds: 0 },
): BillsTransfer {
  const quota = billsQuotaTotal(bills, nextOpening) + subscriptions.quota;
  const assigned = bills.reduce((s, b) => s + b.fund, 0) + subscriptions.funds;
  const credit = Math.max(0, potBalance - assigned);
  return { quota, credit, amount: Math.max(0, quota - credit) };
}

/** Dopo aver registrato una periodica, la prossima arriva un ciclo dopo il periodo del pagamento. */
export function nextDueAfterPayment(bill: Pick<Bill, 'frequency'>, paidInPeriod: PeriodId): PeriodId | null {
  return isPeriodic(bill) ? addMonthsId(paidInPeriod, bill.frequency) : null;
}

export type Account = 'budget' | 'card' | 'savings' | 'bills';

export interface BillTransfer {
  from: Account;
  to: Account;
  amount: Cents;
}

export interface BillPaymentPlan {
  amount: Cents;
  myShare: Cents;
  otherShare: Cents;
  /** la tua spesa: senza busta, pagata dal fondo della bolletta (Pocket Bollette) */
  expense: { amount: Cents; envelopeId: null };
  /** prestito (lei ti deve la sua metà) o debito (le devi la tua) verso la coinquilina */
  loan: { direction: LoanDirection; amount: Cents } | null;
  /** variazione del fondo della bolletta */
  fundDelta: Cents;
  /** variazioni dei salvadanai dell'app (Risparmi le gestisce già il prestito/debito, qui solo Bollette) */
  potDeltas: Partial<Record<PotId, Cents>>;
  /** giroconti da fare su Revolut */
  transfers: BillTransfer[];
}

/**
 * Registrare una bolletta (tabella di R13): chi paga, cosa diventa spesa, prestito o debito,
 * quali salvadanai si muovono e quali giroconti fare.
 */
export function planBillPayment(bill: Bill, amount: Cents, payer: Bill['payer']): BillPaymentPlan {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Importo non valido');
  const q = myShare(amount, bill.split);
  const o = amount - q;
  const transfers: BillTransfer[] = [];
  let loan: BillPaymentPlan['loan'] = null;

  if (payer === 'me') {
    transfers.push({ from: 'bills', to: 'card', amount: q });
    if (o > 0) {
      loan = { direction: 'lent', amount: o };
      transfers.push({ from: 'savings', to: 'card', amount: o });
    }
  } else {
    // Ha pagato lei: la tua quota diventa un debito; i soldi aspettano in Risparmi.
    loan = { direction: 'borrowed', amount: q };
    transfers.push({ from: 'bills', to: 'savings', amount: q });
  }

  return {
    amount,
    myShare: q,
    otherShare: o,
    expense: { amount: q, envelopeId: null },
    loan,
    fundDelta: -q,
    potDeltas: { bills: -q },
    transfers,
  };
}

/** Stato del fondo di una bolletta rispetto alla tua quota prevista. */
export function fundStatus(bill: Pick<Bill, 'fund' | 'estimate' | 'split'>): { fund: Cents; target: Cents; missing: Cents } {
  const target = expectedShare(bill);
  return { fund: bill.fund, target, missing: bill.fund < 0 ? -bill.fund : 0 };
}

/**
 * La Pocket Bollette letta come una busta impegnata, per la Home (stesso aspetto di Rate & Abbonamenti):
 * "messo" = Σ tue quote previste delle bollette attive (quanto serve se arrivassero tutte adesso),
 * "residuo" = saldo della Pocket. La barra mostra la parte che manca (come lo speso di una busta).
 */
export function billsAsEnvelope(bills: readonly Bill[], potBalance: Cents): EnvelopeBalance {
  const target = bills.reduce((s, b) => (b.active ? s + expectedShare(b) : s), 0);
  return {
    envelope: { id: 'bills', name: 'Bollette', shortName: 'Bollette', kind: 'committed', cap: target, order: 0, archived: false },
    allocated: target,
    carryIn: 0,
    assigned: 0,
    covered: 0,
    put: target,
    spent: Math.max(0, target - potBalance),
    remaining: potBalance,
  };
}

// ── R33 · Bollette arretrate ──────────────────────────────────────────────────

type BillTx = Pick<Transaction, 'billId' | 'type' | 'periodId' | 'billPeriod'>;

/** Il mese a cui si riferisce la registrazione di una bolletta mensile. */
export function billMonthOf(tx: Pick<Transaction, 'periodId' | 'billPeriod'>): PeriodId {
  return tx.billPeriod ?? tx.periodId;
}

/** La bolletta di quel mese è già registrata? */
export function isBillRegistered(billId: string, month: PeriodId, txs: readonly BillTx[]): boolean {
  return txs.some((t) => t.billId === billId && t.type === 'expense' && billMonthOf(t) === month);
}

/** Mesi arretrati di una bolletta: solo mensili attive. */
export function unpaidMonths(bill: Pick<Bill, 'frequency' | 'active' | 'unpaid'>): PeriodId[] {
  return bill.active && !isPeriodic(bill) ? bill.unpaid ?? [] : [];
}

/** Alla chiusura di un mese le mensili attive non registrate restano da pagare. */
export function carryUnpaid(bills: readonly Bill[], txs: readonly BillTx[], closing: PeriodId): Bill[] {
  return bills.map((b) => {
    if (!b.active || isPeriodic(b) || isBillRegistered(b.id, closing, txs)) return b;
    return { ...b, unpaid: addUnpaid(b.unpaid, closing) };
  });
}

export function addUnpaid(unpaid: readonly PeriodId[] | undefined, month: PeriodId): PeriodId[] {
  return [...new Set([...(unpaid ?? []), month])].sort();
}

export interface DueBill {
  bill: Bill;
  /** mese della bolletta */
  month: PeriodId;
  /** di un mese già chiuso */
  late: boolean;
}

/** Bollette mensili da registrare: prima le arretrate (dalla più vecchia), poi quelle del mese in corso. */
export function billsToRegister(bills: readonly Bill[], periodTxs: readonly BillTx[], current: PeriodId): DueBill[] {
  const late = bills
    .flatMap((bill) => unpaidMonths(bill).map((month): DueBill => ({ bill, month, late: true })))
    .sort((a, b) => a.month.localeCompare(b.month));
  const now = bills
    .filter((b) => b.active && !isPeriodic(b) && !isBillRegistered(b.id, current, periodTxs))
    .map((bill): DueBill => ({ bill, month: current, late: false }));
  // Le periodiche attese questo mese, o prima e mai registrate.
  const periodic = bills
    .filter((b) => b.active && isPeriodic(b) && !!b.nextDue && b.nextDue <= current)
    .map((bill): DueBill => ({ bill, month: bill.nextDue!, late: bill.nextDue! < current }));
  return [...late, ...now, ...periodic];
}

/**
 * Mesi tra cui scegliere quando si registra una mensile: gli arretrati, il mese appena chiuso
 * (se la bolletta esisteva già e non risulta registrata) e quello in corso.
 */
export function billMonthChoices(
  bill: Bill,
  billTxs: readonly BillTx[],
  periods: readonly Pick<Period, 'id' | 'closedAt'>[],
  current: PeriodId,
): PeriodId[] {
  if (isPeriodic(bill)) return [current];
  const previous = periods.find((p) => p.id === addMonthsId(current, -1));
  const missed = previous?.closedAt && bill.createdAt < previous.closedAt && !isBillRegistered(bill.id, previous.id, billTxs);
  return addUnpaid(missed ? addUnpaid(bill.unpaid, previous.id) : bill.unpaid, current);
}
