import { useState, type ReactNode } from 'react';
import { useEnvelopeTransactions } from '../app/data';
import { formatShortDate } from '../domain/dates';
import { biggestExpenses } from '../domain/insights';
import { formatEuro } from '../domain/money';
import { roundToEuro, type CapSuggestion } from '../domain/stats';
import type { Envelope, PeriodId } from '../domain/types';
import { it } from '../i18n/it';

type Props = {
  envelope: Envelope;
  suggestion: CapSuggestion;
  /** periodi in cui cercare le spese più grandi (gli ultimi 3) */
  periodIds: PeriodId[];
  /** pulsante o link "Porta il tetto a € X" */
  raise: ReactNode;
  /** "Tieni € Y": salva la scelta (o la prepara per la chiusura) */
  onKeep: () => void;
};

/**
 * R25 · Una busta che sfora spesso: alzare il tetto, oppure tenerlo e vedere le spese più grandi
 * degli ultimi 3 mesi, cioè dove tagliare.
 */
export function CapSuggestionCard({ envelope, suggestion, periodIds, raise, onKeep }: Props) {
  const [kept, setKept] = useState(false);
  const txs = useEnvelopeTransactions(kept ? envelope.id : null);
  const big = txs ? biggestExpenses(txs, envelope.id, periodIds) : [];

  if (kept) {
    return (
      <section className="card tight peach">
        <h2>{it.insights.keepTitle(envelope.name)}</h2>
        <p>{big.length === 0 ? it.insights.keepNone : it.insights.keepText(formatEuro(roundToEuro(suggestion.averageOver)))}</p>
        {big.length > 0 ? (
          <ul className="cut-list">
            {big.map((t) => (
              <li key={t.id}>
                <span><b>{t.note || envelope.name}</b>{formatShortDate(t.date)}</span>
                <strong>{formatEuro(t.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : null}
        <p role="status">{it.insights.keepDone}</p>
      </section>
    );
  }

  return (
    <section className="card tight peach">
      <h2>{it.history.oftenOver(envelope.name)}</h2>
      <p>{it.history.oftenOverText(suggestion.overMonths, suggestion.months, formatEuro(roundToEuro(suggestion.averageOver)), formatEuro(suggestion.suggestedCap))}</p>
      <div className="peach__actions">
        {raise}
        <button type="button" className="white-button" onClick={() => { setKept(true); onKeep(); }}>{it.insights.keepCap(formatEuro(envelope.cap))}</button>
      </div>
    </section>
  );
}
