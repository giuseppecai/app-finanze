// R1 · Soldi e formattazione. Tutto in centesimi interi, niente float.
import type { Cents } from './types';

const MINUS = '−'; // segno meno tipografico
/** spazio non separabile: "€ 8" e "− € 8" non vanno mai a capo */
const NBSP = ' ';

export interface FormatEuroOptions {
  /** 'auto': niente decimali se i centesimi sono zero (liste). 'always': sempre 2 decimali (tastierino, confronto). */
  decimals?: 'auto' | 'always';
  /** 'always': anche i positivi hanno il segno ("+ € 1,12"). */
  sign?: 'auto' | 'always';
}

function groupThousands(n: number): string {
  // Raggruppamento manuale: Intl in it-IT non raggruppa i numeri a 4 cifre ("1240").
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** `€ 12,40`, `€ 1.240`, `− € 8`, `+ € 1,12` (con spazi non separabili) */
export function formatEuro(cents: Cents, options: FormatEuroOptions = {}): string {
  if (!Number.isInteger(cents)) throw new Error(`Importo non intero in centesimi: ${cents}`);
  const { decimals = 'auto', sign = 'auto' } = options;
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const rest = abs % 100;
  let body = `€${NBSP}${groupThousands(euros)}`;
  if (decimals === 'always' || rest !== 0) body += `,${String(rest).padStart(2, '0')}`;
  if (cents < 0) return `${MINUS}${NBSP}${body}`;
  if (sign === 'always' && cents > 0) return `+${NBSP}${body}`;
  return body;
}

/** Importo da mettere in un campo di testo modificabile: "12,40", "-8,00" (niente simbolo, sempre 2 decimali). */
export function amountText(cents: Cents): string {
  const abs = Math.abs(cents);
  const body = `${groupThousands(Math.floor(abs / 100))},${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `-${body}` : body;
}

/**
 * Legge un importo scritto a mano ("12,40", "1.240,50", "12.4", "€ 8") → centesimi.
 * Restituisce null se non è un importo valido. Accetta solo valori ≥ 0.
 */
export function parseEuro(input: string): Cents | null {
  let s = input.replace(/€/g, '').replace(/\s/g, '');
  if (s === '') return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else {
    // Solo punti: "12.40" o "12.4" è un decimale, "1.240" sono migliaia.
    const parts = s.split('.');
    const last = parts[parts.length - 1] ?? '';
    if (parts.length === 2 && last.length >= 1 && last.length <= 2) {
      // decimale: lascia così
    } else {
      s = s.replace(/\./g, '');
    }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [intPart = '0', decPart = ''] = s.split('.');
  return Number(intPart) * 100 + Number(decPart.padEnd(2, '0'));
}

// ── R1 · Tastierino (come Revolut) ──────────────────────────────────────────
// Si digitano euro interi; i decimali solo dopo la virgola: 5, 0, 0, 0 → € 5.000; 1, 2, ",", 5 → € 12,50.
// Lo stato è il testo digitato ("12", "12,", "12,5"), così si vede la virgola appena premuta.

/** Cifre massime della parte intera (fino a € 999.999). */
export const KEYPAD_MAX_INT_DIGITS = 6;

/** Massimo per un importo arrivato già in centesimi (parametro `importo`, scorciatoie): € 999.999,99. */
export const KEYPAD_MAX_CENTS = 99_999_999;

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',';

/**
 * Un tasto premuto. Senza virgola le cifre si accodano agli euro (lo zero iniziale non si ripete);
 * la virgola si mette una volta sola (da vuoto diventa "0,"), poi al massimo 2 decimali.
 * I tasti oltre il massimo vengono ignorati.
 */
export function keypadType(text: string, key: KeypadKey): string {
  const comma = text.indexOf(',');
  if (key === ',') {
    if (comma >= 0) return text;
    return (text === '' ? '0' : text) + ',';
  }
  if (comma >= 0) return text.length - comma - 1 >= 2 ? text : text + key;
  if (text === '0') return key;
  if (text.length >= KEYPAD_MAX_INT_DIGITS) return text;
  if (text === '' && key === '0') return '0';
  return text + key;
}

/** Tasto cancella: toglie l'ultimo carattere (cifra o virgola). */
export function keypadDelete(text: string): string {
  return text.slice(0, -1);
}

/** Centesimi del testo digitato: "12" → 1200, "12," → 1200, "12,5" → 1250, "0,05" → 5, "" → 0. */
export function keypadCents(text: string): Cents {
  const [euros = '', dec = ''] = text.split(',');
  return Number(euros || '0') * 100 + Number(dec.padEnd(2, '0').slice(0, 2));
}

/** Testo di partenza per un importo già pronto (modifica, Confronta): 1200 → "12", 1240 → "12,40", 0 → "". */
export function keypadText(cents: Cents): string {
  if (cents <= 0) return '';
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(euros) : `${euros},${String(rest).padStart(2, '0')}`;
}

/** Come si vede sopra il tastierino, senza "€": migliaia col punto, quello che hai digitato dopo la virgola. "" → "0". */
export function keypadDisplay(text: string): string {
  if (text === '') return '0';
  const [euros = '0', ...rest] = text.split(',');
  const grouped = groupThousands(Number(euros || '0'));
  return rest.length > 0 ? `${grouped},${rest[0]}` : grouped;
}

/** Stepper "agganciato" al passo: da € 140,49 il + porta a € 145 e il − a € 140; da € 140 a 145 / 135. */
export function stepCents(value: Cents, step: Cents, direction: 1 | -1): Cents {
  const rest = ((value % step) + step) % step;
  if (rest === 0) return value + direction * step;
  return direction === 1 ? value + (step - rest) : value - rest;
}

/** R29 · Euro interi fuori dai movimenti: € 167,58 → "€ 168" (½ in su, anche per i negativi: − € 107,58 → "− € 108"). */
export function formatEuroWhole(cents: Cents, options: Omit<FormatEuroOptions, 'decimals'> = {}): string {
  const whole = Math.sign(cents) * Math.round(Math.abs(cents) / 100) * 100;
  return formatEuro(whole === 0 ? 0 : whole, options);
}
