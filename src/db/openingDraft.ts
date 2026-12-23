import { emptyDraft, parseDraft, type OpeningDraft } from '../domain/openingDraft';
import type { PeriodId } from '../domain/types';
import { isDemo } from './database';

const KEY = isDemo ? 'inizia-il-mese-demo' : 'inizia-il-mese';

// localStorage può mancare o essere pieno: la bozza è una comodità, non deve mai bloccare la schermata.
export function loadDraft(period: PeriodId): OpeningDraft {
  try {
    return parseDraft(localStorage.getItem(KEY), period);
  } catch {
    return emptyDraft(period);
  }
}

export function saveDraft(draft: OpeningDraft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft));
  } catch { /* resta solo sullo schermo */ }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch { /* niente da togliere */ }
}
