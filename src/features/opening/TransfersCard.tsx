import { IconCheck } from '../../components/icons';
import { formatEuro } from '../../domain/money';
import type { ChecklistItem } from '../../domain/monthEnd';
import { isMoveDone, type OpeningDraft } from '../../domain/openingDraft';
import { it } from '../../i18n/it';

type Props = {
  moves: ChecklistItem[];
  done: OpeningDraft['done'];
  titleOf: (item: ChecklistItem) => string;
  onToggle: (item: ChecklistItem) => void;
};

/** Giroconti da fare su Revolut, da spuntare mano a mano. L'app non li esegue. */
export function TransfersCard({ moves, done, titleOf, onToggle }: Props) {
  const n = moves.filter((m) => isMoveDone(done, m)).length;
  return (
    <section id="giroconti" className="card card--notte moves" aria-labelledby="start-moves">
      <div className="hero-water__head">
        <h2 id="start-moves">{it.start.moves}</h2>
        <span className="pill-mark" role="status">{it.start.doneOf(n, moves.length)}</span>
      </div>
      <div className="moves__bar" aria-hidden="true"><i style={{ width: `${(n / moves.length) * 100}%` }} /></div>
      <ul>
        {moves.map((m) => (
          <li key={m.key}>
            <button type="button" aria-pressed={isMoveDone(done, m)} onClick={() => onToggle(m)}>
              <i><IconCheck size={16} strokeWidth={3} /></i>
              <span>{titleOf(m)}</span>
              <b>{formatEuro(Math.abs(m.amount))}</b>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
