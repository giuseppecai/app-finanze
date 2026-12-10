import { useState } from 'react';
import { ChipRow, initialOf } from '../../components/ChipRow';
import { db } from '../../db/database';
import { addPerson } from '../../db/repositories';
import { balanceWith } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import type { Loan, Person } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  people: readonly Person[];
  loans: readonly Loan[];
  value: string | null;
  onChange: (personId: string) => void;
};

/** Nuovo (＋), Prestito: persone in una fila che scorre ("ti deve € 40") e "+ Persona" in fondo. */
export function PersonChips({ people, loans, value, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  async function create() {
    if (name.trim() === '') return;
    const person = await addPerson(db, name);
    setName('');
    setAdding(false);
    onChange(person.id);
  }

  const items = people.map((p) => {
    const balance = balanceWith(loans, p.id);
    return {
      id: p.id, initial: initialOf(p.name), title: p.name, fill: null,
      sub: balance > 0 ? it.entry.owesYou(formatEuro(balance)) : balance < 0 ? it.entry.youOwe(formatEuro(-balance)) : it.entry.even,
    };
  });

  return (
    <>
      <ChipRow
        label={it.entry.personLabel}
        items={items}
        value={value}
        onChange={onChange}
        extra={adding ? null : <button type="button" className="choice-chip choice-chip--add" onClick={() => setAdding(true)}>{it.entry.addPerson}</button>}
      />
      {adding ? (
        <div className="person-picker__new">
          <input
            className="text-input"
            aria-label={it.entry.newPersonName}
            placeholder={it.entry.newPersonName}
            value={name}
            autoFocus
            enterKeyHint="done"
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
