import { describe, expect, it } from 'vitest';
import { calendarWeeks, heatLevel, monthStats, spentByDay, spentSplit } from '../monthView';
import type { Transaction } from '../types';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36), periodId: '2026-11', type: 'expense', amount: 1000, date: '2026-11-03', envelopeId: 'v',
  potId: null, note: '', card: 'quotidiano', source: 'manual', recurringId: null, personId: null, loanAllocations: null, billId: null,
  createdAt: '2026-11-03T10:00:00Z', ...p,
} as Transaction);

describe('Movimenti · calendario e riquadri', () => {
  it('livelli: 0 senza spese, poi quattro gradini sul giorno più caro', () => {
    expect(heatLevel(0, 7000)).toBe(0);
    expect(heatLevel(1000, 7000)).toBe(1);
    expect(heatLevel(3500, 7000)).toBe(2);
    expect(heatLevel(5000, 7000)).toBe(3);
    expect(heatLevel(7000, 7000)).toBe(4);
  });

  it('il calendario parte da lunedì: 27 ottobre 2026 è un martedì', () => {
    const weeks = calendarWeeks('2026-10-27', '2026-11-26', new Map(), '2026-11-19');
    expect(weeks[0]![0]).toEqual({ kind: 'blank' });
    expect(weeks[0]![1]).toMatchObject({ kind: 'day', day: 27 });
    const days = weeks.flat().filter((c) => c.kind === 'day');
    expect(days).toHaveLength(31);
    expect(days.find((c) => c.kind === 'day' && c.today)).toMatchObject({ day: 19 });
    expect(days.filter((c) => c.kind === 'day' && c.future)).toHaveLength(7);
  });

  it('speso del giorno e filtro per busta', () => {
    const txs = [tx({ amount: 2200 }), tx({ amount: 2400, envelopeId: 's' }), tx({ type: 'refund', amount: 500 })];
    expect(spentByDay(txs).get('2026-11-03')).toBe(4600);
    expect(spentByDay(txs, 's').get('2026-11-03')).toBe(2400);
  });

  it('al giorno, d’impulso, automatici', () => {
    const txs = [
      tx({ amount: 4000, impulse: true }),
      tx({ amount: 6000 }),
      tx({ amount: 850, source: 'recurring' }),
    ];
    const s = monthStats(txs, '2026-11-01', '2026-11-30', '2026-11-10');
    expect(s.perDay).toBe(1085); // 108,50 / 10 giorni
    expect(s.impulse).toEqual({ total: 4000, count: 1, share: 4000 / 10850 });
    expect(s.auto).toEqual({ total: 850, count: 1 });
  });

  it('speso per busta, rimborsi tolti', () => {
    const txs = [tx({ amount: 3000 }), tx({ type: 'refund', amount: 500 }), tx({ envelopeId: 's', amount: 100 })];
    expect(spentSplit(['v', 's', 'x'], txs)).toEqual([{ id: 'v', spent: 2500 }, { id: 's', spent: 100 }, { id: 'x', spent: 0 }]);
  });
});
