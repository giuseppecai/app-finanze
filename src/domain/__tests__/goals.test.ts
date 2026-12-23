import { describe, expect, it } from 'vitest';
import {
  applyGoalReservations, doneGoals, GOALS_POT, goalsQuotaItem, freeSavings, goalProgress, goalStatus, monthsLeft, moveGoalMoney, openGoals,
  monthlyQuota, monthlyTransfer, planPurchase, reservedTotal, suggestedQuota, validateGoal, paceOptions } from '../goals';
import { buildNewPeriod, planOpening } from '../opening';
import { transferChecklist } from '../monthEnd';
import type { Goal } from '../types';

const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g', name: 'Videogioco', target: 8000, dueMonth: '2027-03', saved: 0, createdAt: '2026-12-02T10:00:00Z', doneAt: null, ...over,
});

describe('R27 · Obiettivi', () => {
  it('mesi da gennaio a marzo compresi = 3; scaduto se il mese è dopo', () => {
    expect(monthsLeft('2027-03', '2027-01')).toBe(3);
    expect(monthsLeft('2027-03', '2027-03')).toBe(1);
    expect(monthsLeft('2027-03', '2027-04')).toBe(0);
  });

  it('esempio: € 80 entro marzo, 20 già prenotati → a gennaio quota € 20', () => {
    expect(suggestedQuota(goal({ saved: 2000 }), '2027-01')).toBe(2000);
  });

  it('esempio: a gennaio ne metti 30 → a febbraio mancano 30 su 2 mesi → € 15', () => {
    expect(suggestedQuota(goal({ saved: 5000 }), '2027-02')).toBe(1500);
  });

  it('esempio: € 80 da zero → 27, 27, poi l\'ultimo mese 26 (all\'euro per eccesso, mai oltre quanto manca)', () => {
    const jan = suggestedQuota(goal(), '2027-01');
    const feb = suggestedQuota(goal({ saved: jan }), '2027-02');
    const mar = suggestedQuota(goal({ saved: jan + feb }), '2027-03');
    expect([jan, feb, mar]).toEqual([2700, 2700, 2600]);
  });

  it('quota 0 se raggiunto o scaduto', () => {
    expect(suggestedQuota(goal({ saved: 8000 }), '2027-01')).toBe(0);
    expect(suggestedQuota(goal(), '2027-04')).toBe(0);
  });

  it('stato: raggiunto, scaduto, "€ X al mese" per il mese dopo quello aperto', () => {
    expect(goalStatus(goal({ saved: 8000 }), '2027-01')).toEqual({ kind: 'reached' });
    expect(goalStatus(goal(), '2027-04')).toEqual({ kind: 'overdue' });
    // a dicembre, con 20 prenotati: gennaio–marzo, 60 / 3 = 20
    expect(goalStatus(goal({ saved: 2000 }), '2026-12')).toEqual({ kind: 'saving', quota: 2000, months: 3 });
    // marzo è il mese aperto: manca tutto adesso
    expect(goalStatus(goal({ saved: 5000 }), '2027-03')).toEqual({ kind: 'saving', quota: 3000, months: 0 });
  });

  it('prenotati e Risparmi liberi (solo gli obiettivi aperti contano)', () => {
    const goals = [goal({ saved: 2000 }), goal({ id: 'h', saved: 1000 }), goal({ id: 'x', saved: 5000, doneAt: '2027-01-01' })];
    expect(reservedTotal(goals)).toBe(3000);
    expect(freeSavings(229899, goals)).toBe(226899);
    expect(freeSavings(2000, goals)).toBe(-1000);
  });

  it('aggiungi dai liberi, togli fino a quanto prenotato', () => {
    expect(moveGoalMoney({ saved: 2000 }, 1000, 'add', 5000)).toEqual({ saved: 3000 });
    expect(moveGoalMoney({ saved: 2000 }, 6000, 'add', 5000)).toEqual({ error: 'notEnoughFree' });
    expect(moveGoalMoney({ saved: 2000 }, 2000, 'remove', 0)).toEqual({ saved: 0 });
    expect(moveGoalMoney({ saved: 2000 }, 2001, 'remove', 0)).toEqual({ error: 'notEnoughSaved' });
    expect(moveGoalMoney({ saved: 2000 }, 0, 'add', 5000)).toEqual({ error: 'invalidAmount' });
  });

  it('esempio: comprato a € 75 con 80 prenotati → Risparmi − 75, 5 tornano liberi', () => {
    expect(planPurchase({ saved: 8000 }, 7500)).toEqual({ fromGoal: 7500, toSavings: 500, fromBudget: 0 });
    expect(planPurchase({ saved: 8000 }, 9000)).toEqual({ fromGoal: 8000, toSavings: 0, fromBudget: 1000 });
  });

  it('prenotazioni a inizio mese: quote + avanzi, avanzi non oltre quanto va a Risparmi', () => {
    const goals = [goal({ saved: 2000 }), goal({ id: 'h', saved: 0 }), goal({ id: 'x', doneAt: '2027-01-01' })];
    expect(applyGoalReservations(goals, { g: 2000 }, { g: 1000, h: 500 }, 9600)).toEqual({ g: 5000, h: 500 });
    expect(applyGoalReservations(goals, { x: 500 }, {}, 0)).toEqual({});
    expect(() => applyGoalReservations(goals, {}, { g: 9700 }, 9600)).toThrow();
    expect(() => applyGoalReservations(goals, {}, { g: 100 }, -500)).toThrow();
    expect(() => applyGoalReservations(goals, { g: -1 }, {}, 0)).toThrow();
  });

  it('ordine: aperti dal più vicino alla scadenza, completati dal più recente', () => {
    const goals = [goal({ id: 'a', dueMonth: '2027-06' }), goal({ id: 'b', dueMonth: '2027-02' }), goal({ id: 'c', doneAt: '2027-01-02' }), goal({ id: 'd', doneAt: '2027-02-02' })];
    expect(openGoals(goals).map((g) => g.id)).toEqual(['b', 'a']);
    expect(doneGoals(goals).map((g) => g.id)).toEqual(['d', 'c']);
  });

  it('controlli: nome, costo > 0, mese non passato', () => {
    expect(validateGoal({ name: ' ', target: 100, dueMonth: '2027-03' }, '2026-12')).toBe('name');
    expect(validateGoal({ name: 'X', target: 0, dueMonth: '2027-03' }, '2026-12')).toBe('target');
    expect(validateGoal({ name: 'X', target: 100, dueMonth: '2026-11' }, '2026-12')).toBe('dueMonth');
    expect(validateGoal({ name: 'X', target: 100, dueMonth: '2026-12' }, '2026-12')).toBeNull();
  });

  it('barra: saved / target, tra 0 e 1', () => {
    expect(goalProgress(goal({ saved: 2000 }))).toBe(0.25);
    expect(goalProgress(goal({ saved: 9000 }))).toBe(1);
  });
});

