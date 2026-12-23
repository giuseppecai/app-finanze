import type { CSSProperties } from 'react';
import { formatShortDate } from '../../domain/dates';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { formatEuro } from '../../domain/money';
import { calendarWeeks, spentByDay, spentSplit, weekWith, type CalendarCell } from '../../domain/monthView';
import type { Envelope, ISODate, Period, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

type CalendarProps = {
  period: Period;
  txs: Transaction[];
  /** busta filtrata, o null per tutte */
  envelope: Envelope | null;
  day: ISODate | null;
  full: boolean;
  today: ISODate;
  onDay: (day: ISODate | null) => void;
  onFull: (full: boolean) => void;
};

/** La settimana (o tutto il mese): più un giorno è acceso, più hai speso. Tocca un giorno per filtrare. */
export function MonthCalendar({ period, txs, envelope, day, full, today, onDay, onFull }: CalendarProps) {
  const weeks = calendarWeeks(period.calendarStart, period.calendarEnd, spentByDay(txs, envelope?.id ?? null), today);
  const week = weekWith(weeks, day ?? today);
  const shown = full ? weeks : [week];
  const hasToday = week.some((c) => c.kind === 'day' && c.today);
  const title = envelope?.name ?? (full ? it.movements.yourMonth : hasToday ? it.movements.thisWeek : it.movements.thatWeek);
  return (
    <section className="card--notte cal" aria-labelledby="cal-title">
      <div className="cal__head">
        <h2 id="cal-title">{title}</h2>
        {day ? <button type="button" className="cal__clear" onClick={() => onDay(null)}>{it.movements.clearDay}</button> : null}
      </div>
      <div className="cal__grid cal__wd" aria-hidden="true">{it.movements.weekdaysShort.map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="cal__grid">
        {shown.flat().map((c, i) => <DayCell key={c.kind === 'day' ? c.date : `v${i}`} cell={c} on={c.kind === 'day' && c.date === day} onDay={onDay} />)}
      </div>
      <div className="cal__foot">
        <span>{it.movements.calendarHint}</span>
        <button type="button" className="cal__more" aria-expanded={full} onClick={() => onFull(!full)}>{full ? it.movements.reduce : it.movements.wholeMonth}</button>
      </div>
    </section>
  );
}

function DayCell({ cell, on, onDay }: { cell: CalendarCell; on: boolean; onDay: (day: ISODate | null) => void }) {
  if (cell.kind === 'blank') return <span />;
  if (cell.future) return <span className="cal__day is-future">{cell.day}</span>;
  return (
    <button
      type="button" className={`cal__day lv-${cell.level}${cell.today ? ' is-today' : ''}`} aria-pressed={on}
      aria-label={it.movements.dayCell(formatShortDate(cell.date), formatEuro(cell.spent))} onClick={() => onDay(on ? null : cell.date)}
    >
      {cell.day}
    </button>
  );
}

type FilterProps = {
  txs: Transaction[];
  envelopes: Envelope[];
  colors: Map<string, EnvelopeColor>;
  selected: string | null;
  onFilter: (id: string | null) => void;
};

/** Barra divisa tra le buste e un pulsante per busta, dalla più spesa: tocca per filtrare, ritocca per togliere. */
export function EnvelopeFilter({ txs, envelopes, colors, selected, onFilter }: FilterProps) {
  const spent = spentSplit(envelopes.map((e) => e.id), txs).sort((a, b) => b.spent - a.spent);
  const look = (id: string) => colorVars(colors.get(id)) as CSSProperties;
  return (
    <>
      {spent.some((x) => x.spent > 0) ? (
        <div className="split-bar" aria-hidden="true">
          {spent.filter((x) => x.spent > 0).map((x) => (
            <i key={x.id} className={selected && selected !== x.id ? 'is-dim' : ''} style={{ ...look(x.id), flexGrow: x.spent }} />
          ))}
        </div>
      ) : null}
      <div className="env-filter" role="group" aria-label={it.movements.filterLabel}>
        {spent.map((x) => (
          <button key={x.id} type="button" style={look(x.id)} aria-pressed={selected === x.id} onClick={() => onFilter(selected === x.id ? null : x.id)}>
            <span><i aria-hidden="true" /><span>{envelopes.find((e) => e.id === x.id)?.shortName}</span></span>
            <b>{formatEuro(x.spent)}</b>
          </button>
        ))}
      </div>
    </>
  );
}
