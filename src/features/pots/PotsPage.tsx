import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurrentPeriod, useGoals, useLoans, usePeriods, usePotEvents, usePots, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { IconChevronRight } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { Tile } from '../../components/Symbol';
import { today } from '../../domain/clock';
import { potFlows, savingsWithLoans } from '../../domain/estimates';
import { GOALS_POT, monthlyTransfer, openGoals, reservedTotal } from '../../domain/goals';
import { totalDebt, totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { nextOpeningId } from '../../domain/periods';
import { potLines, type PotLine } from '../../domain/pots';
import { symbolFor } from '../../domain/symbols';
import type { Goal, Period, PotEvent } from '../../domain/types';
import { it } from '../../i18n/it';

/** Pocket (R30): i saldi di Revolut, con Metti / Prendi / Correggi. Prima stava in fondo alla Home. */
export function PotsPage() {
  const period = useCurrentPeriod();
  const pots = usePots();
  const loans = useLoans();
  const settings = useSettings();
  const periods = usePeriods();
  const goals = useGoals();
  const events = usePotEvents(period?.calendarStart ?? null, period?.calendarEnd ?? null);
  const [pot, setPot] = useState<PotTarget | null>(null);
  if (period === undefined || !pots || !loans || !settings || !periods || !goals || !events) return null;
  const owed = totalOwed(loans);
  // R31: Risparmi = Revolut (in verde, piccolo) + prestiti da riavere (il numero grande)
  const nowNote = (line: PotLine) => (line.id === 'savings' && owed > 0 ? it.pot.onRevolut(formatEuro(line.balance)) : undefined);
  return (
    <>
      <PageHeader full title={it.pot.title} />
      <PotsSection
        lines={potLines(pots, settings.monthlyItems)}
        goals={goals}
        goalsMonthly={monthlyTransfer(goals, nextOpeningId(periods, today(), settings.periodStartDay))}
        events={events}
        period={period}
        loansOwed={owed}
        debtsOwed={totalDebt(loans)}
        onOpen={(line) => setPot({ id: line.id, name: line.name, balance: line.balance, note: nowNote(line) })}
        noteOf={nowNote}
        shownOf={(line) => (line.id === 'savings' ? savingsWithLoans(line.balance, owed) : line.balance)}
      />
      <PotSheet target={pot} onClose={() => setPot(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null} />
    </>
  );
}

/** R30 · Pocket: saldo e, sotto, quanto è entrato e uscito nel mese. Tocco → Metti / Prendi / Correggi. */
function PotsSection({ lines, goals, goalsMonthly, events, period, loansOwed, debtsOwed, onOpen, noteOf, shownOf }: {
  lines: PotLine[]; goals: Goal[]; goalsMonthly: number; events: PotEvent[]; period: Period | null; loansOwed: number; debtsOwed: number; onOpen: (l: PotLine) => void;
  noteOf: (l: PotLine) => string | undefined;
  /** importo grande della riga (Risparmi: con i prestiti da riavere, R31) */
  shownOf: (l: PotLine) => number;
}) {
  // R34: la Pocket Obiettivi, subito dopo i Risparmi: il saldo è la somma degli obiettivi aperti.
  const goalsLine: PotLine = { id: GOALS_POT, name: it.goals.title, balance: reservedTotal(goals), icon: 'target' };
  const rows = [...lines.slice(0, 1), goalsLine, ...lines.slice(1)];
  const open = openGoals(goals).length;
  const total = rows.reduce((s, l) => s + shownOf(l), 0);
  const month = period?.name.toLowerCase() ?? '';
  return (
    <section aria-label={it.pot.title}>
      <div className="sec-head">
        <span className="sec-tag">{it.pot.total}</span>
        <span className="sec-total">{formatEuro(total)}</span>
      </div>
      <ul className="card pot-list">
        {rows.map((l) => {
          const f = period ? potFlows(events, l.id, period.calendarStart, period.calendarEnd) : { in: 0, out: 0 };
          const flows = [f.in > 0 ? `+ ${formatEuro(f.in)}` : null, f.out > 0 ? `− ${formatEuro(f.out)}` : null].filter(Boolean).join(' ');
          const body = (
            <>
              <Tile symbol={l.id === GOALS_POT ? 'target' : symbolFor(l)} tone={l.id === 'savings' ? 'save-1' : l.id === 'bills' ? 'committed' : l.id === GOALS_POT ? 'goal' : 'save-2'} />
              <span className="pot-row__text">
                <span className="pot-row__name">{l.name}</span>
                {noteOf(l) ? <span className="pot-row__now">{noteOf(l)}</span> : null}
                {l.id === GOALS_POT ? <span className="pot-row__detail">{[it.goals.count(open), goalsMonthly > 0 ? it.goals.perMonth(formatEuro(goalsMonthly)) : null].filter(Boolean).join(' · ')}</span> : null}
                {l.id === 'bills' ? <span className="pot-row__detail">{it.pot.billsDetail}</span> : flows ? <span className="pot-row__detail">{`${month}: ${flows}`}</span> : null}
              </span>
              <span className={shownOf(l) < 0 ? 'pot-row__amt is-over' : 'pot-row__amt'}>{formatEuro(shownOf(l))}</span>
              <IconChevronRight size={16} className="chev" />
            </>
          );
          return (
            <li key={l.id}>
              {l.id === GOALS_POT
                ? <Link to={routes.goals} className="pot-row">{body}</Link>
                : l.id === 'bills'
                ? <Link to={routes.bills} className="pot-row">{body}</Link>
                : <button type="button" className="pot-row" onClick={() => onOpen(l)} aria-label={it.pot.rowLabel(l.name, formatEuro(l.balance))}>{body}</button>}
            </li>
          );
        })}
        {loansOwed > 0 || debtsOwed > 0 ? (
          <li>
            <Link to={routes.loans} className="pot-row">
              <Tile symbol="hand-coins" tone="neutral" />
              <span className="pot-row__text">
                <span className="pot-row__name">{it.home.loansToGet}</span>
                {debtsOwed > 0 ? <span className="pot-row__detail">{it.home.youOwe(formatEuro(debtsOwed))}</span> : null}
              </span>
              <span className="pot-row__amt">{formatEuro(loansOwed)}</span>
              <IconChevronRight size={16} className="chev" />
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  );
}
