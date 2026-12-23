import { useState } from 'react';
import { usePotEvents } from '../app/data';
import { db } from '../db/database';
import { deletePotEvent, movePot } from '../db/repositories';
import { today } from '../domain/clock';
import { formatShortDate } from '../domain/dates';
import { amountText, formatEuro, parseEuro } from '../domain/money';
import type { Cents, PotEvent, PotEventReason } from '../domain/types';
import { it } from '../i18n/it';
import { AmountField } from './AmountField';
import { BottomSheet } from './BottomSheet';
import { SegmentedControl } from './SegmentedControl';
import { announce } from './Toast';

export type PotMode = 'put' | 'take' | 'correct';

export type PotTarget = {
  id: string;
  name: string;
  balance: Cents;
  /** azione con cui si apre (es. "Prendi" dal suggerimento in Home) */
  mode?: PotMode;
  /** importo proposto */
  amount?: Cents;
  reason?: PotEventReason;
};

type Props = {
  target: PotTarget | null;
  onClose: () => void;
  /** il mese aperto: i movimenti mostrati sono questi */
  from: string | null;
  to: string | null;
  /** nome e simbolo (solo dalla pagina Pocket) */
  onEdit?: { label: string; run: () => void };
};

/** R30 · Pocket: Metti, Prendi, Correggi. Il saldo lo decide Revolut: Correggi lo riscrive e basta. */
export function PotSheet({ target, onClose, from, to, onEdit }: Props) {
  return (
    <BottomSheet open={target !== null} onClose={onClose} title={target?.name ?? ''} subtitle={target ? it.pot.balance(formatEuro(target.balance, { decimals: 'always' })) : undefined}>
      {target ? <PotForm key={`${target.id}:${target.mode ?? ''}`} target={target} from={from} to={to} onDone={onClose} /> : null}
      {target && onEdit ? <button type="button" className="soft-button sheet-more" onClick={onEdit.run}>{onEdit.label}</button> : null}
    </BottomSheet>
  );
}

function PotForm({ target, from, to, onDone }: { target: PotTarget; from: string | null; to: string | null; onDone: () => void }) {
  const [mode, setMode] = useState<PotMode>(target.mode ?? 'put');
  const [value, setValue] = useState(target.amount ? amountText(target.amount) : mode === 'correct' ? amountText(target.balance) : '');
  const [reason, setReason] = useState<PotEventReason>(target.reason ?? 'budget');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const events = usePotEvents(from, to)?.filter((e) => e.potId === target.id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)) ?? [];

  const neg = mode === 'correct' && value.trim().startsWith('-');
  const abs = parseEuro(value.replace('-', ''));
  const cents = abs === null ? null : neg ? -abs : abs;
  // Prendi non va sotto zero (R30)
  const tooMuch = mode === 'take' && cents !== null && cents > Math.max(0, target.balance);
  const valid = cents !== null && !tooMuch && (mode === 'correct' ? cents !== target.balance : cents > 0);
  const after = cents === null ? null : mode === 'put' ? target.balance + cents : mode === 'take' ? target.balance - cents : cents;

  function switchMode(m: PotMode) {
    setMode(m);
    setError(null);
    setValue(m === 'correct' ? amountText(target.balance) : '');
  }

  async function save() {
    if (!valid || cents === null) return;
    setSaving(true);
    setError(null);
    try {
      const event = await movePot(db, target.id, mode === 'correct' ? { kind: 'correct', balance: cents } : { kind: mode, amount: cents, ...(mode === 'take' ? { reason } : {}) }, today());
      onDone();
      announce(
        mode === 'correct' ? it.pot.corrected(target.name)
          : mode === 'put' ? it.pot.moveOnRevolut(formatEuro(cents), it.pot.budgetName, target.name)
            : reason === 'budget' ? it.pot.moveOnRevolut(formatEuro(cents), target.name, it.pot.budgetName) : it.pot.taken(formatEuro(cents), target.name),
        () => deletePotEvent(db, event.id),
      );
    } catch (e) {
      console.error(e);
      setError(it.pot.error);
    } finally {
      setSaving(false);
    }
  }

  const label = mode === 'put' ? it.pot.put : mode === 'take' ? it.pot.take : it.pot.correct;
  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <SegmentedControl
        label={it.pot.actions}
        options={[{ value: 'put', label: it.pot.put }, { value: 'take', label: it.pot.take }, { value: 'correct', label: it.pot.correct }]}
        value={mode}
        onChange={switchMode}
      />
      <AmountField
        id="pot-amount"
        large
        label={mode === 'correct' ? it.pot.correctLabel : mode === 'put' ? it.pot.putLabel : it.pot.takeLabel}
        value={value}
        placeholder="0"
        onChange={setValue}
        invalid={value.trim() !== '' && (cents === null || tooMuch)}
      />
      {mode === 'take' ? (
        <div className="pot-reasons" role="radiogroup" aria-label={it.pot.reasonLabel}>
          {(['budget', 'expense', 'other'] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={reason === r} className="pot-reason" onClick={() => setReason(r)}>{it.pot.reasons[r]}</button>
          ))}
        </div>
      ) : null}
      <p className={tooMuch ? 'sheet-note is-over' : 'sheet-note'} aria-live="polite">
        {tooMuch ? it.pot.onlyThis(formatEuro(target.balance))
          : after !== null && valid ? it.pot.after(formatEuro(after)) : mode === 'correct' ? it.pot.correctHint : it.pot.now(formatEuro(target.balance))}
      </p>
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!valid || saving}>
        {valid && cents !== null ? it.pot.save(label, mode === 'correct' ? formatEuro(cents, { decimals: 'always' }) : formatEuro(cents)) : label}
      </button>
      {events.length > 0 ? (
        <section aria-labelledby="pot-events-title">
          <h3 id="pot-events-title" className="entry__label">{it.pot.eventsTitle}</h3>
          <ul className="pot-events">
            {events.map((e, i) => (
              <li key={e.id}>
                <span>
                  <span className="pot-events__title">{eventTitle(e)}</span>
                  <span className="pot-events__date">{formatShortDate(e.date)}</span>
                </span>
                <span className={e.amount < 0 ? 'pot-events__amt is-out' : 'pot-events__amt is-in'}>{formatEuro(e.amount, { sign: 'always' })}</span>
                {i === 0 && e.kind !== 'opening' && !e.goalId ? (
                  <button type="button" className="text-link" onClick={() => void deletePotEvent(db, e.id)}>{it.pot.undo}</button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </form>
  );
}

function eventTitle(e: PotEvent): string {
  // R34: soldi passati da o verso un obiettivo; si correggono dall'obiettivo
  if (e.goalId) return `${it.goals.title} · ${e.note}`;
  if (e.kind === 'opening') return it.pot.kinds.opening;
  if (e.kind === 'correct') return it.pot.kinds.correct;
  if (e.kind === 'take') return e.reason ? it.pot.takenFor[e.reason] : it.pot.kinds.take;
  return it.pot.kinds.put;
}
