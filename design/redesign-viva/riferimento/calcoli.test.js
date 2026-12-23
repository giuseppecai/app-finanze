// node --test calcoli.test.js   (gli stessi numeri della Home disegnata)
import test from 'node:test';
import assert from 'node:assert/strict';
import { liberi, alGiorno, previsione, risparmio, mesiAllObiettivo, leggiSpesa } from './calcoli.js';

const b = (tetto, speso, impegnata = false) => ({ tetto: tetto * 100, speso: speso * 100, impegnata });
const buste = [b(100, 62), b(200, 131), b(50, 58), b(120, 45), b(120, 63, true), b(110, 89.5, true)];

test('liberi e al giorno', () => { assert.equal(liberi(buste), 17400); assert.equal(alGiorno(17400, 8), 21); assert.equal(alGiorno(-500, 8), 0); });
test('previsione', () => {
  assert.equal(previsione({ liberiCent: 17400, spesoPrimaDiOggi: 25000, giorniFiniti: 23, giorni: 8 }).finale, 8704);
  assert.equal(previsione({ liberiCent: 2400, spesoPrimaDiOggi: 25000, giorniFiniti: 23, giorni: 8 }).finisceTraGiorni, 2);
  assert.equal(previsione({ liberiCent: 47000, spesoPrimaDiOggi: 0, giorniFiniti: 0, giorni: 31 }), null);
});
test('previsione senza spese', () => assert.equal(previsione({ liberiCent: 47000, spesoPrimaDiOggi: 0, giorniFiniti: 5, giorni: 26 }).finale, 47000));
test('risparmio', () => assert.deepEqual(risparmio({ stipendio: 150000, fisse: 51550, buste: 70000, pocket: 7500 }), { cent: 20950, percento: 14 }));
test('obiettivo', () => { assert.equal(mesiAllObiettivo(8000, 2000, 1500), 4); assert.equal(mesiAllObiettivo(8000, 2000, 2000), 3); assert.equal(mesiAllObiettivo(80, 80, 0), 0); });
test('testo', () => assert.deepEqual(leggiSpesa('Conad 24,50', { conad: 'spesa' }), { cent: 2450, nome: 'Conad', busta: 'spesa' }));
