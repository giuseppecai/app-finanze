// R37 · Scrivi una spesa (docs/02-regole-e-calcoli.md)
import { describe, expect, it } from 'vitest';
import { guessEnvelope, readQuickEntry } from '../quickEntry';

describe('R37 · leggere la spesa', () => {
  it.each([
    ['aperitivo 12,50', 1250, 'aperitivo'],
    ['aperitivo 12', 1200, 'aperitivo'],
    ['12 pizza 4 formaggi', 1200, 'pizza 4 formaggi'],
    ['affitto 1.200', 120000, 'affitto'],
    ['affitto 1.200,50', 120050, 'affitto'],
    ['7up 2,50', 250, '7up'],
    ['7up €2.5', 250, '7up'],
    ['treno 2 biglietti 5,60', 560, 'treno 2 biglietti'],
    ['cena 30 euro con 4 amici', 3000, 'cena con 4 amici'],
    ['cena € 30 in 4', 3000, 'cena in 4'],
    ['aperitivo 12 con Luca', 1200, 'aperitivo con Luca'],
    ['pane 3,', 300, 'pane'],
    ['12', 1200, ''],
  ])('%s', (text, amount, note) => expect(readQuickEntry(text)).toEqual({ amount, note }));

  it.each(['', 'aperitivo', '7up', 'pane 0', 'x 9999999'])('senza importo valido: "%s"', (t) => expect(readQuickEntry(t).amount).toBeNull());
});

describe('R37 · proporre la busta', () => {
  const envs = [
    { id: 'v', name: 'Vita', shortName: 'Vita', archived: false },
    { id: 's', name: 'Spesa alimentare', shortName: 'Spesa', archived: false },
    { id: 't', name: 'Trasporti', shortName: 'Trasporti', archived: false },
    { id: 'x', name: 'Vecchia', shortName: 'Vecchia', archived: true },
  ];
  const t = (note: string, envelopeId: string, date: string, type: 'expense' | 'refund' = 'expense') => ({ note, envelopeId, date, type, createdAt: date });
  const past = [t('Pane', 's', '2026-11-01'), t('Treno Roma – Capaccio', 't', '2026-11-02'), t('Caffè', 's', '2026-10-01'), t('Caffè', 'v', '2026-11-03'), t('Libro', 'x', '2026-11-04'), t('Reso', 'v', '2026-11-04', 'refund')];

  it.each([
    ['caffe', 'v'], ['pane e latte', 's'], ['treno', 't'], ['spesa', 's'],
    ['campane', null], ['libro', null], ['reso', null], ['', null],
  ])('%s → %s', (note, id) => expect(guessEnvelope(note, past, envs)).toBe(id));
});
