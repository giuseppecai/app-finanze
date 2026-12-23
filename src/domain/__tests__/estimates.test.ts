import { describe, expect, it } from 'vitest';
import { divergingScale, estimateRows, monthOverview, savingsWithLoans, monthProgress, monthReport, openingSavings, potEventDelta, potFlows, suggestedTake, takenForBudget } from '../estimates';
import type { Envelope, PotEvent, Transaction } from '../types';

const env = (id: string, order: number): Envelope => ({ id, name: id, shortName: id, kind: 'spendable', cap: 0, order, archived: false });
const envelopes = ['trasporti', 'vita', 'spesa', 'shopping', 'casa', 'regali'].map(env);
const period = {
  calendarStart: '2026-11-27', calendarEnd: '2026-12-26',
  allocations: { trasporti: 8000, vita: 20000, spesa: 4000, shopping: 9000, casa: 3000, regali: 6000 },
};
let n = 0;
const tx = (envelopeId: string, amount: number, note = '', date = '2026-12-05', type: Transaction['type'] = 'expense'): Transaction => ({
  id: `t${n++}`, periodId: '2026-12', date, type, amount, envelopeId, note, card: 'quotidiano', source: 'manual',
  recurringId: null, personId: null, loanAllocations: null, billId: null, createdAt: `${date}T10:00:00Z`,
});
// Il dicembre di Giuseppe all'8 dicembre (backup), una riga per spesa delle buste sopra la stima.
const txs = [
  tx('trasporti', 6200), tx('vita', 15889), tx('casa', 1441),
  tx('spesa', 2182, 'Spesa'), tx('spesa', 2000, 'Conad'), tx('spesa', 169, 'Acqua'),
  tx('shopping', 4499, 'Valigia media'), tx('shopping', 3000, 'Shopping al mercato'), tx('shopping', 1998, 'Cappellino'), tx('shopping', 1499, 'Intimo termico'),
  tx('regali', 12197, 'Regalo mamma e suocera'), tx('regali', 3081, 'Regalo Nicola'), tx('regali', 1480, 'Palle di Natale'),
];

describe('R29 · Buste come stime (dicembre all\'8)', () => {
  const rows = estimateRows(envelopes, period, txs);
  const overview = monthOverview(rows);

  it('stima € 500, speso € 556,35', () => {
    expect(overview.estimate).toBe(50000);
    expect(overview.spent).toBe(55635);
    expect(overview.overTotal).toBe(5635);
  });

  it('sopra la stima in 3 buste: Regali, Shopping, Spesa', () => {
    expect(overview.over.map((r) => r.envelope.id)).toEqual(['regali', 'shopping', 'spesa']);
  });

  it('barra: Regali piena e arancione, Vita al 79%, Casa al 48%', () => {
    const by = Object.fromEntries(rows.map((r) => [r.envelope.id, r]));
    expect(by.regali).toMatchObject({ fill: 1, over: true, diff: 10758 });
    expect(by.vita!.fill).toBeCloseTo(0.794, 3);
    expect(by.casa!.fill).toBeCloseTo(0.48, 2);
  });

  it('giorno 12 di 30, il 40% del mese', () => {
    expect(monthProgress(period, '2026-12-08')).toEqual({ day: 12, days: 30, fraction: 0.4 });
    expect(monthProgress(period, '2026-11-20').day).toBe(1);
  });

  it('Com\'è andata: +56,35, sopra in 3 (+131,05), sotto in 3 (−74,70), ordinate dallo scostamento', () => {
    const r = monthReport(rows, txs);
    expect(r.rows.map((x) => [x.envelope.id, x.diff])).toEqual([
      ['regali', 10758], ['shopping', 1996], ['spesa', 351], ['casa', -1559], ['trasporti', -1800], ['vita', -4111],
    ]);
    expect(r).toMatchObject({ total: 5635, overCount: 3, overSum: 13105, underCount: 3, underSum: -7470 });
  });

  it('dove potevi spendere meno: le 2 spese più grandi di ogni busta sopra la stima', () => {
    const r = monthReport(rows, txs);
    expect(r.cuts.map((c) => [c.envelope.id, c.txs.map((t) => t.amount)])).toEqual([
      ['regali', [12197, 3081]], ['shopping', [4499, 3000]], ['spesa', [2182, 2000]],
    ]);
  });


  it('Inizia il mese: 1.753,31 − 963,76 − 540 − 50 = Risparmi 199,55', () => {
    expect(openingSavings(175331, 96376, 54000, 5000)).toBe(19955);
  });
});

