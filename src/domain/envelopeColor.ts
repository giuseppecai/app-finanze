// Redesign "Viola" · colore della busta. Tavolozza fissa di 10 colori (token --pal-*): ogni busta
// ne ha uno, scelto nel pannello della busta in Imposta. Senza scelta: predefinito per nome,
// altrimenti il primo colore non ancora usato (con più di 10 buste i colori si ripetono).
import type { Envelope } from './types';

export const ENVELOPE_COLORS = [
  { id: 'viola', name: 'Viola' },
  { id: 'lilla', name: 'Lilla' },
  { id: 'blu', name: 'Blu' },
  { id: 'azzurro', name: 'Azzurro' },
  { id: 'verde-acqua', name: 'Verde acqua' },
  { id: 'salvia', name: 'Salvia' },
  { id: 'rosa', name: 'Rosa' },
  { id: 'prugna', name: 'Prugna' },
  { id: 'ocra', name: 'Ocra' },
  { id: 'grafite', name: 'Grafite' },
] as const;

export type EnvelopeColor = (typeof ENVELOPE_COLORS)[number]['id'];

const IDS = new Set<string>(ENVELOPE_COLORS.map((c) => c.id));

export function isEnvelopeColor(x: unknown): x is EnvelopeColor {
  return typeof x === 'string' && IDS.has(x);
}

/** Colori predefiniti per nome (Vita Viola, Rate Grafite, Casa Blu, Trasporti Verde acqua, Spesa Rosa, Shopping Ocra). */
export function defaultColorByName(name: string): EnvelopeColor | null {
  const n = name.toLowerCase();
  if (/\bvita\b/.test(n)) return 'viola';
  if (/\brate\b|abbonament/.test(n)) return 'grafite';
  if (/\bcasa\b/.test(n)) return 'blu';
  if (/trasport/.test(n)) return 'verde-acqua';
  if (/\bspesa\b/.test(n)) return 'rosa';
  if (/shopping/.test(n)) return 'ocra';
  return null;
}

type Colorable = Pick<Envelope, 'id' | 'name' | 'order'> & { color?: string };

/**
 * Colore di ogni busta (id → colore). Prima quelli scelti, poi i predefiniti per nome (se liberi),
 * poi il primo colore libero, nell'ordine delle buste.
 */
export function envelopeColors(envelopes: readonly Colorable[]): Map<string, EnvelopeColor> {
  const out = new Map<string, EnvelopeColor>();
  const used = new Set<EnvelopeColor>();
  const sorted = [...envelopes].sort((a, b) => a.order - b.order);
  for (const e of sorted) {
    if (isEnvelopeColor(e.color)) { out.set(e.id, e.color); used.add(e.color); }
  }
  for (const e of sorted) {
    if (out.has(e.id)) continue;
    const d = defaultColorByName(e.name);
    if (!d || used.has(d)) continue;
    out.set(e.id, d); used.add(d);
    // Rate prima era Lilla: il suo posto resta occupato, così le altre buste non cambiano colore.
    if (d === 'grafite') used.add('lilla');
  }
  for (const e of sorted) {
    if (out.has(e.id)) continue;
    let free = ENVELOPE_COLORS.find((c) => !used.has(c.id))?.id;
    if (!free) { used.clear(); free = ENVELOPE_COLORS[0].id; }
    out.set(e.id, free); used.add(free);
  }
  return out;
}

export function colorName(c: EnvelopeColor): string {
  return ENVELOPE_COLORS.find((x) => x.id === c)?.name ?? c;
}

/** Le tre variabili CSS che ogni componente di una busta usa (--busta, --busta-soft, --busta-text). */
export function colorVars(c: EnvelopeColor | undefined): Record<string, string> {
  if (!c) return {};
  return { '--busta': `var(--pal-${c})`, '--busta-soft': `var(--pal-${c}-soft)`, '--busta-text': `var(--pal-${c}-text)` };
}
