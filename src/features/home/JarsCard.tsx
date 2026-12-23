import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useEnvelopeColors } from '../../app/data';
import { routes } from '../../app/routes';
import { IconChevronRight } from '../../components/icons';
import { useFromLast } from '../../components/motion';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import { moveEstimateInMonth } from '../../db/repositories';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import type { EstimateRow } from '../../domain/estimates';
import { coverSource, worstOver } from '../../domain/freeToSpend';
import { formatEuro } from '../../domain/money';
import { it } from '../../i18n/it';

type Props = {
  rows: EstimateRow[];
  periodId: string;
  /** il mese è sopra la stima: si può prendere dai Risparmi (R30) */
  onTake: (() => void) | null;
};

/** Le buste da spendere come vasi: quanto resta. Tocco → dettaglio, movimenti e "Copri da…" (R36). */
export function JarsCard({ rows, periodId, onTake }: Props) {
  const colors = useEnvelopeColors();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = rows.find((r) => r.envelope.id === picked) ?? worstOver(rows) ?? rows[0];
  if (!selected) return null;
  const rich = coverSource(rows, selected);
  const name = selected.envelope.shortName;
  const text = selected.over ? it.jars.over(name, formatEuro(selected.diff)) : it.jars.left(name, formatEuro(selected.spent), formatEuro(selected.estimate));

  async function cover(from: EstimateRow) {
    if (busy) return;
    setBusy(true);
    const [a, b, amount] = [from.envelope.id, selected!.envelope.id, selected!.diff];
    try {
      setPicked(b);
      await moveEstimateInMonth(db, periodId, a, b, amount);
      announce(it.jars.covered(formatEuro(amount), from.envelope.shortName, name), () => moveEstimateInMonth(db, periodId, b, a, amount));
    } catch (e) {
      console.error(e);
      announce(it.quick.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card home-card" aria-labelledby="envelopes-title">
      <div className="home-card__head"><h2 id="envelopes-title">{it.home.envelopes}</h2><span>{it.jars.tag}</span></div>
      <div className={rows.length === 5 ? 'jars jars--five' : 'jars'}>
        {rows.map((r) => (
          <Jar key={r.envelope.id} row={r} color={colors.get(r.envelope.id)} on={r === selected} onPick={() => setPicked(r.envelope.id)} />
        ))}
      </div>
      <div className="jar-note">
        <Link to={`${routes.movements}?busta=${encodeURIComponent(selected.envelope.id)}`} className="jar-note__text" aria-label={it.jars.openLabel(text)}>
          <span>{text}</span><IconChevronRight size={16} />
        </Link>
        {rich ? <button type="button" className="jar-note__cover" disabled={busy} onClick={() => void cover(rich)}>{it.jars.cover(rich.envelope.shortName)}</button> : null}
      </div>
      {onTake ? <button type="button" className="home-card__secondary" onClick={onTake}>{it.est.takeAction}</button> : null}
    </section>
  );
}

function Jar({ row, color, on, onPick }: { row: EstimateRow; color: EnvelopeColor | undefined; on: boolean; onPick: () => void }) {
  const left = -row.diff;
  const fill = useFromLast(`jar:${row.envelope.id}`, row.estimate > 0 ? Math.min(100, Math.max(0, (left / row.estimate) * 100)) : 0);
  // Nel vaso euro interi (per difetto): i centesimi stanno nella riga sotto.
  const short = formatEuro(Math.floor(left / 100) * 100).replace(/\u00a0/g, left < 0 ? '' : '\u00a0');
  return (
    <button type="button" className={row.over ? 'jar is-over' : 'jar'} style={colorVars(color) as CSSProperties} aria-pressed={on} aria-label={it.jars.jarLabel(row.envelope.name, formatEuro(left))} onClick={onPick}>
      <span className="jar__glass"><span className="jar__level" style={{ height: `${fill}%` }} /><span className="jar__left">{short}</span></span>
      <span className="jar__name">{row.envelope.shortName}</span>
    </button>
  );
}
