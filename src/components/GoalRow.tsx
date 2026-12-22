import { Link } from 'react-router-dom';
import { goalProgress, goalStatus, missing } from '../domain/goals';
import { formatEuro } from '../domain/money';
import { symbolFor } from '../domain/symbols';
import type { Goal, PeriodId } from '../domain/types';
import { it } from '../i18n/it';
import { IconChevronRight } from './icons';
import { useFromLast } from './motion';
import { Tile } from './Symbol';

/** Testo di stato di un obiettivo (R27): "€ 20 al mese fino a marzo 2027", "Raggiunto…", "Scaduto…". */
export function goalStatusText(goal: Goal, current: PeriodId): string {
  const s = goalStatus(goal, current);
  if (s.kind === 'reached') return it.goals.statusReached;
  if (s.kind === 'overdue') return it.goals.statusOverdue(it.goals.month(goal.dueMonth));
  if (s.kind === 'manual') return it.goals.statusManual(formatEuro(missing(goal)));
  if (s.months === 0) return it.goals.statusLast(formatEuro(s.quota));
  return it.goals.statusSaving(formatEuro(s.quota), it.goals.month(goal.dueMonth));
}

type Props = {
  goal: Goal;
  /** il mese aperto (o quello di oggi) */
  current: PeriodId;
  to?: string;
  onClick?: () => void;
};

/**
 * Riga di un obiettivo: simbolo | nome e "€ 20 di € 80" / barra verde che si RIEMPIE verso il traguardo /
 * stato. Diversa dalle buste (che si svuotano) e dalle Pocket (solo saldo).
 */
export function GoalRow({ goal, current, to, onClick }: Props) {
  const status = goalStatus(goal, current);
  const text = goalStatusText(goal, current);
  const saved = formatEuro(goal.saved);
  const target = formatEuro(goal.target);
  const fill = useFromLast(`goal:${goal.id}`, goalProgress(goal));
  const label = it.goals.rowLabel(goal.name, saved, target, text);
  const body = (
    <>
      <Tile symbol={symbolFor(goal)} tone="goal" />
      <span className="goal-body">
        <span className="goal-top">
          <span className="goal-name">{goal.name}</span>
          <span className="goal-amt">{saved} <span className="est-of">{it.est.of(target)}</span></span>
        </span>
        <span className="goal-bar" aria-hidden="true"><i style={{ width: `${fill * 100}%` }} /></span>
        <span className={`goal-status is-${status.kind}`}>{text}</span>
      </span>
      <IconChevronRight size={16} className="goal-chev" />
    </>
  );
  const className = `goal-row is-${status.kind}`;
  if (to) return <Link to={to} className={className} aria-label={label}>{body}</Link>;
  return <button type="button" className={className} aria-label={label} onClick={onClick}>{body}</button>;
}