describe('R27 · avanzi agli obiettivi nell\'indirizzo', () => {
  it('andata e ritorno; zeri e pezzi non validi si ignorano', async () => {
    const { encodeGoalAmounts, parseGoalAmounts } = await import('../goals');
    expect(encodeGoalAmounts({ 'goal-a': 1000, b: 0, 'c-1': 500 })).toBe('goal-a:1000,c-1:500');
    expect(parseGoalAmounts('goal-a:1000,c-1:500')).toEqual({ 'goal-a': 1000, 'c-1': 500 });
    expect(parseGoalAmounts('x:abc,y:-5,:3,z:0')).toEqual({});
    expect(parseGoalAmounts(null)).toEqual({});
  });
});

describe('R34 · Pocket Obiettivi', () => {
  const cuffie = goal({ id: 'c', name: 'Cuffie', target: 15000, saved: 4500, dueMonth: '2027-06' });
  const gioco = goal({ saved: 2000 });
  const goals = [gioco, cuffie, goal({ id: 'x', saved: 9900, doneAt: '2026-11-01' })];

  it('saldo = somma degli obiettivi aperti: 20 + 45 = € 65', () => {
    expect(reservedTotal(goals)).toBe(6500);
  });
  it('a gennaio: € 20 + € 18 proposti, un solo giroconto di € 38 che esce da quello che va in Risparmi', () => {
    const quotas = Object.fromEntries(goals.map((g) => [g.id, suggestedQuota(g, '2027-01')]));
    expect([quotas.g, quotas.c]).toEqual([2000, 1800]);
    const items = goalsQuotaItem(goals, quotas, 'Obiettivi');
    expect(items).toEqual([{ item: { id: GOALS_POT, name: 'Obiettivi', kind: 'pot' }, amount: 3800 }]);
    const plan = planOpening(150000, [], items, 64000);
    expect(plan.savings).toBe(82200);
    expect(transferChecklist(plan, null).filter((i) => i.to === GOALS_POT).map((i) => i.amount)).toEqual([3800]);
    const { potDeltas, period } = buildNewPeriod({
      target: { id: '2027-01', name: 'Gennaio', calendarStart: '2026-12-27', calendarEnd: '2027-01-26' },
      today: '2026-12-27', salary: 150000, envelopes: [], items, billsQuota: 64000, closing: null,
    });
    expect(potDeltas).toMatchObject({ savings: 82200, goals: 3800 });
    expect(period.split).toMatchObject({ pots: 3800, savings: 82200 });
  });
  it('tutto a 0: nessun giroconto', () => {
    expect(goalsQuotaItem(goals, { g: 0 }, 'Obiettivi')).toEqual([]);
  });
});

