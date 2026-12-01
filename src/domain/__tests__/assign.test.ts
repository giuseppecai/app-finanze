import { describe, expect, it } from 'vitest';
import { assignToEnvelope, summarizePeriod } from '../envelopes';
import { closingNet } from '../closing';
import { allocationAfterRemoval, envelopeInUse } from '../settings';
import { putIn } from '../stats';
import { buildDemoData, ENV } from '../../db/fixtures';

// Fixture Novembre: entrata "Interessi" da € 1,12 → da assegnare € 1,12, Puoi ancora spendere € 232,12.
const data = buildDemoData();
const nov = data.periods.find((p) => p.id === '2026-11')!;
const txs = data.transactions.filter((t) => t.periodId === '2026-11');

describe('R26 · Assegnare i soldi "da assegnare" a una busta', () => {
  it('€ 1,00 in Trasporti: messo 101, residuo 39; da assegnare 0,12; Puoi ancora spendere invariato', () => {
    const r = assignToEnvelope(nov, txs, data.envelopes, ENV.trasporti, 100);
    expect(r).toEqual({ assigned: { [ENV.trasporti]: 100 } });
    if (!('assigned' in r)) return;
    const s = summarizePeriod(data.envelopes, { ...nov, assigned: r.assigned }, txs);
    const t = s.balances.find((b) => b.envelope.id === ENV.trasporti)!;
    expect(t).toMatchObject({ allocated: 10000, assigned: 100, put: 10100, remaining: 3900 });
    expect(s.unassigned).toBe(12);
    expect(s.spendable).toBe(23212);
  });

  it('due assegnazioni nella stessa busta si sommano', () => {
    const first = assignToEnvelope(nov, txs, data.envelopes, ENV.vita, 50);
    if (!('assigned' in first)) throw new Error('attesa assegnazione');
    const second = assignToEnvelope({ ...nov, assigned: first.assigned }, txs, data.envelopes, ENV.vita, 62);
    expect(second).toEqual({ assigned: { [ENV.vita]: 112 } });
  });

  it('non si assegna più di quanto c\'è, né zero o negativo', () => {
    expect(assignToEnvelope(nov, txs, data.envelopes, ENV.vita, 113)).toEqual({ error: 'tooMuch' });
    expect(assignToEnvelope(nov, txs, data.envelopes, ENV.vita, 0)).toEqual({ error: 'invalidAmount' });
    expect(assignToEnvelope(nov, txs, data.envelopes, ENV.vita, -5)).toEqual({ error: 'invalidAmount' });
    expect(assignToEnvelope(nov, txs, data.envelopes, 'inesistente', 10)).toEqual({ error: 'unknownEnvelope' });
  });

  it('il tetto della busta non cambia e il totale per la chiusura resta lo stesso', () => {
    const before = summarizePeriod(data.envelopes, nov, txs);
    const after = summarizePeriod(data.envelopes, { ...nov, assigned: { [ENV.trasporti]: 112 } }, txs);
    expect(data.envelopes.find((e) => e.id === ENV.trasporti)!.cap).toBe(10000);
    const net = (s: typeof before) => closingNet(Object.fromEntries(s.balances.map((b) => [b.envelope.id, b.remaining])), s.unassigned);
    expect(net(after)).toBe(net(before));
    expect(after.envelopesTotal + after.unassigned).toBe(before.envelopesTotal + before.unassigned);
  });

  it('entrata cancellata dopo averla assegnata → da assegnare negativo', () => {
    const noIncome = txs.filter((t) => t.type !== 'income');
    const s = summarizePeriod(data.envelopes, { ...nov, assigned: { [ENV.trasporti]: 112 } }, noIncome);
    expect(s.unassigned).toBe(-112);
  });

  it('Storico, busta tolta e busta in uso contano i soldi assegnati', () => {
    const p = { ...nov, assigned: { [ENV.trasporti]: 112 } };
    expect(putIn(p, ENV.trasporti)).toBe(10112);
    // speso 62 su 100 + 1,12 assegnati → resta assegnato solo lo speso oltre i soldi assegnati
    expect(allocationAfterRemoval(ENV.trasporti, p, txs)).toBe(6200 - 112);
    expect(envelopeInUse('nuova', [{ allocations: {}, carryIn: {}, leftovers: null, assigned: { nuova: 100 } }], [], [])).toBe(true);
  });
});
