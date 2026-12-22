import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopeColors, useEnvelopes, useGoals, useLoans, usePeriods, usePeriodTransactions, usePotEvents, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { EstimateRow } from '../../components/EstimateRow';
import { GoalRow } from '../../components/GoalRow';
import { IconCalendar, IconChevronRight, IconPlus } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { useCountUp } from '../../components/motion';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { Tile } from '../../components/Symbol';
import { billsToRegister, unpaidMonths } from '../../domain/bills';
import { today } from '../../domain/clock';
import { formatShortRange, parseISODate } from '../../domain/dates';
import { estimateRows, monthOverview, monthProgress, potFlows, savingsWithLoans, suggestedTake } from '../../domain/estimates';
import { openGoals } from '../../domain/goals';
import { totalDebt, totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { calendarPeriodFor, daysUntilSalary, isTimeToClose } from '../../domain/periods';
import { potLines, type PotLine } from '../../domain/pots';
import { recurringRows } from '../../domain/recurring';
import { symbolFor } from '../../domain/symbols';
import type { Bill, Envelope, Goal, Period, PotEvent, Recurring, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { BackupReminder } from './BackupReminder';

/** Ogni busta apre i Movimenti filtrati. */
function envelopeLink(envelope: Envelope): string {
  return `${routes.movements}?busta=${encodeURIComponent(envelope.id)}`;
}

/**
 * Home (R29): quanto hai speso, busta per busta, contro la stima; le scadenze delle spese fisse;
 * gli obiettivi; le Pocket con Metti / Prendi / Correggi (R30).
 */
export function HomePage() {
  const period = useCurrentPeriod();
  const envelopes = useEnvelopes();
  const pots = usePots();
  const loans = useLoans();
  const settings = useSettings();
  const periods = usePeriods();
  const bills = useBills();
  const goals = useGoals();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(period?.id ?? null);
  const events = usePotEvents(period?.calendarStart ?? null, period?.calendarEnd ?? null);
  const [pot, setPot] = useState<PotTarget | null>(null);
  if (period === undefined || !envelopes || !pots || !loans || !settings || !periods || !bills || !goals || !recurring || !txs || !events) return null;
  // Primo avvio: prima la configurazione in 3 passi.
  if (!settings.onboardingDone && !period) return <Navigate to={routes.onboarding} replace />;

  const now = today();
  const lines = potLines(pots, settings.monthlyItems);
  const savings = lines.find((l) => l.id === 'savings');
  const owed = totalOwed(loans);
  // R31: Risparmi = Revolut (in verde, piccolo) + prestiti da riavere (il numero grande)
  const nowNote = (line: PotLine) => (line.id === 'savings' && owed > 0 ? it.pot.onRevolut(formatEuro(line.balance)) : undefined);
  const shownOf = (line: PotLine) => (line.id === 'savings' ? savingsWithLoans(line.balance, owed) : line.balance);
  const openPot = (line: PotLine, extra: Partial<PotTarget> = {}) => setPot({ id: line.id, name: line.name, balance: line.balance, note: nowNote(line), ...extra });

  return (
    <>
      <BackupReminder settings={settings} periods={periods} />
      {period ? (
        <CurrentPeriod
          period={period}
          envelopes={envelopes}
          txs={txs}
          onTake={(amount) => savings && openPot(savings, { mode: 'take', amount, reason: 'budget' })}
        />
      ) : <NoPeriod />}
      {period ? <DueSection period={period} recurring={recurring} bills={bills} txs={txs} now={now} /> : null}
      <GoalsSection goals={goals} current={period?.id ?? calendarPeriodFor(now, settings.periodStartDay).id} />
      <PotsSection lines={lines} events={events} period={period} loansOwed={owed} debtsOwed={totalDebt(loans)} onOpen={openPot} noteOf={nowNote} shownOf={shownOf} />
      <PotSheet target={pot} onClose={() => setPot(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null} />
    </>
  );
}

/** Intestazione di sezione: titolo a sinistra, etichetta a destra. */
function SectionHead({ id, title, tag }: { id: string; title: string; tag?: string }) {
  return (
    <div className="sec-head">
      <h2 id={id}>{title}</h2>
      {tag ? <span className="sec-tag">{tag}</span> : null}
    </div>
  );
}

function CurrentPeriod({ period, envelopes, txs, onTake }: { period: Period; envelopes: Envelope[]; txs: Transaction[]; onTake: (amount: number) => void }) {
  const colors = useEnvelopeColors();
  const now = today();
  const rows = estimateRows(envelopes, period, txs);
  const overview = monthOverview(rows);
  const progress = monthProgress(period, now);
  const spentShown = useCountUp('home:spent', overview.spent);
  const timeToClose = isTimeToClose(period, now);

  return (
    <>
      <PageHeader
        title={period.name}
        chip={{ icon: <IconCalendar />, text: it.est.day(progress.day, progress.days) }}
        muted={formatShortRange(period.calendarStart, period.calendarEnd)}
      />

      <section className="hero" aria-label={it.est.spentLabel}>
        <p className="hero-label">{it.est.spentLabel}</p>
        <p className="hero-amount">
          <span className="visually-hidden">{formatEuro(overview.spent, { decimals: 'always' })}</span>
          <span aria-hidden="true">{formatEuro(spentShown, { decimals: 'always' }).split(',')[0]}<span className="cents">,{formatEuro(spentShown, { decimals: 'always' }).split(',')[1]}</span></span>
          <span className="hero-amount__of">{it.est.estimate(formatEuro(overview.estimate))}</span>
        </p>
        <span className={overview.spent > overview.estimate ? 'hero-bar is-over' : 'hero-bar'} aria-hidden="true">
          <i style={{ width: `${overview.estimate > 0 ? Math.min(100, (spentShown / overview.estimate) * 100) : 0}%` }} />
          <u style={{ left: `${Math.min(100, progress.fraction * 100)}%` }} />
        </span>
        <p className={overview.over.length > 0 ? 'hero-over' : 'hero-text'}>
          {overview.overTotal > 0
            ? it.est.overLine(formatEuro(overview.overTotal), overview.over.length)
            : overview.over.length > 0 ? it.est.overCount(overview.over.length) : it.est.allWithin}
        </p>
        <div className="hero-foot">
          {timeToClose ? (
            <Link to={routes.closing} className="hero-link">{it.home.closeMonth}</Link>
          ) : (
            <span>{it.home.salaryIn(daysUntilSalary(period, now))}</span>
          )}
          {overview.overTotal > 0 ? (
            <button type="button" className="hero-link hero-link--take" onClick={() => onTake(suggestedTake(overview.overTotal))}>{it.est.takeAction} →</button>
          ) : null}
        </div>
      </section>

      {period.intention ? (
        <section className="card intention-card intention-card--row" aria-label={it.insights.intentionOf(period.name.toLowerCase())}>
          <Tile symbol="star" tone="save-1" size="sm" />
          <span>
            <span className="intention-card__label">{it.insights.intentionOf(period.name.toLowerCase())}</span>
            <span className="intention-card__text">{period.intention}</span>
          </span>
        </section>
      ) : null}

      <section className="sec" aria-labelledby="envelopes-title">
        <SectionHead id="envelopes-title" title={it.home.envelopes} tag={it.est.tag} />
        <ul className="est-list">
          {rows.map((r) => <EstimateRow key={r.envelope.id} row={r} pace={progress.fraction} to={envelopeLink(r.envelope)} color={colors.get(r.envelope.id)} />)}
        </ul>
        <p className="est-legend">{it.est.legend}</p>
      </section>
    </>
  );
}

function monthName(id: string): string {
  return it.months.long[Number(id.slice(5, 7)) - 1] ?? id;
}

/** Le scadenze delle spese fisse ancora da pagare in questo mese (abbonamenti e bollette da registrare). */
function DueSection({ period, recurring, bills, txs, now }: { period: Period; recurring: Recurring[]; bills: Bill[]; txs: Transaction[]; now: string }) {
  const subs = recurringRows(recurring, period, txs, now).filter((r) => r.status.kind === 'upcoming' && r.recurring.active);
  const toRegister = billsToRegister(bills, txs, period.id);
  // Le bollette arretrate in cima, con accanto quella del mese in corso (R33).
  const items = [
    ...subs.map((r) => ({ id: r.recurring.id, first: false, note: '', name: r.recurring.name, amount: r.recurring.amount, date: r.date ?? r.shownDate, icon: symbolFor(r.recurring) })),
    ...toRegister.map(({ bill: b, month, late }) => ({
      id: `${b.id}-${month}`, first: unpaidMonths(b).length > 0, note: late ? it.casa.toRegisterOf(monthName(month)) : it.est.toRegister,
      name: b.name, amount: b.estimate, date: null as string | null, icon: 'receipt',
    })),
  ].sort((a, b) => Number(b.first) - Number(a.first) || (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const total = items.reduce((s, i) => s + i.amount, 0);
  return (
    <section className="sec" aria-labelledby="due-title">
      <SectionHead id="due-title" title={it.est.dueTitle} tag={items.length > 0 ? it.est.dueTag(formatEuro(total)) : undefined} />
      <ul className="card due-list">
        {items.length === 0 ? <li className="due-empty">{it.est.dueNone}</li> : null}
        {items.slice(0, 5).map((i) => {
          const d = i.date ? parseISODate(i.date) : null;
          return (
            <li key={i.id} className="due-row">
              {d ? <span className="due-date"><b>{d.d}</b>{it.months.short[d.m - 1]}</span> : <Tile symbol={i.icon} tone="busta" />}
              <span className="due-name">{i.name}{i.date ? null : <small>{i.note}</small>}</span>
              <span className="due-amt">{formatEuro(i.amount)}</span>
            </li>
          );
        })}
        <li>
          <Link to={routes.bills} className="due-more">{it.est.dueAll}<IconChevronRight size={16} /></Link>
        </li>
      </ul>
    </section>
  );
}

/** R31 · Obiettivi: cose da comprare, ognuna con quanto hai messo da parte. */
function GoalsSection({ goals, current }: { goals: Goal[]; current: string }) {
  const active = openGoals(goals);
  return (
    <section className="sec" aria-labelledby="goals-title">
      <SectionHead id="goals-title" title={it.goals.title} />
      {active.length > 0 ? (
        <>
          <ul className="goal-card">
            {active.map((g) => (
              <li key={g.id}><GoalRow goal={g} current={current} to={`${routes.goals}?obiettivo=${encodeURIComponent(g.id)}`} /></li>
            ))}
          </ul>
          <Link to={`${routes.goals}?nuovo=1`} className="goal-add goal-add--compact">
            <IconPlus size={18} />{it.goals.newGoal}
          </Link>
        </>
      ) : (
        <Link to={`${routes.goals}?nuovo=1`} className="goal-add">
          <Tile symbol="plus" tone="goal" />
          <span className="goal-add__text">
            <span className="goal-add__title">{it.goals.emptyTitle}</span>
            <span className="goal-add__detail">{it.goals.emptyDetail}</span>
          </span>
        </Link>
      )}
    </section>
  );
}

/** R30 · Pocket: saldo e, sotto, quanto è entrato e uscito nel mese. Tocco → Metti / Prendi / Correggi. */
function PotsSection({ lines, events, period, loansOwed, debtsOwed, onOpen, noteOf, shownOf }: {
  lines: PotLine[]; events: PotEvent[]; period: Period | null; loansOwed: number; debtsOwed: number; onOpen: (l: PotLine) => void;
  noteOf: (l: PotLine) => string | undefined;
  /** importo grande della riga (Risparmi: con i prestiti da riavere, R31) */
  shownOf: (l: PotLine) => number;
}) {
  const total = lines.reduce((s, l) => s + shownOf(l), 0);
  const month = period?.name.toLowerCase() ?? '';
  return (
    <section className="sec" aria-labelledby="pots-title">
      <div className="sec-head">
        <h2 id="pots-title">{it.pot.title}</h2>
        <span className="sec-total">{formatEuro(total)}</span>
      </div>
      <ul className="card pot-list">
        {lines.map((l) => {
          const f = period ? potFlows(events, l.id, period.calendarStart, period.calendarEnd) : { in: 0, out: 0 };
          const flows = [f.in > 0 ? `+ ${formatEuro(f.in)}` : null, f.out > 0 ? `− ${formatEuro(f.out)}` : null].filter(Boolean).join(' ');
          const body = (
            <>
              <Tile symbol={symbolFor(l)} tone={l.id === 'savings' ? 'save-1' : l.id === 'bills' ? 'committed' : 'save-2'} />
              <span className="pot-row__text">
                <span className="pot-row__name">{l.name}</span>
                {noteOf(l) ? <span className="pot-row__now">{noteOf(l)}</span> : null}
                {l.id === 'bills' ? <span className="pot-row__detail">{it.pot.billsDetail}</span> : flows ? <span className="pot-row__detail">{`${month}: ${flows}`}</span> : null}
              </span>
              <span className={shownOf(l) < 0 ? 'pot-row__amt is-over' : 'pot-row__amt'}>{formatEuro(shownOf(l))}</span>
              <IconChevronRight size={16} className="chev" />
            </>
          );
          return (
            <li key={l.id}>
              {l.id === 'bills'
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

function NoPeriod() {
  return (
    <>
      <PageHeader title={it.appName} />
      <section className="hero">
        <p className="hero-label">{it.home.noPeriodTitle}</p>
        <p className="hero-text">{it.home.noPeriodText}</p>
        <div className="hero-foot">
          <Link to={routes.opening} className="hero-link">{it.home.noPeriodAction}</Link>
        </div>
      </section>
    </>
  );
}
