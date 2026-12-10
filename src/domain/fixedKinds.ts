// R32 · Spese fisse per tipo: Inevitabili, Rate, Abbonamenti.
import { expectedShare } from './bills';
import { addMonthsId, clampedDate } from './dates';
import { frequencyOf, isChargeMonth } from './recurring';
import type { Bill, Cents, FixedKind, ISODate, MonthlyItem, Recurring } from './types';

export const FIXED_KINDS: readonly FixedKind[] = ['essential', 'installment', 'subscription'];

const INSTALLMENT_WORDS = ['rata', 'rate ', 'finanziament', 'fire emblem'];
const ESSENTIAL_WORDS = ['mobile', 'telefon', 'sim', 'metro', 'atac', 'treno', 'bus', 'assicuraz', 'luce', 'gas', 'acqua', 'internet', 'wifi', 'fibra', 'affitto', 'condominio'];

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Il tipo indovinato dal nome (R32). */
export function guessRecurringKind(name: string): FixedKind {
  const n = `${normalize(name)} `;
  if (INSTALLMENT_WORDS.some((w) => n.includes(w))) return 'installment';
  if (ESSENTIAL_WORDS.some((w) => n.includes(w))) return 'essential';
  return 'subscription';
}

/** Il tipo di un abbonamento: quello scelto, altrimenti quello indovinato dal nome. */
export function kindOf(recurring: Pick<Recurring, 'name'> & Partial<Pick<Recurring, 'kind'>>): FixedKind {
  return recurring.kind ?? guessRecurringKind(recurring.name);
}

/** Rate mancanti: addebiti con data ≥ oggi fino all'ultima rata compresa (null senza ultima rata). */
export function remainingInstallments(recurring: Pick<Recurring, 'dayOfMonth' | 'frequency' | 'anchorMonth' | 'lastDue'>, today: ISODate): number | null {
  if (!recurring.lastDue) return null;
  let n = 0;
  for (let month = today.slice(0, 7); month <= recurring.lastDue; month = addMonthsId(month, 1)) {
    if (!isChargeMonth(recurring, month)) continue;
    const [y, m] = month.split('-').map(Number) as [number, number];
    if (clampedDate(y, m, recurring.dayOfMonth) >= today) n++;
  }
  return n;
}

export interface FixedEntry {
  id: string;
  name: string;
  kind: FixedKind;
  source: 'recurring' | 'bill' | 'payment';
  /** costo di un anno (rate: fino all'ultima, al massimo 12) */
  yearly: number;
  /** costo di un mese normale (rate finite: 0) */
  monthly: number;
  /** rate: rate mancanti e quanto manca */
  remaining: number | null;
  left: Cents | null;
}

export interface FixedGroup {
  kind: FixedKind;
  yearly: number;
  monthly: Cents;
  entries: FixedEntry[];
}

/** R32 · Le spese fisse attive divise per tipo, con il costo di un anno e al mese. */
export function fixedByKind(
  recurrings: readonly Recurring[],
  bills: readonly Bill[],
  items: readonly Pick<MonthlyItem, 'id' | 'name' | 'kind' | 'amount' | 'archived'>[],
  today: ISODate,
): Record<FixedKind, FixedGroup> {
  const entries: FixedEntry[] = [
    ...recurrings.filter((r) => r.active).map((r): FixedEntry => {
      const kind = kindOf(r);
      const remaining = kind === 'installment' ? remainingInstallments(r, today) : null;
      const perYear = (r.amount * 12) / frequencyOf(r);
      return {
        id: r.id, name: r.name, kind, source: 'recurring',
        yearly: remaining === null ? perYear : r.amount * Math.min(12, remaining),
        monthly: remaining === 0 ? 0 : perYear / 12,
        remaining, left: remaining === null ? null : remaining * r.amount,
      };
    }),
    ...bills.filter((b) => b.active).map((b): FixedEntry => ({
      id: b.id, name: b.name, kind: 'essential', source: 'bill', yearly: (expectedShare(b) * 12) / b.frequency, monthly: expectedShare(b) / b.frequency, remaining: null, left: null,
    })),
    ...items.filter((i) => i.kind === 'payment' && !i.archived).map((i): FixedEntry => ({
      id: i.id, name: i.name, kind: 'essential', source: 'payment', yearly: i.amount * 12, monthly: i.amount, remaining: null, left: null,
    })),
  ];
  const group = (kind: FixedKind): FixedGroup => {
    const list = entries.filter((e) => e.kind === kind).sort((a, b) => b.yearly - a.yearly || a.name.localeCompare(b.name, 'it'));
    const yearly = list.reduce((s, e) => s + e.yearly, 0);
    return { kind, yearly, monthly: Math.round(list.reduce((s, e) => s + e.monthly, 0)), entries: list };
  };
  return { essential: group('essential'), installment: group('installment'), subscription: group('subscription') };
}
