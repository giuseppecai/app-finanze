import { describe, expect, it } from 'vitest';
import { defaultColorByName, envelopeColors } from '../envelopeColor';

const env = (id: string, name: string, order: number, color?: string) => ({ id, name, order, color });

describe('colore della busta', () => {
  it('predefiniti per nome', () => {
    expect(defaultColorByName('Vita')).toBe('viola');
    expect(defaultColorByName('Rate & Abbonamenti')).toBe('grafite');
    expect(defaultColorByName('Casa & Servizi')).toBe('blu');
    expect(defaultColorByName('Trasporti')).toBe('verde-acqua');
    expect(defaultColorByName('Spesa alimentare')).toBe('rosa');
    expect(defaultColorByName('Shopping')).toBe('ocra');
    expect(defaultColorByName('Regali e imprevisti')).toBeNull();
  });

  it('una busta senza predefinito prende il primo colore libero', () => {
    const m = envelopeColors([env('t', 'Trasporti', 0), env('v', 'Vita', 1), env('r', 'Regali e imprevisti', 2)]);
    expect(m.get('t')).toBe('verde-acqua');
    expect(m.get('v')).toBe('viola');
    expect(m.get('r')).toBe('lilla');
  });

  it('Rate è grafite, ma il lilla che aveva prima non passa alle altre buste', () => {
    const m = envelopeColors([env('v', 'Vita', 0), env('r', 'Rate', 1), env('c', 'Casa', 2), env('g', 'Regali', 3)]);
    expect(m.get('r')).toBe('grafite');
    expect(m.get('g')).toBe('azzurro');
    expect(envelopeColors([env('r', 'Rate', 0, 'lilla')]).get('r')).toBe('lilla');
  });

  it('il colore scelto vince e toglie il predefinito a chi viene dopo', () => {
    const m = envelopeColors([env('a', 'Altro', 0, 'viola'), env('v', 'Vita', 1)]);
    expect(m.get('a')).toBe('viola');
    expect(m.get('v')).toBe('lilla');
  });

  it('oltre 10 buste i colori si ripetono', () => {
    const list = Array.from({ length: 12 }, (_, i) => env(String(i), `X${i}`, i));
    const m = envelopeColors(list);
    expect(m.get('10')).toBe('viola');
    expect(m.get('11')).toBe('lilla');
  });
});
