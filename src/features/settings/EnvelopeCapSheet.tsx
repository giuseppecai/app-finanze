import { useState } from 'react';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { IconMinus, IconPlus } from '../../components/icons';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { amountText, parseEuro, stepCents } from '../../domain/money';
import type { Cents } from '../../domain/types';
import { it } from '../../i18n/it';

export type CapTarget = { id: string; name: string; cap: Cents; symbol: string };

type Props = {
  target: CapTarget | null;
  onClose: () => void;
  onApply: (id: string, cap: Cents, icon: string) => void;
};

const STEP = 500;

/** Benvenuto · stima e simbolo di una busta (in Imposta la busta si apre nell'elenco: EnvelopeEditor). */
export function EnvelopeCapSheet({ target, onClose, onApply }: Props) {
  const [icon, setIcon] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const symbol = icon ?? target?.symbol ?? 'tag';
  const close = () => { setIcon(null); onClose(); };
  return (
    <BottomSheet open={target !== null} onClose={close} title={target?.name ?? ''} lead={target ? <TileEdit symbol={symbol} onClick={() => setPicking(true)} /> : null}>
      {target ? <CapForm key={target.id} cap={target.cap} onApply={(c) => { onApply(target.id, c, symbol); close(); }} /> : null}
      {target ? <SymbolPicker open={picking} name={target.name} current={symbol} onPick={setIcon} onClose={() => setPicking(false)} /> : null}
    </BottomSheet>
  );
}

function CapForm({ cap, onApply }: { cap: Cents; onApply: (c: Cents) => void }) {
  const [value, setValue] = useState(amountText(cap));
  const cents = parseEuro(value);
  const nudge = (dir: 1 | -1) => setValue(amountText(Math.max(0, stepCents(cents ?? cap, STEP, dir))));
  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); if (cents !== null) onApply(cents); }}>
      <div className="cap-editor">
        <button type="button" className="stepper__button cap-editor__nudge" aria-label={it.settings.minus5} disabled={(cents ?? 0) <= 0} onClick={() => nudge(-1)}>
          <IconMinus />
        </button>
        <AmountField id="cap-value" large label={it.settings.capPerMonth} value={value} onChange={setValue} invalid={value !== '' && cents === null} />
        <button type="button" className="stepper__button cap-editor__nudge" aria-label={it.settings.plus5} onClick={() => nudge(1)}>
          <IconPlus size={18} strokeWidth={2.2} />
        </button>
      </div>
      <p className="muted-note">{it.settings.capHint}</p>
      <button type="submit" className="primary-button" disabled={cents === null}>{it.settings.applyCap}</button>
    </form>
  );
}
