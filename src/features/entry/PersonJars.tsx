import { useState } from 'react';
import { IconPlus } from '../../components/icons';
import { JarPicker } from '../../components/JarPicker';
import { db } from '../../db/database';
import { addPerson } from '../../db/repositories';
import { balanceWith } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import type { Cents, Loan, Person } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  people: readonly Person[];
  loans: readonly Loan[];
  value: string | null;
  /** quanto cambia il conto con la persona scelta (+ ti dovrà, − dovrai) */
  change: Cents;
  onChange: (personId: string) => void;
};

/** Nuovo (＋), Prestito: le persone come vasi, con il conto che cambia mentre scrivi, e "+ Persona" in fondo. */
export function PersonJars({ people, loans, value, change, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  async function create() {
    if (name.trim() === '') return;
    const person = await addPerson(db, name);
    setName('');
    setAdding(false);
    onChange(person.id);
  }

  const balances = people.map((p) => balanceWith(loans, p.id) + (p.id === value ? change : 0));
  const top = Math.max(1, ...balances.map(Math.abs));
  const items = people.map((p, i) => {
    const b = balances[i]!;
    return { id: p.id, title: p.name, fill: (Math.abs(b) / top) * 0.7, sub: b > 0 ? formatEuro(b) : b < 0 ? it.entry.jarYouOwe(formatEuro(-b)) : it.entry.jarEven };
  });

  return (
    <>
      <JarPicker
        label={it.entry.personLabel} items={items} value={value} onChange={onChange} max={4}
        extra={(
          <button type="button" className="jar jar--add" aria-expanded={adding} aria-label={it.entry.addPerson} onClick={() => setAdding((v) => !v)}>
            <span className="jar__glass"><IconPlus size={22} /></span>
            <span className="jar__name">{it.entry.personLabel}</span>
          </button>
        )}
      />
      {adding ? (
        <div className="person-picker__new">
          <input
            className="text-input" aria-label={it.entry.newPersonName} placeholder={it.entry.newPersonName} value={name} autoFocus enterKeyHint="done"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void create(); } }}
          />
          <button type="button" className="outcome__button outcome__button--dark" disabled={name.trim() === ''} onClick={() => void create()}>
            {it.entry.addPersonConfirm}
          </button>
        </div>
      ) : null}
    </>
  );
}
