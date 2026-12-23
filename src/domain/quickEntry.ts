// R37 · "aperitivo 12,50": legge importo e nome, e propone la busta dalle spese passate.
import { normalizeText } from './insights';
import { KEYPAD_MAX_CENTS, parseEuro } from './money';
import type { Cents, Envelope, Transaction } from './types';

export interface QuickEntry {
  /** null se manca un importo valido */
  amount: Cents | null;
  note: string;
}

/** Importo intero come si scrive in Italia: 12 · 12,5 · 12.50 · 1.200 · 1.200,50. Mai "7up" o "1.2.3". */
const AMOUNT = /^(\d{1,3}(\.\d{3})+(,\d{1,2})?|\d+([.,]\d{1,2})?)$/;

/**
 * L'importo è quello con €, se c'è; altrimenti l'ultima parola, poi la prima, poi l'ultimo numero.
 * Il resto è la nota.
 */
export function readQuickEntry(text: string): QuickEntry {
  const words = text
    .replace(/€\s*(?=\d)/g, ' €')
    .replace(/(\d)\s*(?:€|euro|eur)(?!\p{L})/giu, '$1€ ')
    .split(/\s+/)
    .filter(Boolean);
  const amounts = words.map((w) => {
    const bare = w.replace(/€/g, '').replace(/[.,;:]+$/, '');
    const cents = AMOUNT.test(bare) ? parseEuro(bare) : null;
    return cents !== null && cents > 0 && cents <= KEYPAD_MAX_CENTS ? cents : null;
  });
  const last = words.length - 1;
  let at = words.findIndex((w, i) => w.includes('€') && amounts[i] !== null);
  if (at < 0) at = amounts[last] != null ? last : amounts[0] != null ? 0 : amounts.findLastIndex((a) => a !== null);
  return { amount: at >= 0 ? amounts[at]! : null, note: words.filter((_, i) => i !== at).join(' ').trim() };
}

const wordsOf = (text: string): string[] => normalizeText(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * La busta dell'ultima spesa con lo stesso nome; poi di una che contiene le stesse parole intere
 * ("treno" ↔ "Treno Roma"); poi la busta chiamata così. "campane" non è "pane".
 */
export function guessEnvelope(
  note: string,
  txs: readonly Pick<Transaction, 'type' | 'note' | 'envelopeId' | 'date' | 'createdAt'>[],
  envelopes: readonly Pick<Envelope, 'id' | 'name' | 'shortName' | 'archived'>[],
): string | null {
  const words = wordsOf(note);
  if (words.length === 0) return null;
  const active = envelopes.filter((e) => !e.archived);
  const ids = new Set(active.map((e) => e.id));
  const key = words.join(' ');
  let best: { id: string; score: number; when: string } | null = null;
  for (const t of txs) {
    if (t.type !== 'expense' || !t.envelopeId || !ids.has(t.envelopeId)) continue;
    const past = wordsOf(t.note);
    if (past.length === 0) continue;
    const score = past.join(' ') === key ? 3 : past.every((w) => words.includes(w)) ? 2 : words.every((w) => past.includes(w)) ? 1 : 0;
    const when = `${t.date} ${t.createdAt}`;
    if (score > 0 && (!best || score > best.score || (score === best.score && when > best.when))) best = { id: t.envelopeId, score, when };
  }
  if (best) return best.id;
  return active.find((e) => [e.shortName, e.name].some((n) => wordsOf(n).join(' ') === key))?.id ?? null;
}
