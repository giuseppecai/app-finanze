import { describe, expect, it } from 'vitest';
import { otherAccountsRecurring } from '../accounts';
import { fixedThisMonth } from '../insights';
import { calendarPeriodById, closingEnd, nextPeriodToStart, repairClosedEnd, repairEarlyStart } from '../periods';
import {
  chargeDatesInPeriod, chargeToTransaction, dueCharges, recurringQuota, recurringRows, recurringStatus,
} from '../recurring';
import type { Period, Recurring, Transaction } from '../types';

// R2 · Stipendio in anticipo: arriva il 18 dicembre invece del 27.
const rec = (id: string, amount: number, dayOfMonth: number, extra: Partial<Recurring> = {}): Recurring => ({
  id, name: id, amount, dayOfMonth, envelopeId: 'x', card: 'extra', active: true, createdAt: '', ...extra,
});
const dic = { ...calendarPeriodById('2026-12', 27), id: '2026-12' }; // 27 nov – 26 dic
const spotify = rec('Spotify', 850, 20, { fund: 850 }); // la quota di dicembre è già nella Pocket
const iphone = rec('iPhone', 7000, 5);
const iCloud = rec('iCloud', 99, 15, { fund: 0 }); // già addebitato il 15 dic

describe('R2 · stipendio in anticipo', () => {
  const gen = nextPeriodToStart(dic, '2026-12-18', 27);

  it('il periodo nuovo comincia oggi, non il 27', () => {
    expect(gen).toMatchObject({ id: '2027-01', calendarStart: '2026-12-18', calendarEnd: '2027-01-26' });
  });

  it('il 27 o dopo il periodo parte dal 27 come sempre', () => {
    expect(nextPeriodToStart(dic, '2026-12-27', 27).calendarStart).toBe('2026-12-27');
    expect(nextPeriodToStart(dic, '2026-12-29', 27).calendarStart).toBe('2026-12-27');
    // il 26: comincia il 26
    expect(nextPeriodToStart(dic, '2026-12-26', 27).calendarStart).toBe('2026-12-26');
  });

  it('il mese che si chiude finisce ieri', () => {
    expect(closingEnd(dic, '2026-12-18')).toBe('2026-12-17');
    expect(closingEnd(dic, '2026-12-27')).toBe('2026-12-26');
  });

  it('con movimenti già scritti il giorno dello stipendio, il mese vecchio finisce quel giorno', () => {
    expect(closingEnd(dic, '2026-12-18', '2026-12-18')).toBe('2026-12-18');
    expect(closingEnd(dic, '2026-12-18', '2026-12-10')).toBe('2026-12-17');
  });

  it('gli addebiti tra il 18 e il 26 dic restano da pagare: due addebiti del 20 nel periodo', () => {
    expect(chargeDatesInPeriod(20, gen)).toEqual(['2026-12-20', '2027-01-20']);
    expect(chargeDatesInPeriod(15, gen)).toEqual(['2027-01-15']);
    const g = { ...gen, id: '2027-01' };
    expect(dueCharges([spotify, iphone, iCloud], g, [], '2026-12-18')).toEqual([]);
    const due = dueCharges([spotify, iphone, iCloud], g, [], '2026-12-20');
    expect(due.map((d) => [d.recurring.id, d.date])).toEqual([['Spotify', '2026-12-20']]);
    // idempotente, e il 20 gen si genera a parte
    const created: Transaction[] = due.map((d, i) => chargeToTransaction(d, g.id, `t${i}`, ''));
    expect(dueCharges([spotify], g, created, '2026-12-31')).toEqual([]);
    expect(dueCharges([spotify], g, created, '2027-01-20').map((d) => d.date)).toEqual(['2027-01-20']);
  });

  it('stato: Spotify tra 2 giorni, con ancora 2 addebiti nel periodo', () => {
    const g = { ...gen, id: '2027-01' };
    expect(recurringStatus(spotify, g, [], '2026-12-18')).toEqual({ kind: 'upcoming', date: '2026-12-20', inDays: 2, remaining: 2 });
    const t = chargeToTransaction({ recurring: spotify, date: '2026-12-20' }, g.id, 't', '');
    expect(recurringStatus(spotify, g, [t], '2026-12-21')).toMatchObject({ kind: 'upcoming', date: '2027-01-20', remaining: 1 });
    expect(recurringRows([spotify], g, [t], '2026-12-21')[0]!.date).toBe('2027-01-20');
  });

  it('Spese fisse "esce questo mese" conta entrambi gli addebiti di Spotify', () => {
    const g = { ...gen, id: '2027-01' };
    const fixed = fixedThisMonth({ recurrings: [spotify], bills: [], items: [], period: g, periodTxs: [], today: '2026-12-18', pocket: 850 });
    expect(fixed.dueThisMonth).toBe(1700);
  });

  it('giroconto Spese fisse: Spotify del 20 dic è già nel fondo, si mette solo quello del 20 gen', () => {
    expect(recurringQuota(spotify, '2027-01', 27, gen.calendarStart)).toBe(850);
    expect(recurringQuota(iphone, '2027-01', 27, gen.calendarStart)).toBe(7000);
    // senza anticipo è uguale a prima
    expect(recurringQuota({ ...spotify, fund: 0 }, '2027-01', 27)).toBe(850);
  });

  it('conti esterni: si conta il mese di calendario (il 20 dic l\'ha già coperto dicembre)', () => {
    const isy = rec('Rata', 7024, 20, { payFrom: 'isy' });
    expect(otherAccountsRecurring([isy], calendarPeriodById('2027-01', 27))).toBe(7024);
  });
});

