import { describe, expect, it } from 'vitest';
import { coverFromSavings, mostOver, overTotal, summarizePeriod, unassignedAmount } from '../envelopes';
import { allocationAfterRemoval } from '../settings';
import { putIn } from '../stats';
import type { Envelope, Period, Transaction } from '../types';

const env = (id: string, cap: number, kind: Envelope['kind'] = 'spendable'): Envelope => ({ id, name: id, shortName: id, kind, cap, order: 0, archived: false });
const envelopes = [env('trasporti', 8000), env('vita', 20000), env('spesa', 4000), env('shopping', 9000), env('casa', 3000), env('regali', 6000)];
const period: Pick<Period, 'allocations' | 'carryIn' | 'unassigned' | 'assigned' | 'covered'> = {
  allocations: { trasporti: 8000, vita: 20000, spesa: 4000, shopping: 9000, casa: 3000, regali: 6000 },
  carryIn: {},
  unassigned: 4000,
  assigned: { vita: 4062 },
};
let n = 0;
const tx = (envelopeId: string | null, amount: number, type: Transaction['type'] = 'expense'): Transaction => ({
  id: `t${n++}`, periodId: '2026-12', date: '2026-12-05', type, amount, envelopeId, note: '', card: 'quotidiano', source: 'manual',
  recurringId: null, personId: null, loanAllocations: null, billId: null, createdAt: '2026-12-05T10:00:00Z',
});
// Il dicembre di Giuseppe (backup dell'8 dicembre): speso per busta, più l'entrata da € 0,62 del Confronta.
const txs = [tx('trasporti', 6200), tx('vita', 15889), tx('spesa', 4351), tx('shopping', 10996), tx('casa', 1441), tx('regali', 16758), tx(null, 62, 'income')];

describe('R28 · Copri da Risparmi', () => {
  const before = summarizePeriod(envelopes, period, txs);

  it('dicembre: Puoi ancora spendere − € 15,73, buste sforate − € 131,05, la più sforata è Regali', () => {
    expect(before.spendable).toBe(-1573);
    expect(overTotal(before.balances)).toBe(13105);
    expect(mostOver(before.balances)?.envelope.id).toBe('regali');
  });

  it('copro Regali con € 43,80: messo 103,80, residuo − 63,78, Risparmi − 43,80, Puoi ancora spendere € 28,07', () => {
    const r = coverFromSavings(period, envelopes, 'regali', 4380);
    expect(r).toEqual({ covered: { regali: 4380 }, savingsDelta: -4380 });
    if (!('covered' in r)) return;
    const after = summarizePeriod(envelopes, { ...period, covered: r.covered }, txs);
    expect(after.balances.find((b) => b.envelope.id === 'regali')).toMatchObject({ allocated: 6000, covered: 4380, put: 10380, remaining: -6378 });
    expect(after.spendable).toBe(2807);
  });

  it('il tetto non cambia e "da assegnare" nemmeno', () => {
    const covered = { regali: 4380 };
    expect(unassignedAmount({ ...period, covered }, txs)).toBe(unassignedAmount(period, txs));
    expect(envelopes.find((e) => e.id === 'regali')!.cap).toBe(6000);
  });

  it('due coperture della stessa busta si sommano; importi non validi e buste sconosciute rifiutati', () => {
    expect(coverFromSavings({ ...period, covered: { regali: 4380 } }, envelopes, 'regali', 1000)).toEqual({ covered: { regali: 5380 }, savingsDelta: -1000 });
    expect(coverFromSavings(period, envelopes, 'regali', 0)).toEqual({ error: 'invalidAmount' });
    expect(coverFromSavings(period, envelopes, 'regali', -5)).toEqual({ error: 'invalidAmount' });
    expect(coverFromSavings(period, envelopes, 'nessuna', 100)).toEqual({ error: 'unknownEnvelope' });
  });

  it('nessuna busta sforata → niente da coprire; le impegnate non contano', () => {
    const ok = summarizePeriod([env('a', 1000), env('b', 500, 'committed')], { allocations: { a: 1000, b: 500 }, carryIn: {}, unassigned: 0 }, [tx('a', 200), tx('b', 900)]);
    expect(overTotal(ok.balances)).toBe(0);
  });

  it('Storico e busta tolta contano i coperti', () => {
    const p = { ...period, covered: { regali: 4380 } };
    expect(putIn(p, 'regali')).toBe(10380);
    // speso 167,58 > coperti 43,80: resta assegnato (fino al tetto) lo speso oltre i coperti
    expect(allocationAfterRemoval('regali', p, txs)).toBe(6000);
  });
});
