import type { CSSProperties } from 'react';
import { ENVELOPE_COLORS, colorName, colorVars, type EnvelopeColor } from '../domain/envelopeColor';
import { it } from '../i18n/it';
import { IconCheck } from './icons';

/**
 * Colore della busta: 10 cerchi (5 × 2). Quello scelto ha l'anello e la spunta; il nome è a destra
 * del titolo. Il colore non porta mai l'informazione da solo: nome e simbolo restano sempre.
 */
export function ColorPicker({ value, onChange }: { value: EnvelopeColor; onChange: (c: EnvelopeColor) => void }) {
  return (
    <div className="color-picker">
      <div className="color-picker__head">
        <span id="color-picker-title" className="color-picker__title">{it.color.title}</span>
        <span className="color-picker__name">{colorName(value)}</span>
      </div>
      <div className="color-picker__grid" role="group" aria-labelledby="color-picker-title">
        {ENVELOPE_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="color-picker__dot"
            style={colorVars(c.id) as CSSProperties}
            aria-pressed={c.id === value}
            aria-label={c.name}
            onClick={() => onChange(c.id)}
          >
            {c.id === value ? <IconCheck size={22} strokeWidth={2.6} /> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
