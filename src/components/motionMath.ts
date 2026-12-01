// Calcoli puri delle animazioni (senza React né DOM): testabili con Vitest.

/** Rallenta verso la fine, come --ease-out: veloce all'inizio, morbido all'arrivo. t in [0, 1]. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/** Valore intermedio tra `from` e `to` al tempo `t` (0 → from, 1 → to), arrotondato all'intero (centesimi). */
export function tweenCents(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  return Math.round(from + (to - from) * easeOutCubic(t));
}

/**
 * Trascinare giù un pannello: si chiude se è sceso oltre il 30% della sua altezza (al massimo 160 px)
 * o se il dito l'ha lanciato in basso abbastanza veloce (≥ 0,5 px/ms).
 */
export function shouldDismiss(dy: number, height: number, velocity: number): boolean {
  if (dy <= 0) return false;
  return dy >= Math.min(160, height * 0.3) || velocity >= 0.5;
}

/** Spostamento mostrato mentre si trascina: verso il basso segue il dito, verso l'alto resiste (al massimo 12 px). */
export function dragOffset(dy: number): number {
  return dy >= 0 ? dy : -Math.min(12, Math.sqrt(-dy));
}
