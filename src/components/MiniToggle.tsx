type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * Interruttore piccolo a due voci, da mettere sulla riga del titolo di una sezione
 * (Busta / Pocket, Presto io / Mi presta). Radio veri, area di tocco 44 px.
 */
export function MiniToggle<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="mini-toggle">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="mini-toggle__option" onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
