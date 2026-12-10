import { describe, expect, it } from 'vitest';
import { fixedByKind, guessRecurringKind, kindOf, remainingInstallments } from '../fixedKinds';
import { dueCharges, hasChargeFrom, recurringQuota } from '../recurring';
import type { Bill, MonthlyItem, Recurring } from '../types';

const rec = (name: string, amount: number, dayOfMonth: number, extra: Partial<Recurring> = {}): Recurring => ({
  id: name, name, amount, dayOfMonth, envelopeId: 'x', card: 'extra', active: true, createdAt: '2026-11-20T10:00:00Z', ...extra,
});
const bill = (name: string, estimate: number, frequency: Bill['frequency'], split: Bill['split'] = 'mine'): Bill => ({
  id: name, name, frequency, estimate, split, payer: 'me', personId: split === 'half' ? 'elisa' : null, fund: 0, active: true, order: 0, createdAt: '2026-11-20T10:00:00Z',
});
// Le spese fisse di Giuseppe (backup dell'8 dicembre)
const recurring = [
  rec('iCloud', 99, 22), rec('Prime', 4990, 22, { frequency: 12, anchorMonth: '2027-09' }), rec('Disney+', 399, 17),
  rec('Spotify', 850, 7), rec('Metro', 25000, 1, { frequency: 12, anchorMonth: '2027-02' }), rec('Fastweb Mobile', 995, 25),
  rec('Rata iPhone', 6824, 5, { payFrom: 'isybank' }), rec('Nintendo Switch Online', 1999, 12, { frequency: 12, anchorMonth: '2026-12' }),
  rec('Netflix', 799, 15, { active: false }), rec('Claude', 2196, 29), rec('Fire Emblem', 1600, 16),
];
const bills = [bill('Luce', 4500, 1, 'half'), bill('Fastweb WiFi', 2600, 1, 'half'), bill('Gas', 4200, 2, 'half'), bill('Acqua', 30000, 12), bill('Auto', 1887, 1)];
const items: MonthlyItem[] = [{ id: 'affitto', name: 'Affitto', kind: 'payment', amount: 58200, archived: false }];

describe('R32 · Spese fisse per tipo', () => {
  it('il tipo si indovina dal nome; quello scelto vince', () => {
    expect(guessRecurringKind('Rata iPhone')).toBe('installment');
    expect(guessRecurringKind('Fire Emblem')).toBe('installment');
    expect(guessRecurringKind('Fastweb Mobile')).toBe('essential');
    expect(guessRecurringKind('Metro')).toBe('essential');
    expect(guessRecurringKind('Claude')).toBe('subscription');
    expect(guessRecurringKind('Nintendo Switch Online')).toBe('subscription');
    expect(kindOf({ name: 'Claude', kind: 'essential' })).toBe('essential');
  });

  it('esempio: Inevitabili 702,65, Rate 84,24, Abbonamenti 41,26 al mese; in tutto 828,16', () => {
    const g = fixedByKind(recurring, bills, items, '2026-12-08');
    expect(g.essential.monthly).toBe(70265);
    expect(g.installment.monthly).toBe(8424);
    expect(g.subscription.monthly).toBe(4126);
    expect(Math.round((g.essential.yearly + g.installment.yearly + g.subscription.yearly) / 12)).toBe(82816);
  });

  it('abbonamenti 495,17 l\'anno, Claude da solo 263,52 (il più caro)', () => {
    const g = fixedByKind(recurring, bills, items, '2026-12-08');
    expect(Math.round(g.subscription.yearly)).toBe(49517);
    expect(g.subscription.entries[0]).toMatchObject({ name: 'Claude', yearly: 26352 });
  });

  it('Fire Emblem fino ad aprile 2027, oggi 8 dicembre: mancano 5 rate · € 80', () => {
    const fe = rec('Fire Emblem', 1600, 16, { lastDue: '2027-04' });
    expect(remainingInstallments(fe, '2026-12-08')).toBe(5);
    expect(remainingInstallments(fe, '2026-12-20')).toBe(4);
    const g = fixedByKind([fe], [], [], '2026-12-08');
    expect(g.installment.entries[0]).toMatchObject({ remaining: 5, left: 8000, yearly: 8000 });
    // al mese resta la rata vera (16), l'anno è quanto pagherai davvero (80)
    expect(g.installment.monthly).toBe(1600);
  });

  it('dopo l\'ultima rata non si addebita e non si accantona più', () => {
    const fe = rec('Fire Emblem', 1600, 16, { lastDue: '2027-04' });
    const may = { id: '2027-05', calendarStart: '2027-04-27', calendarEnd: '2027-05-26' };
    const apr = { id: '2027-04', calendarStart: '2027-03-27', calendarEnd: '2027-04-26' };
    expect(dueCharges([fe], apr, [], '2027-04-26').length).toBe(1);
    expect(dueCharges([fe], may, [], '2027-05-26')).toEqual([]);
    expect(hasChargeFrom(fe, '2027-04-20')).toBe(false);
    expect(recurringQuota(fe, '2027-05', 27)).toBe(0);
    expect(recurringQuota(fe, '2027-04', 27)).toBe(1600);
  });
});
