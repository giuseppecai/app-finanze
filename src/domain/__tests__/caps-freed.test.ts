import { describe, expect, it } from 'vitest';
import { planCapsChange, UNASSIGNED } from '../settings';
import type { Envelope } from '../types';

const env = (id: string, cap: number): Envelope => ({ id, name: id, shortName: id, kind: 'spendable', cap, order: 0, archived: false });
const envelopes = [env('regali', 10000), env('vita', 20000), env('casa', 3000)];
const period = { allocations: { regali: 10000, vita: 20000, casa: 3000 } };

describe('Imposta · tetto abbassato a mese aperto: si sceglie dove vanno i soldi', () => {
  it('Regali 100 → 50 senza scelta: come prima, € 50 tornano in Risparmi', () => {
    const c = planCapsChange(envelopes, { regali: 5000 }, period);
    expect(c).toMatchObject({ capsFreed: 5000, savingsDelta: 5000, transfer: { from: 'budget', to: 'savings', amount: 5000 }, moves: [] });
  });

  it('lasciati nel Budget del mese: nessun giroconto, diventano "da assegnare"', () => {
    const c = planCapsChange(envelopes, { regali: 5000 }, period, {}, {}, UNASSIGNED);
    expect(c).toMatchObject({ capsFreed: 5000, savingsDelta: 0, transfer: null, moves: [{ to: UNASSIGNED, amount: 5000 }] });
    expect(c.allocations).toEqual({ regali: 5000, vita: 20000, casa: 3000 });
  });

  it('in un\'altra Pocket: una mossa verso Viaggi, Risparmi non cambia', () => {
    const c = planCapsChange(envelopes, { regali: 5000 }, period, {}, {}, 'travel');
    expect(c).toMatchObject({ savingsDelta: 0, transfer: null, moves: [{ to: 'travel', amount: 5000 }] });
  });

  it('uno alzato e uno abbassato: si sceglie solo per la differenza netta', () => {
    const c = planCapsChange(envelopes, { regali: 5000, vita: 23000 }, period, {}, {}, UNASSIGNED);
    expect(c).toMatchObject({ capsFreed: 2000, savingsDelta: 0, moves: [{ to: UNASSIGNED, amount: 2000 }] });
  });

  it('nel complesso alzati: niente da scegliere, servono soldi da Risparmi', () => {
    const c = planCapsChange(envelopes, { regali: 9000, vita: 23000 }, period, {}, {}, UNASSIGNED);
    expect(c).toMatchObject({ capsFreed: 0, savingsDelta: -2000, transfer: { from: 'savings', to: 'budget', amount: 2000 }, moves: [] });
  });

  it('busta tolta con residuo in Risparmi + tetto abbassato verso Viaggi: il residuo resta a Risparmi', () => {
    const c = planCapsChange(envelopes, { regali: 5000 }, period, { casa: null }, {}, 'travel');
    expect(c).toMatchObject({ capsFreed: 5000, savingsDelta: 3000, transfer: { from: 'budget', to: 'savings', amount: 3000 }, moves: [{ to: 'travel', amount: 5000 }] });
  });

  it('senza mese aperto non si sposta niente', () => {
    expect(planCapsChange(envelopes, { regali: 5000 }, null, {}, {}, UNASSIGNED)).toMatchObject({ capsFreed: 0, moves: [], transfer: null });
  });
});
