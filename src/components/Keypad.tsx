import { keypadDelete, keypadType, type KeypadKey } from '../domain/money';
import { it } from '../i18n/it';
import { IconBackspace } from './icons';

const KEYS: (KeypadKey | 'del')[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];

type Props = {
  /** testo digitato: "12", "12,", "12,5" (vedi keypadType) */
  value: string;
  onChange: (text: string) => void;
  /** Importo arrivato già pronto (modifica, Confronta): il primo tasto lo sostituisce invece di accodarsi. */
  replaceOnNextDigit?: boolean;
};

/** Tastierino 3 × 4 come Revolut: 1–9, virgola, 0, cancella. Le cifre sono euro, i decimali vanno dopo la virgola. */
export function Keypad({ value, onChange, replaceOnNextDigit = false }: Props) {
  return (
    <div className="keypad">
      {KEYS.map((key) =>
        key === 'del' ? (
          <button key={key} type="button" className="keypad__key keypad__key--fn" aria-label={it.entry.backspace} onClick={() => onChange(keypadDelete(value))}>
            <IconBackspace />
          </button>
        ) : (
          <button
            key={key}
            type="button"
            className={key === ',' ? 'keypad__key keypad__key--fn keypad__key--comma' : 'keypad__key'}
            aria-label={key === ',' ? it.entry.decimalComma : undefined}
            onClick={() => onChange(keypadType(replaceOnNextDigit ? '' : value, key))}
          >
            {key}
          </button>
        ),
      )}
    </div>
  );
}