describe('R30 · Pocket: Metti, Prendi, Correggi', () => {
  const ev = (amount: number, kind: PotEvent['kind'], date = '2026-12-08', reason?: PotEvent['reason'], potId = 'savings'): PotEvent =>
    ({ id: `e${n++}`, potId, date, kind, amount, reason, note: '', createdAt: `${date}T10:00:00Z` });

  it('Prendi 100 per il Budget: 2.242,79 → 2.142,79', () => {
    const d = potEventDelta(224279, { kind: 'take', amount: 10000, reason: 'budget' });
    expect(d).toBe(-10000);
    expect(224279 + d!).toBe(214279);
  });

  it('Metti e Correggi; importi non validi rifiutati', () => {
    expect(potEventDelta(1000, { kind: 'put', amount: 500 })).toBe(500);
    expect(potEventDelta(214279, { kind: 'correct', balance: 214300 })).toBe(21);
    expect(potEventDelta(1000, { kind: 'take', amount: 0 })).toBeNull();
    expect(potEventDelta(1000, { kind: 'put', amount: -5 })).toBeNull();
    // Prendi non porta la Pocket sotto zero; Correggi scrive quello che vedi
    expect(potEventDelta(1000, { kind: 'take', amount: 1000 })).toBe(-1000);
    expect(potEventDelta(1000, { kind: 'take', amount: 1001 })).toBeNull();
    expect(potEventDelta(-500, { kind: 'take', amount: 100 })).toBeNull();
  });

  it('dicembre: + 199,55 − 100; presi per il Budget 100; fuori dal periodo non conta', () => {
    const events = [ev(19955, 'opening', '2026-11-27'), ev(-10000, 'take', '2026-12-08', 'budget'), ev(5000, 'opening', '2026-11-27', undefined, 'travel'), ev(-3000, 'take', '2026-11-20', 'budget'), ev(-26758, 'correct', '2026-12-10')];
    expect(potFlows(events, 'savings', '2026-11-27', '2026-12-26')).toEqual({ in: 19955, out: 10000 });
    expect(takenForBudget(events, '2026-11-27', '2026-12-26')).toBe(10000);
  });

  it('Prendi proposto = sforamento all\'euro per eccesso: 56,35 → 57', () => {
    expect(suggestedTake(5635)).toBe(5700);
    expect(suggestedTake(0)).toBe(0);
  });
});

describe('R31 · Risparmi: Revolut + prestiti da riavere', () => {
  it('Revolut 1.975,21 + prestiti 594,03 = 2.569,24; i 200 presi per il Budget non si riaggiungono', () => {
    expect(savingsWithLoans(197521, 59403)).toBe(256924);
    expect(savingsWithLoans(197521, 0)).toBe(197521);
  });
});

describe('Com’è andata · barre busta per busta', () => {
  it('la barra più lunga di ogni lato ci sta e lo zero resta tra 20 e 80', () => {
    for (const diffs of [[800, -6900, -7500], [10_758, 1996, -4111], [500], [-500], [30_000, -100]]) {
      const { zero, perCent } = divergingScale(diffs);
      expect(zero).toBeGreaterThanOrEqual(20);
      expect(zero).toBeLessThanOrEqual(80);
      for (const d of diffs) expect(Math.abs(d) * perCent).toBeLessThanOrEqual((d > 0 ? 100 - zero : zero) + 1e-9);
    }
  });
  it('tutto preciso, o nessuna busta: nessuna barra', () => {
    expect(divergingScale([0, 0])).toEqual({ zero: 50, perCent: 0 });
    expect(divergingScale([])).toEqual({ zero: 50, perCent: 0 });
  });
});
