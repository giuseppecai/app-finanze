import { useState } from 'react';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { EnvelopePicker } from '../../components/EnvelopePicker';
import { db } from '../../db/database';
import { coverEnvelopeFromSavings } from '../../db/repositories';
import { mostOver, type EnvelopeBalance } from '../../domain/envelopes';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import type { Cents } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  open: boolean;
  onClose: () => void;
  /** buste del mese, in ordine */
  balances: readonly EnvelopeBalance[];
  /** saldo Risparmi nell'app */
  savings: Cents;
  /** Risparmi liberi (saldo − prenotati per gli obiettivi, R27) */
  free: Cents;
};

/** R28 · Prende soldi dai Risparmi per una busta sforata, solo per questo mese. */
export function CoverSheet({ open, onClose, balances, savings, free }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title={it.cover.title} subtitle={it.cover.intro}>
      {open ? <CoverForm balances={balances} savings={savings} free={free} onDone={onClose} /> : null}
    </BottomSheet>
  );
}

/** Quanto manca alla busta per tornare a zero (0 se non è sforata). */
const deficitOf = (b: EnvelopeBalance | undefined) => (b && b.remaining < 0 ? -b.remaining : 0);

function CoverForm({ balances, savings, free, onDone }: { balances: readonly EnvelopeBalance[]; savings: Cents; free: Cents; onDone: () => void }) {
  const active = balances.filter((b) => !b.envelope.archived && b.envelope.kind === 'spendable');
  const first = mostOver(active);
  const [envelopeId, setEnvelopeId] = useState<string | null>(first?.envelope.id ?? null);
  const [value, setValue] = useState(first ? amountText(deficitOf(first)) : '');
  /** finché l'importo non si tocca, segue la busta scelta */
  const [edited, setEdited] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cents = parseEuro(value);
  const valid = cents !== null && cents > 0;
  const chosen = active.find((b) => b.envelope.id === envelopeId) ?? null;
  const ready = valid && chosen !== null;

  function choose(id: string) {
    setEnvelopeId(id);
    if (!edited) {
      const d = deficitOf(active.find((b) => b.envelope.id === id));
      setValue(d > 0 ? amountText(d) : '');
    }
  }

  async function save() {
    if (!ready || cents === null || !chosen) return;
    setSaving(true);
    setError(null);
    try {
      await coverEnvelopeFromSavings(db, chosen.envelope.id, cents);
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.cover.error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="entry__section">
        <p className="entry__label">{it.cover.envelope}</p>
        <EnvelopePicker
          label={it.cover.envelope}
          envelopes={active.map((b) => b.envelope)}
          remaining={Object.fromEntries(active.map((b) => [b.envelope.id, b.remaining]))}
          put={Object.fromEntries(active.map((b) => [b.envelope.id, b.put]))}
          value={envelopeId}
          onChange={choose}
        />
      </div>
      <AmountField
        id="cover-amount"
        large
        label={it.cover.amount}
        value={value}
        onChange={(v) => { setValue(v); setEdited(true); }}
        invalid={value.trim() !== '' && !valid}
      />
      {valid && cents !== null ? (
        <p className="goal-sheet__note">
          {it.cover.savingsAfter(formatEuro(savings), formatEuro(savings - cents))} {it.cover.revolut(formatEuro(cents))}
        </p>
      ) : null}
      {valid && cents !== null && cents > free && free < savings ? (
        <p className="goals-warn" role="status">{it.cover.touchesGoals(formatEuro(cents - Math.max(0, free)))}</p>
      ) : null}
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!ready || saving}>
        {ready && cents !== null && chosen ? it.cover.save(formatEuro(cents), chosen.envelope.shortName) : it.cover.saveIdle}
      </button>
    </form>
  );
}
