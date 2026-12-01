import { describe, expect, it } from 'vitest';
import { dragOffset, easeOutCubic, shouldDismiss, tweenCents } from './motionMath';

describe('animazioni · calcoli', () => {
  it('easeOutCubic parte da 0, arriva a 1 e a metà è già oltre metà strada', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });

  it('tweenCents: centesimi interi, esatto all\'arrivo, anche scendendo', () => {
    expect(tweenCents(23212, 22012, 0)).toBe(23212);
    expect(tweenCents(23212, 22012, 1)).toBe(22012);
    expect(tweenCents(23212, 22012, 0.5)).toBe(22162);
    expect(Number.isInteger(tweenCents(1, 2, 0.3))).toBe(true);
  });

  it('shouldDismiss: oltre il 30% dell\'altezza (max 160 px) o lanciato veloce', () => {
    expect(shouldDismiss(100, 300, 0)).toBe(true); // 30% di 300 = 90
    expect(shouldDismiss(80, 300, 0)).toBe(false);
    expect(shouldDismiss(160, 800, 0)).toBe(true); // tetto a 160
    expect(shouldDismiss(40, 800, 0.6)).toBe(true);
    expect(shouldDismiss(-20, 300, 2)).toBe(false);
  });

  it('dragOffset: segue in giù, resiste in su', () => {
    expect(dragOffset(50)).toBe(50);
    expect(dragOffset(-16)).toBe(-4);
    expect(dragOffset(-400)).toBe(-12);
  });
});
