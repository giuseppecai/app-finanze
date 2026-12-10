import { describe, expect, it } from 'vitest';
import { bulletScale, estimatePace } from '../stats';

describe('Storico Viola · ritmo della stima e barre a scala comune', () => {
  it('ritmo: stima × giorno / giorni (giorno 24 di 31, stima € 700 → € 541,94)', () => {
    expect(estimatePace(44850, 70000, 24, 31)).toEqual({ pace: 54194, gap: 44850 - 54194 });
  });
  it('binari sulla stessa scala; lo speso oltre la stima allunga il binario', () => {
    const m = bulletScale([{ envelopeId: 'v', put: 20000, spent: 13100 }, { envelopeId: 's', put: 5000, spent: 5800 }]);
    expect(m.get('v')).toEqual({ track: 1, fill: 0.655, mark: 1 });
    expect(m.get('s')).toEqual({ track: 0.29, fill: 0.29, mark: 0.25 });
  });
});
