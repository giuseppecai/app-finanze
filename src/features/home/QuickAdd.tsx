import { useRef, useState, type FormEvent } from 'react';
import { useAllTransactions } from '../../app/data';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import { addTransaction, deleteTransaction } from '../../db/repositories';
import { sortEnvelopesForPicker } from '../../domain/entry';
import { formatEuro } from '../../domain/money';
import { guessEnvelope, readQuickEntry } from '../../domain/quickEntry';
import type { Envelope, ISODate } from '../../domain/types';
import { it } from '../../i18n/it';

/** "aperitivo 12,50" e Invio: una spesa di oggi (R37). La busta la propone dalle spese passate. */
export function QuickAdd({ envelopes, today }: { envelopes: Envelope[]; today: ISODate }) {
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const saving = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const typing = text.trim() !== '';
  const past = useAllTransactions(typing);
  const entry = readQuickEntry(text);
  const envelopeId = chosen ?? guessEnvelope(entry.note, past ?? [], envelopes);
  const envelope = envelopes.find((e) => e.id === envelopeId);
  const ready = entry.amount !== null && !!envelope;

  async function add(e: FormEvent) {
    e.preventDefault();
    if (saving.current) return;
    if (entry.amount === null || !envelope) {
      setHint(entry.amount === null ? it.quick.needAmount : it.quick.needEnvelope);
      if (entry.amount === null) input.current?.focus();
      return;
    }
    saving.current = true;
    try {
      const tx = await addTransaction(db, {
        type: 'expense', amount: entry.amount, envelopeId: envelope.id, note: entry.note, date: today, card: 'quotidiano', source: 'manual',
        recurringId: null, personId: null, loanAllocations: null, billId: null,
      });
      input.current?.blur(); // chiude la tastiera: si vede il messaggio
      setText('');
      setChosen(null);
      setHint('');
      announce(it.entry.saved(formatEuro(tx.amount), envelope.shortName), () => deleteTransaction(db, tx.id));
    } catch (err) {
      console.error(err);
      setHint(it.quick.error);
    } finally {
      saving.current = false;
    }
  }

  return (
    <form className="quick" onSubmit={(e) => void add(e)}>
      <div className="quick__box">
        <input
          ref={input} value={text} aria-label={it.quick.label} placeholder={it.quick.placeholder} autoComplete="off" enterKeyHint="done"
          onChange={(e) => { setText(e.target.value); setHint(''); if (e.target.value.trim() === '') setChosen(null); }}
        />
        <button type="submit" className={ready ? 'quick__add is-ready' : 'quick__add'}>{it.quick.add}</button>
      </div>
      {typing ? (
        <div className="quick__chips" role="group" aria-label={it.quick.chooseEnvelope}>
          {sortEnvelopesForPicker(envelopes, past ?? [], today).map((e) => (
            <button key={e.id} type="button" aria-pressed={e.id === envelopeId} onClick={() => { setChosen(e.id); setHint(''); }}>{e.shortName}</button>
          ))}
        </div>
      ) : null}
      <p className="quick__hint" role="status">{hint}</p>
    </form>
  );
}
