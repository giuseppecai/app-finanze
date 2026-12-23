// R36 · Liberi da spendere (docs/02-regole-e-calcoli.md)
import { describe, expect, it } from 'vitest';
import { buildDemoData, DEMO_TODAY, ENV } from '../../db/fixtures';
import { estimateRowOf, estimateRows } from '../estimates';
import { coverSource, freeByDay, freeToSpend, moveEstimate, worstOver } from '../freeToSpend';
import { planCapsChange } from '../settings';
import type { Envelope, Transaction } from '../types';

const eur = (v: number) => Math.round(v * 100);
const env = (id: string, kind: Envelope['kind'] = 'spendable'): Envelope => ({ id, name: id, shortName: id, kind, cap: 0, order: 0, archived: false });
const tx = (envelopeId: string, date: string, amount: number) => ({ id: `${envelopeId}${date}`, type: 'expense', envelopeId, date, amount: eur(amount), note: '', createdAt: date }) as Transaction;

const data = buildDemoData();
const nov = data.periods.find((p) => p.id === '2026-11')!;
const txs = data.transactions.filter((t) => t.periodId === nov.id);
const rows = estimateRows(data.envelopes, nov, txs);

describe('R36 · liberi da spendere', () => {
  it('demo: 700 − 448,50 − 20,50 di Rate = 231, 28 al giorno per 8 giorni', () => {
    const f = freeToSpend(rows, txs, nov, DEMO_TODAY);
    expect(f).toMatchObject({ budget: eur(700), spent: eur(448.5), free: eur(231), capacity: eur(590), daysLeft: 8, perDay: eur(28), status: 'ok' });
    expect(f.committed).toEqual([{ name: 'Rate', left: eur(20.5) }]);
    // 313 nei 23 giorni finiti → 13,61 al giorno → 231 − 108,87
    expect(f.forecast).toEqual({ end: 12213, runsOutOn: null });
  });

  it('dicembre di Giuseppe: 500 di stime, 556,35 spesi → finiti, € 0 al giorno', () => {
    const p = { calendarStart: '2026-11-27', calendarEnd: '2026-12-26' };
    const f = freeToSpend([estimateRowOf(env('a'), eur(500), eur(556.35))], [tx('a', '2026-12-01', 556.35)], p, '2026-12-08');
    expect(f).toMatchObject({ free: eur(-56.35), perDay: 0, level: 0, status: 'finished' });
  });

  it('una impegnata sforata toglie soldi veri', () => {
    const f = freeToSpend([estimateRowOf(env('a'), 10000, 0), estimateRowOf(env('r', 'committed'), 5000, 6000)], [], nov, DEMO_TODAY);
    expect(f.free).toBe(9000);
    expect(f.committed).toEqual([]);
  });

  it('con meno di 3 giorni finiti o a mese scaduto non prevede', () => {
    const r = [estimateRowOf(env('a'), 10000, 5000)];
    const t = [tx('a', '2026-10-27', 50)];
    expect(freeToSpend(r, t, nov, '2026-10-29').forecast).toBeNull();
    expect(freeToSpend(r, t, nov, '2026-10-30').forecast).not.toBeNull();
    expect(freeToSpend(r, t, nov, '2026-11-28')).toMatchObject({ forecast: null, daysLeft: 1 });
  });

  it('se il ritmo è troppo alto dice il giorno in cui finiscono', () => {
    // 10 giorni finiti a 8 al giorno, ne restano 20: bastano per 2 giorni
    const p = { calendarStart: '2026-11-01', calendarEnd: '2026-11-30' };
    const f = freeToSpend([estimateRowOf(env('a'), 10000, 8000)], [tx('a', '2026-11-05', 80)], p, '2026-11-11');
    expect(f.forecast).toEqual({ end: 2000 - 800 * 20, runsOutOn: '2026-11-13' });
    expect(f.status).toBe('slow');
  });

  it('la linea parte dalle stime e passa dal numero di oggi', () => {
    const f = freeToSpend(rows, txs, nov, DEMO_TODAY);
    const days = freeByDay(f, rows, txs, nov, DEMO_TODAY);
    expect(days).toHaveLength(31);
    expect(days[0]).toMatchObject({ date: '2026-10-27', free: eur(590), spent: 0 });
    expect(days[23]).toMatchObject({ date: DEMO_TODAY, free: eur(231), spent: eur(46), estimated: false });
    expect(days[30]).toMatchObject({ date: '2026-11-26', free: 12213, estimated: true });
    expect(days.reduce((s, d) => s + d.spent, 0)).toBe(eur(359));
  });
});

describe('R36 · Copri da…', () => {
  it('Spesa sfora di 8: copre la busta con più margine e il totale non cambia', () => {
    const over = worstOver(rows)!;
    expect(over.envelope.id).toBe(ENV.spesa);
    const rich = coverSource(rows, over)!;
    expect(rich.envelope.id).toBe(ENV.shopping);
    const next = moveEstimate(nov.allocations, rich.envelope.id, ENV.spesa, over.diff);
    expect(next[ENV.spesa]).toBe(eur(58));
    expect(next[ENV.shopping]).toBe(eur(112));
    const after = estimateRows(data.envelopes, { allocations: next }, txs);
    expect(worstOver(after)).toBeNull();
    expect(freeToSpend(after, txs, nov, DEMO_TODAY).free).toBe(eur(231));
    // Annulla
    expect(moveEstimate(next, ENV.spesa, rich.envelope.id, over.diff)).toEqual(nov.allocations);
  });

  it('nessuna busta con abbastanza margine: niente proposta', () => {
    const over = estimateRowOf(env('a'), 1000, 5000);
    expect(coverSource([over, estimateRowOf(env('b'), 3000, 0)], over)).toBeNull();
    expect(() => moveEstimate({ b: 100 }, 'b', 'a', 200)).toThrow();
  });

  it('Imposta: salvare senza cambiare le stime non disfa lo spostamento', () => {
    const moved = moveEstimate(nov.allocations, ENV.shopping, ENV.spesa, eur(8));
    const caps = Object.fromEntries(data.envelopes.map((e) => [e.id, e.cap]));
    expect(planCapsChange(data.envelopes, caps, { allocations: moved })).toMatchObject({ allocations: moved, diff: 0, transfer: null });
  });
});
