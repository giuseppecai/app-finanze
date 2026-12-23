// I conti NUOVI della Home, in centesimi. Quelli che l'app fa gia' restano dove sono.

/** Quanto resta da spendere liberamente. Le buste impegnate (Casa, Rate) si tolgono per intero.
 *  buste: [{ tetto, speso, impegnata }] */
export function liberi(buste) {
  return buste.filter((b) => !b.impegnata).reduce((a, b) => a + b.tetto - b.speso, 0);
}

/** Quanto puoi spendere al giorno, in euro interi arrotondati per difetto. giorni conta anche oggi. */
export function alGiorno(liberiCent, giorni) {
  return Math.floor(Math.max(0, liberiCent) / 100 / Math.max(1, giorni));
}

/** "Se continui cosi'": il ritmo guarda solo i giorni gia' finiti, cosi' una spesa di oggi non lo stravolge.
 *  Con meno di 3 giorni finiti torna null: troppo presto per una previsione. */
export function previsione({ liberiCent, spesoPrimaDiOggi, giorniFiniti, giorni }) {
  if (giorniFiniti < 3) return null;
  const ritmo = spesoPrimaDiOggi / giorniFiniti;
  const finale = Math.round(liberiCent - ritmo * giorni);
  return { finale, finisceTraGiorni: finale < 0 ? Math.max(0, Math.floor(liberiCent / ritmo)) : null };
}

/** Percentuale di risparmio: si tolgono ANCHE le spese fisse. */
export function risparmio({ stipendio, fisse, buste, pocket }) {
  const cent = stipendio - fisse - buste - pocket;
  return { cent, percento: stipendio > 0 ? Math.round((cent / stipendio) * 100) : 0 };
}

/** Mesi che mancano a un obiettivo con una certa quota. */
export function mesiAllObiettivo(costo, messi, quota) {
  const manca = Math.max(0, costo - messi);
  return manca === 0 ? 0 : quota > 0 ? Math.ceil(manca / quota) : Infinity;
}

/** "aperitivo 12,50" -> { cent: 1250, busta }. ricordi: { "conad": "spesa" }, imparato dalle spese passate. */
export function leggiSpesa(testo, ricordi = {}) {
  const m = testo.match(/\d+(?:[.,]\d{1,2})?/);
  const cent = m ? Math.round(parseFloat(m[0].replace(',', '.')) * 100) : 0;
  const nome = (m ? testo.replace(m[0], '') : testo).replace(/€/g, '').trim();
  const chiave = Object.keys(ricordi).find((k) => nome.toLowerCase().includes(k));
  return { cent, nome, busta: chiave ? ricordi[chiave] : null };
}
