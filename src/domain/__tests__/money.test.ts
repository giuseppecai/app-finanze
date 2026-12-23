import { describe, expect, it } from 'vitest';
import { amountText, formatEuro, formatEuroShort, keypadCents, keypadDelete, keypadDisplay, keypadText, keypadType, parseEuro, stepCents, type KeypadKey } from '../money';

const M = '−';
/** gli spazi negli importi sono non separabili (U+00A0): niente a capo tra € e cifra */
const nb = (s: string) => s.replace(/ /g, ' ');

describe('R1 · formatEuro', () => {
  it('simbolo davanti con spazio, virgola decimale', () => {
    expect(formatEuro(1240)).toBe(nb('€ 12,40'));
  });
  it('punto delle migliaia anche a 4 cifre', () => {
    expect(formatEuro(124000)).toBe(nb('€ 1.240'));
    expect(formatEuro(149500)).toBe(nb('€ 1.495'));
    expect(formatEuro(123456789)).toBe(nb('€ 1.234.567,89'));
  });
  it('niente decimali se i centesimi sono zero, decimali se presenti', () => {
    expect(formatEuro(5700)).toBe(nb('€ 57'));
    expect(formatEuro(2050)).toBe(nb('€ 20,50'));
    expect(formatEuro(0)).toBe(nb('€ 0'));
  });
  it("opzione decimals 'always' per tastierino e confronto", () => {
    expect(formatEuro(480, { decimals: 'always' })).toBe(nb('€ 4,80'));
    expect(formatEuro(1200, { decimals: 'always' })).toBe(nb('€ 12,00'));
    expect(formatEuro(0, { decimals: 'always' })).toBe(nb('€ 0,00'));
  });
  it('negativi con il meno tipografico U+2212 e spazio', () => {
    expect(formatEuro(-800)).toBe(nb(`${M} € 8`));
    expect(formatEuro(-1240, { decimals: 'always' })).toBe(nb(`${M} € 12,40`));
  });
  it("segno + per le entrate con sign 'always'", () => {
    expect(formatEuro(112, { sign: 'always' })).toBe(nb('+ € 1,12'));
    expect(formatEuro(0, { sign: 'always' })).toBe(nb('€ 0'));
  });
  it('rifiuta importi non interi', () => {
    expect(() => formatEuro(12.4)).toThrow();
  });
  it('testo per i campi modificabili: senza simbolo, 2 decimali, migliaia col punto', () => {
    expect(amountText(1240)).toBe('12,40');
    expect(amountText(124000)).toBe('1.240,00');
    expect(amountText(-800)).toBe('-8,00');
    expect(parseEuro(amountText(124050))).toBe(124050);
  });
});

describe('R1 · parseEuro', () => {
  it.each([
    ['12,40', 1240],
    ['339,10', 33910],
    ['1.240', 124000],
    ['1.240,50', 124050],
    ['12.4', 1240],
    ['12.40', 1240],
    ['€ 8', 800],
    ['0', 0],
    [' 62 ', 6200],
  ])('%s → %i', (input, cents) => {
    expect(parseEuro(input)).toBe(cents);
  });
  it.each(['', 'abc', '12,345', '-5', '1,2,3'])('%s non è valido', (input) => {
    expect(parseEuro(input)).toBeNull();
  });
});

describe('R1 · tastierino (come Revolut: euro interi, decimali dopo la virgola)', () => {
  const type = (keys: KeypadKey[], from = '') => keys.reduce(keypadType, from);
  it('5, 0, 0, 0 → € 5.000 (non € 50,00)', () => {
    expect(type(['5', '0', '0', '0'])).toBe('5000');
    expect(keypadCents('5000')).toBe(500000);
    expect(keypadDisplay('5000')).toBe('5.000');
  });
  it('1, 2, virgola, 5 → € 12,50; con 2 decimali → € 12,45', () => {
    expect(type(['1', '2', ',', '5'])).toBe('12,5');
    expect(keypadCents('12,5')).toBe(1250);
    expect(keypadCents(type(['1', '2', ',', '4', '5']))).toBe(1245);
  });
  it('la virgola si vede appena premuta e vale come intero', () => {
    expect(type(['1', '2', ','])).toBe('12,');
    expect(keypadDisplay('12,')).toBe('12,');
    expect(keypadCents('12,')).toBe(1200);
  });
  it('virgola come primo tasto → 0, ; una sola virgola; al massimo 2 decimali', () => {
    expect(type([',', '5'])).toBe('0,5');
    expect(keypadCents(type([',', '0', '5']))).toBe(5);
    expect(type(['1', ',', ',', '2'])).toBe('1,2');
    expect(type(['1', ',', '2', '3', '4'])).toBe('1,23');
  });
  it('zeri iniziali non si ripetono: 0, 0, 7 → 7', () => {
    expect(type(['0', '0', '7'])).toBe('7');
    expect(type(['0'])).toBe('0');
  });
  it('al massimo 6 cifre intere (€ 999.999)', () => {
    expect(type(['1', '2', '3', '4', '5', '6', '7'])).toBe('123456');
    expect(keypadDisplay('123456')).toBe('123.456');
  });
  it('cancella toglie l\'ultimo carattere, anche la virgola', () => {
    expect(keypadDelete('12,5')).toBe('12,');
    expect(keypadDelete('12,')).toBe('12');
    expect(keypadDelete('1')).toBe('');
    expect(keypadDelete('')).toBe('');
  });
  it('vuoto → 0 (€ 0)', () => {
    expect(keypadCents('')).toBe(0);
    expect(keypadDisplay('')).toBe('0');
  });
  it('importo già pronto in centesimi → testo modificabile', () => {
    expect(keypadText(1200)).toBe('12');
    expect(keypadText(1240)).toBe('12,40');
    expect(keypadText(5)).toBe('0,05');
    expect(keypadText(0)).toBe('');
    expect(keypadCents(keypadText(123456))).toBe(123456);
  });
  it('formatEuro con decimali sempre resta per il pulsante Salva: € 4,80', () => {
    expect(formatEuro(keypadCents(type(['4', ',', '8'])), { decimals: 'always' })).toBe(nb('€ 4,80'));
  });
});

describe('stepCents', () => {
  it('passo di 5 € agganciato ai multipli', () => {
    expect(stepCents(14049, 500, 1)).toBe(14500);
    expect(stepCents(14049, 500, -1)).toBe(14000);
    expect(stepCents(14000, 500, 1)).toBe(14500);
    expect(stepCents(14000, 500, -1)).toBe(13500);
  });
});

describe('importo corto dei vasi', () => {
  it('euro interi per difetto, negativi senza spazi', () => {
    expect(formatEuroShort(5650)).toBe('€\u00a056');
    expect(formatEuroShort(0)).toBe('€\u00a00');
    expect(formatEuroShort(-800)).toBe('−€8');
    expect(formatEuroShort(-801)).toBe('−€9');
  });
});
