import { useState } from 'react';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { EnvelopePicker } from '../../components/EnvelopePicker';
import { db } from '../../db/database';
import { assignUnassigned } from '../../db/repositories';
import type { EnvelopeBalance } from '../../domain/envelopes';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import type { Cents } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  open: boolean;
  onClose: () => void;
  /** quanto c'è da assegnare (> 0 quando il pannello è aperto) */
  unassigned: Cents;
  /** buste del mese, in ordine */
  balances: readonly EnvelopeBalance[];
};

/** R26 · Sposta soldi "da assegnare" in una busta, solo per questo mese. */
export function AssignSheet({ open, onClose, unassigned, balances }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title={it.assign.title} subtitle={it.assign.intro(formatEuro(unassigned, { decimals: 'always' }))}>
      {open ? <AssignForm unassigned={unassigned} balances={balances} onDone={onClose} /> : null}
    </BottomSheet>
  );
}

function AssignForm({ unassigned, balances, onDone }: { unassigned: Cents; balances: readonly EnvelopeBalance[]; onDone: () => void }) {
  const active = balances.filter((b) => !b.envelope.archived);
  const [envelopeId, setEnvelopeId] = useState<string | null>(null);
  // proposto tutto quello che c'è: il caso più comune è "metti tutto in una busta"
  const [value, setValue] = useState(amountText(unassigned));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cents = parseEuro(value);
  const tooMuch = cents !== null && cents > unassigned;
  const validAmount = cents !== null && cents > 0 && !tooMuch;
  const chosen = active.find((b) => b.envelope.id === envelopeId) ?? null;
  const ready = validAmount && chosen !== null;

  async function save() {
    if (!ready || cents === null || !chosen) return;
    setSaving(true);
    setError(null);
    try {
      await assignUnassigned(db, chosen.envelope.id, cents);
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.assign.error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="entry__section">
        <p className="entry__label">{it.assign.envelope}</p>
        <EnvelopePicker
          label={it.assign.envelope}
          envelopes={active.map((b) => b.envelope)}
          remaining={Object.fromEntries(active.map((b) => [b.envelope.id, b.remaining]))}
          put={Object.fromEntries(active.map((b) => [b.envelope.id, b.put]))}
          value={envelopeId}
          onChange={setEnvelopeId}
        />
      </div>
      <AmountField
        id="assign-amount"
        large
        label={it.assign.amount}
        value={value}
        onChange={setValue}
        invalid={value.trim() !== '' && !validAmount}
      />
      {tooMuch ? <p className="outcome outcome--info" role="alert">{it.assign.tooMuch(formatEuro(unassigned, { decimals: 'always' }))}</p> : null}
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!ready || saving}>
        {ready && cents !== null && chosen ? it.assign.save(formatEuro(cents), chosen.envelope.shortName) : it.assign.saveIdle}
      </button>
    </form>
  );
}
