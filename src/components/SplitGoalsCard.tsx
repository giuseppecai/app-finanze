import { db } from '../db/database';
import { splitGoalsFromSavings } from '../db/repositories';
import { today } from '../domain/clock';
import { formatEuro } from '../domain/money';
import type { Settings } from '../domain/types';
import { it } from '../i18n/it';
import { Tile } from './Symbol';

/** R34 · Una volta sola dopo l'aggiornamento: i soldi già segnati negli obiettivi sono ancora nei Risparmi? */
export function SplitGoalsCard({ settings }: { settings: Settings }) {
  const amount = settings.goalsToSplit ?? 0;
  if (amount <= 0) return null;
  const answer = (fromSavings: boolean) => void splitGoalsFromSavings(db, fromSavings, today());
  return (
    <section className="insight goals-split" aria-labelledby="split-goals-title">
      <Tile symbol="target" tone="goal" />
      <div className="insight__body">
        <h2 id="split-goals-title" className="insight__title">{it.goals.splitTitle}</h2>
        <p className="insight__text">{it.goals.splitText(formatEuro(amount))}</p>
        <div className="insight__actions">
          <button type="button" className="insight__action insight__action--primary" onClick={() => answer(true)}>{it.goals.splitYes}</button>
          <button type="button" className="insight__action" onClick={() => answer(false)}>{it.goals.splitNo}</button>
        </div>
      </div>
    </section>
  );
}