describe('R35 · Gli obiettivi accantonano come le spese fisse', () => {
  const gioco = goal({ saved: 2000 });
  const cuffie = goal({ id: 'c', name: 'Cuffie', target: 15000, saved: 4500, dueMonth: '2027-06' });

  it('giroconto di gennaio: 20 + 18 = € 38', () => {
    expect(monthlyTransfer([gioco, cuffie, goal({ id: 'x', doneAt: '2026-11-01' })], '2027-01')).toBe(3800);
  });
  it('€ 50 di regalo nel Videogioco: la quota passa da € 20 a € 4', () => {
    const r = moveGoalMoney(gioco, 5000, 'add', Number.MAX_SAFE_INTEGER);
    expect(r).toEqual({ saved: 7000 });
    expect(monthlyQuota({ ...gioco, saved: 7000 }, '2027-01')).toBe(400);
  });
  it('senza "Accantona": nessuna quota, solo a mano', () => {
    const off = { ...cuffie, saving: false };
    expect(monthlyQuota(off, '2027-01')).toBe(0);
    expect(monthlyTransfer([gioco, off], '2027-01')).toBe(2000);
    expect(goalStatus(off, '2026-12')).toEqual({ kind: 'manual' });
  });
  it('una quota saltata si recupera nei mesi dopo: 60 in 2 mesi = € 30', () => {
    expect(monthlyQuota(gioco, '2027-02')).toBe(3000);
  });
});

describe("R35 · Metti un po' di più", () => {
  const g = goal({ saved: 2000, dueMonth: '2027-03' }); // mancano 60 entro marzo

  it('da dicembre: 15 al mese fino a marzo, 20 a febbraio, 30 a gennaio, 60 a dicembre', () => {
    expect(paceOptions(g, '2026-12')).toEqual([
      { dueMonth: '2027-03', quota: 1500, sooner: 0 },
      { dueMonth: '2027-02', quota: 2000, sooner: 1 },
      { dueMonth: '2027-01', quota: 3000, sooner: 2 },
      { dueMonth: '2026-12', quota: 6000, sooner: 3 },
    ]);
  });
  it('a parità di quota conta il mese più vicino', () => {
    const small = goal({ target: 1000, saved: 700, dueMonth: '2027-06' }); // mancano 3
    expect(paceOptions(small, '2027-01').map((o) => [o.dueMonth, o.quota])).toEqual([['2027-06', 100], ['2027-02', 200], ['2027-01', 300]]);
  });
  it('raggiunto, scaduto o solo a mano: nessun ritmo', () => {
    expect(paceOptions(goal({ saved: 8000 }), '2027-01')).toEqual([]);
    expect(paceOptions(g, '2027-04')).toEqual([]);
    expect(paceOptions({ ...g, saving: false }, '2027-01')).toEqual([]);
  });
});
