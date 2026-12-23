import { describe, expect, it } from 'vitest';
import { emptyDraft, isMoveDone, parseDraft, toggleMove } from '../openingDraft';

const move = { key: 'budget', amount: 70_000 };

describe('bozza di Inizia il mese', () => {
  it('torna com’era', () => {
    const d = { ...emptyDraft('2026-12'), salary: '1500', caps: { vita: 19_500 }, done: { budget: 70_000, savings: -500 }, intention: 'x', outcome: 'partly' as const };
    expect(parseDraft(JSON.stringify(d), '2026-12')).toEqual(d);
  });
  it('di un altro mese, assente o rovinata: vuota', () => {
    const other = JSON.stringify({ ...emptyDraft('2026-11'), salary: '1500' });
    for (const t of [other, null, '', '{', 'null', '3', '[]']) expect(parseDraft(t, '2026-12')).toEqual(emptyDraft('2026-12'));
  });
  it('scarta gli importi non validi', () => {
    const t = JSON.stringify({ period: '2026-12', caps: { a: 1.5, b: -1, c: 'x', d: 100 }, quotas: [1], outcome: 'boh', salary: 3 });
    expect(parseDraft(t, '2026-12')).toEqual({ ...emptyDraft('2026-12'), caps: { d: 100 } });
  });
  it('la spunta vale solo per quell’importo', () => {
    const done = toggleMove({}, move);
    expect(isMoveDone(done, move)).toBe(true);
    expect(isMoveDone(done, { ...move, amount: 69_500 })).toBe(false);
    expect(toggleMove(done, move)).toEqual({});
    expect(toggleMove(done, { ...move, amount: 69_500 })).toEqual({ budget: 69_500 });
  });
});
