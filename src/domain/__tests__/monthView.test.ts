import { describe, expect, it } from 'vitest';
import { calendarWeeks, heatLevel, monthStats, spentByDay, spentSplit, dearestDay, monthMood, weekWith } from '../monthView';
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

describe('Movimenti: la settimana aperta', () => {
  const weeks = calendarWeeks('2026-10-27', '2026-11-26', new Map(), '2026-11-19');
  const days = (w: ReturnType<typeof weekWith>) => w.map((c) => (c.kind === 'day' ? c.day : null));
  it('19 novembre → da lunedì 16 a domenica 22', () => {
    expect(days(weekWith(weeks, '2026-11-19'))).toEqual([16, 17, 18, 19, 20, 21, 22]);
  });
  it('una data fuori dal mese → l’ultima settimana', () => {
    expect(days(weekWith(weeks, '2027-01-01')).slice(0, 4)).toEqual([23, 24, 25, 26]);
  });
});

describe('Storico: giorno più caro', () => {
  it('somma le spese del giorno, toglie i rimborsi, ricorda la spesa più grande', () => {
    const txs = [
      tx({ date: '2026-11-01', amount: 7000, note: 'Rata iPhone' }),
      tx({ date: '2026-11-15', amount: 4600, note: 'Treno' }), tx({ date: '2026-11-15', amount: 3000 }), tx({ date: '2026-11-15', type: 'refund', amount: 1000 }),
      tx({ date: '2026-11-02', amount: 50000, envelopeId: null }),
    ];
    expect(dearestDay(txs)).toMatchObject({ date: '2026-11-01', spent: 7000, top: { note: 'Rata iPhone' } });
  });
  it('a parità vince il più recente; senza spese null', () => {
    expect(dearestDay([tx({ date: '2026-11-01', amount: 100 }), tx({ date: '2026-11-03', amount: 100 })])?.date).toBe('2026-11-03');
    expect(dearestDay([tx({ type: 'refund', amount: 100 })])).toBeNull();
  });
});

describe('Storico: la frase in cima', () => {
  const m = (spent: number, inProgress = true) => ({ inProgress, spent, estimate: 70000 });
  it('sotto il ritmo, sopra il ritmo, oltre la stima, mese chiuso', () => {
    expect(monthMood(m(44850), -9343)).toBe('under');
    expect(monthMood(m(60000), 5000)).toBe('fast');
    expect(monthMood(m(70100), 5000)).toBe('over');
    expect(monthMood(m(80000, false), 0)).toBe('closed');
  });
});
