import type { CSSProperties } from 'react';
import { IconCalendar, IconRepeat } from '../../components/icons';
import { SymbolIcon } from '../../components/Symbol';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { formatEuro } from '../../domain/money';
import { calendarWeeks, monthStats, spentByDay, spentSplit } from '../../domain/monthView';
import { expensesSummary } from '../../domain/movements';
import type { Envelope, Period, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

type Props = {
  period: Period;
  txs: Transaction[];
  envelopes: Envelope[];
  colors: Map<string, EnvelopeColor>;
  /** busta filtrata, o null per tutte */
  selected: string | null;
  onFilter: (id: string | null) => void;
  today: string;
};

/**
 * Redesign Viola · cima di Movimenti: calendario del mese colorato in base allo speso, barra divisa
 * tra le buste (ogni pezzo filtra), filtri con l'importo, tre riquadri.
 */
export function MonthPanel({ period, txs, envelopes, colors, selected, onFilter, today }: Props) {
  const summary = expensesSummary(selected ? txs.filter((t) => t.envelopeId === selected) : txs);
  const weeks = calendarWeeks(period.calendarStart, period.calendarEnd, spentByDay(txs, selected), today);
  const split = spentSplit(envelopes.map((e) => e.id), txs);
  const total = split.reduce((s, x) => s + x.spent, 0);
  const stats = monthStats(txs, period.calendarStart, period.calendarEnd, today, selected);
  const look = (id: string | null) => colorVars(id ? colors.get(id) : undefined) as CSSProperties;
  const name = (id: string) => envelopes.find((e) => e.id === id)?.shortName ?? '';
  const toggle = (id: string) => onFilter(selected === id ? null : id);

  return (
    <>
      <section className="cal card" style={look(selected)} aria-label={it.movements.calendarLabel(formatEuro(summary.total, { decimals: 'always' }))}>
        <p className="cal__head">{it.movements.summary(formatEuro(summary.total, { decimals: 'always' }), summary.count)}</p>
        <div className="cal__grid" role="grid">
          <div role="row" className="cal__row">
            {it.movements.weekdaysShort.map((d, i) => <span key={i} role="columnheader" className="cal__wd">{d}</span>)}
          </div>
          {weeks.map((w, i) => (
            <div key={i} role="row" className="cal__row">
              {w.map((c, j) => c.kind === 'blank'
                ? <span key={j} role="gridcell" className="cal__cell cal__cell--blank" />
                : (
                  <span
                    key={j}
                    role="gridcell"
                    className={`cal__cell lv-${c.level}${c.future ? ' is-future' : ''}${c.today ? ' is-today' : ''}`}
                    aria-label={it.movements.dayCell(c.day, formatEuro(c.spent, { decimals: 'always' }))}
                  >
                    {c.day}
                  </span>
                ))}
            </div>
          ))}
        </div>
        <div className="cal__legend" aria-hidden="true">
          <span className="cal__legend-today"><i />{it.movements.todayLegend}</span>
          <span className="cal__legend-scale">{it.movements.less}<i className="lv-1" /><i className="lv-2" /><i className="lv-3" /><i className="lv-4" />{it.movements.more}</span>
        </div>
      </section>

      {total > 0 ? (
        <div className="split-bar" role="group" aria-label={it.movements.filterLabel}>
          {split.filter((x) => x.spent > 0).map((x) => (
            <button
              key={x.id}
              type="button"
              className={selected && selected !== x.id ? 'split-bar__seg is-dim' : 'split-bar__seg'}
              style={{ ...look(x.id), flexGrow: x.spent }}
              aria-pressed={selected === x.id}
              aria-label={it.movements.filterSegment(name(x.id))}
              onClick={() => toggle(x.id)}
            />
          ))}
        </div>
      ) : null}

      <div className="filters" role="group" aria-label={it.movements.filterLabel}>
        <button type="button" className="filter-chip filter-chip--all" aria-pressed={selected === null} onClick={() => onFilter(null)}>
          {it.movements.all} <b>{formatEuro(total)}</b>
        </button>
        {envelopes.map((e) => {
          const s = split.find((x) => x.id === e.id)?.spent ?? 0;
          return (
            <button key={e.id} type="button" className="filter-chip" style={look(e.id)} aria-pressed={selected === e.id} onClick={() => toggle(e.id)}>
              <i aria-hidden="true" />{e.shortName} <b>{formatEuro(s)}</b>
            </button>
          );
        })}
      </div>

      <div className="stat-tiles">
        <div className="stat-tile">
          <span className="stat-tile__k"><IconCalendar size={14} />{it.movements.statPerDay}</span>
          <span className="stat-tile__v">{formatEuro(stats.perDay, { decimals: 'always' })}</span>
          <span className="stat-tile__n">{it.movements.statPerDayNote}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__k stat-tile__k--low"><SymbolIcon id="zap" size={14} />{it.movements.statImpulse}</span>
          <span className="stat-tile__v">{formatEuro(stats.impulse.total)}</span>
          <span className="stat-tile__n">{it.movements.statImpulseNote(stats.impulse.count, `${Math.round(stats.impulse.share * 100)}%`)}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__k"><IconRepeat size={14} />{it.movements.statAuto}</span>
          <span className="stat-tile__v">{formatEuro(stats.auto.total)}</span>
          <span className="stat-tile__n">{it.movements.statAutoNote(stats.auto.count)}</span>
        </div>
      </div>
    </>
  );
}
