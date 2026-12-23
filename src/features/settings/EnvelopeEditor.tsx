import { useState, type CSSProperties } from 'react';
import { ColorPicker } from '../../components/ColorPicker';
import { IconMinus, IconPlus, IconTrash } from '../../components/icons';
import { SymbolIcon } from '../../components/Symbol';
import { SymbolPicker } from '../../components/SymbolPicker';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { amountText, formatEuro, parseEuro, stepCents } from '../../domain/money';
import type { Cents } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  row: { id: string; name: string; cap: Cents; /** stima salvata: decide quanto è lungo il cursore */ saved: Cents; icon: string };
  detail: string;
  warn: boolean;
  color: EnvelopeColor;
  open: boolean;
  /** abbonamenti legati alla busta: finché ci sono non si può togliere */
  subscriptions: number;
  onToggle: () => void;
  onCap: (cap: Cents) => void;
  onIcon: (icon: string) => void;
  onColor: (color: EnvelopeColor) => void;
  /** assente (Benvenuto) = la busta non si può togliere da qui */
  onRemove?: () => void;
};

const STEP = 500;

/** Una busta in Imposta: chiusa mostra la stima, aperta si cambiano stima, simbolo e colore, o si toglie. */
export function EnvelopeEditor({ row, detail, warn, color, open, subscriptions, onToggle, onCap, onIcon, onColor, onRemove }: Props) {
  const [picking, setPicking] = useState(false);
  /** quello che stai scrivendo nel campo esatto; null = segue la stima */
  const [text, setText] = useState<string | null>(null);
  const invalid = text !== null && text.trim() !== '' && parseEuro(text) === null;
  const max = Math.max(30_000, Math.ceil((row.saved * 1.5) / 5_000) * 5_000, Math.ceil(row.cap / STEP) * STEP);
  const nudge = (dir: 1 | -1) => { setText(null); onCap(Math.max(0, stepCents(row.cap, STEP, dir))); };
  const panel = `busta-${row.id}-panel`;
  return (
    <li id={`busta-${row.id}`} className={open ? 'busta-row is-open' : 'busta-row'} style={colorVars(color) as CSSProperties}>
      <button type="button" className="busta-row__head" aria-expanded={open} aria-controls={panel} onClick={() => { setText(null); onToggle(); }}>
        <span className="busta-row__tile"><SymbolIcon id={row.icon} size={19} /></span>
        <span className="busta-row__text"><b>{row.name}</b>{detail ? <span className={warn ? 'is-over' : undefined}>{detail}</span> : null}</span>
        <span className="busta-row__amount">{formatEuro(row.cap)}</span>
      </button>
      {open ? (
        <div id={panel} className="busta-row__panel">
          <div className="busta-row__slide">
            <button type="button" className="stepper__button" aria-label={it.settings.minus5} disabled={row.cap <= 0} onClick={() => nudge(-1)}><IconMinus /></button>
            <input
              type="range"
              min={0}
              max={max / 100}
              step={5}
              value={row.cap / 100}
              aria-label={it.settings.stepper(row.name)}
              aria-valuetext={formatEuro(row.cap)}
              onChange={(e) => { setText(null); onCap(Math.round(Number(e.target.value) * 100)); }}
            />
            <button type="button" className="stepper__button" aria-label={it.settings.plus5} onClick={() => nudge(1)}><IconPlus size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="busta-row__exact">
            <label htmlFor={`${panel}-exact`}>{it.settings.exact}</label>
            <div className={invalid ? 'amount-field__box is-invalid' : 'amount-field__box'}>
              <span className="amount-field__currency" aria-hidden="true">€</span>
              <input
                id={`${panel}-exact`}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                value={text ?? amountText(row.cap)}
                aria-invalid={invalid || undefined}
                onChange={(e) => {
                  setText(e.target.value);
                  const cents = parseEuro(e.target.value);
                  if (cents !== null) onCap(cents);
                }}
                onBlur={() => setText(null)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
              />
            </div>
          </div>
          <ColorPicker value={color} onChange={onColor} />
          <div className="busta-row__actions">
            <button type="button" className="soft-button" onClick={() => setPicking(true)}>{it.settings.changeSymbol}</button>
            {onRemove && subscriptions === 0 ? <button type="button" className="soft-button" onClick={onRemove}><IconTrash />{it.settings.removeEnvelope}</button> : null}
          </div>
          {onRemove && subscriptions > 0 ? <p className="card-note">{it.settings.removeBlocked(subscriptions)}</p> : null}
        </div>
      ) : null}
      <SymbolPicker open={picking} name={row.name} current={row.icon} onPick={onIcon} onClose={() => setPicking(false)} />
    </li>
  );
}