describe('R2 · dati salvati prima della regola (Gennaio iniziato il 18 dic ma dal 27)', () => {
  const base = { salary: 0, allocations: {}, carryIn: {}, unassigned: 0, quotas: {}, leftoverChoice: null, leftovers: null, billsQuota: 0 } as const;
  const dicP: Period = { ...base, ...calendarPeriodById('2026-12', 27), startedAt: '2026-11-27', closedAt: '2026-12-18T09:00:00Z' };
  const genP: Period = { ...base, ...calendarPeriodById('2027-01', 27), startedAt: '2026-12-18', closedAt: null };
  const txs = [
    { id: 'a', periodId: '2026-12', date: '2026-12-15', recurringId: 'iCloud' },
    { id: 'b', periodId: '2026-12', date: '2026-12-20', recurringId: 'Spotify' },
    { id: 'c', periodId: '2026-12', date: '2026-12-10', recurringId: null },
  ];

  it('Gennaio parte dal 18, Dicembre finisce il 17, Spotify del 20 passa a Gennaio', () => {
    const fix = repairEarlyStart([dicP, genP], txs)!;
    expect(fix.periods.map((p) => [p.id, p.calendarStart, p.calendarEnd])).toEqual([
      ['2027-01', '2026-12-18', '2027-01-26'],
      ['2026-12', '2026-11-27', '2026-12-17'],
    ]);
    expect(fix.moveTxIds).toEqual(['b']);
  });

  it('una spesa scritta il 18 prima di iniziare il mese tiene Dicembre fino al 18', () => {
    const withToday = [...txs, { id: 'd', periodId: '2026-12', date: '2026-12-18', recurringId: null }];
    const fix = repairEarlyStart([dicP, genP], withToday)!;
    expect(fix.periods[1]!.calendarEnd).toBe('2026-12-18');
    expect(fix.moveTxIds).toEqual(['b']);
  });

  it('chi ha già la correzione di prima (Dicembre fino al 17): si allunga fino al 18', () => {
    const fixedDic = { ...dicP, calendarEnd: '2026-12-17' };
    const fixedGen = { ...genP, calendarStart: '2026-12-18' };
    const withToday = [...txs, { id: 'd', periodId: '2026-12', date: '2026-12-18', recurringId: null }];
    expect(repairClosedEnd([fixedDic, fixedGen], withToday)).toMatchObject({ id: '2026-12', calendarEnd: '2026-12-18' });
    expect(repairClosedEnd([fixedDic, fixedGen], txs)).toBeNull();
    expect(repairClosedEnd([dicP, genP], withToday)).toBeNull();
  });

  it('niente da fare se il periodo è partito il 27 o è già corretto', () => {
    expect(repairEarlyStart([dicP, { ...genP, startedAt: '2026-12-27' }], txs)).toBeNull();
    expect(repairEarlyStart([dicP, { ...genP, calendarStart: '2026-12-18' }], txs)).toBeNull();
  });
});
