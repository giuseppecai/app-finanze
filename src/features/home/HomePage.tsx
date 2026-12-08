import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useGoals, useLastReconciliation, useLoans, usePeriods, usePeriodTransactions, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { EnvelopeRow } from '../../components/EnvelopeRow';
import { GoalRow } from '../../components/GoalRow';
import { IconCalendar, IconCompare, IconPlus } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { useCountUp } from '../../components/motion';
import { PotsCard } from '../../components/PotsCard';
import { Tile } from '../../components/Symbol';
import { billsToRegister } from '../../domain/bills';
import { today } from '../../domain/clock';
import { formatShortRange } from '../../domain/dates';
import { reviewDue } from '../../domain/insights';
import { freeSavings, openGoals, reservedTotal } from '../../domain/goals';
import { calendarPeriodFor } from '../../domain/periods';
import { overTotal, summarizePeriod } from '../../domain/envelopes';
import { totalDebt, totalOwed } from '../../domain/loans';
import { potLines, type PotLine } from '../../domain/pots';
import { formatEuro } from '../../domain/money';
import { daysAgo } from '../../domain/movements';
import { daysUntilSalary, isTimeToClose } from '../../domain/periods';
import { nextUpcomingCharge, recurringRows } from '../../domain/recurring';
import type { Bill, Envelope, Goal, Period, Settings } from '../../domain/types';
import { it } from '../../i18n/it';
import { AssignSheet } from './AssignSheet';
import { CoverSheet } from './CoverSheet';
import { BackupReminder } from './BackupReminder';
import { PaceStrip } from './PaceStrip';
import { ReconcileSheet } from './ReconcileSheet';

/** Ogni busta apre i Movimenti filtrati. */
function envelopeLink(envelope: Envelope): string {
  return `${routes.movements}?busta=${encodeURIComponent(envelope.id)}`;
}

export function HomePage() {
  const period = useCurrentPeriod();
  const envelopes = useEnvelopes();
  const pots = usePots();
  const loans = useLoans();
  const settings = useSettings();
  const periods = usePeriods();
  const bills = useBills();
  const goals = useGoals();
  if (period === undefined || !envelopes || !pots || !loans || !settings || !periods || !bills || !goals) return null;
  // Due soli concetti: le buste (soldi del Budget del mese) e le Pocket (soldi messi da parte, Bollette compresa).
  const lines = potLines(pots, settings.monthlyItems);
  // Primo avvio: prima la configurazione in 3 passi.
  if (!settings.onboardingDone && !period) return <Navigate to={routes.onboarding} replace />;

  return (
    <>
      <BackupReminder settings={settings} periods={periods} />
      {period ? (
        <CurrentPeriod
          period={period}
          envelopes={envelopes}
          cardReserve={settings.cardReserve}
          pots={lines}
          savings={pots.find((p) => p.id === 'savings')?.balance ?? 0}
          freeSavings={freeSavings(pots.find((p) => p.id === 'savings')?.balance ?? 0, goals)}
        />
      ) : <NoPeriod />}
      <GoalsSection goals={goals} current={period?.id ?? calendarPeriodFor(today(), settings.periodStartDay).id} savings={pots.find((p) => p.id === 'savings')?.balance ?? 0} />
      <PotsSection period={period} lines={lines} bills={bills} settings={settings} loansOwed={totalOwed(loans)} debtsOwed={totalDebt(loans)} reserved={reservedTotal(goals)} />
    </>
  );
}

/**
 * "Messi da parte": Risparmi, salvadanai e Spese fisse (apre le spese fisse: bollette da registrare,
 * altrimenti il prossimo addebito automatico).
 */
function PotsSection({ period, lines, bills, settings, loansOwed, debtsOwed, reserved }: { period: Period | null; lines: PotLine[]; bills: Bill[]; settings: Settings; loansOwed: number; debtsOwed: number; reserved: number }) {
  const txs = usePeriodTransactions(period?.id ?? null);
  const recurring = useRecurring();
  if (!txs || !recurring) return null;
  const toRegister = billsToRegister(bills, txs).length;
  const next = period ? nextUpcomingCharge(recurringRows(recurring, period, txs, today())) : null;
  const hint = !period
    ? null
    : toRegister > 0
      ? it.home.billsToRegister(toRegister)
      : reviewDue(recurring, settings.fixedReviewedAt, today())
        ? it.insights.reviewHome
      : next
        ? it.home.nextCharge(next.recurring.name, formatEuro(next.recurring.amount), next.status.inDays <= 0 ? it.recurring.status.today : next.status.inDays === 1 ? it.recurring.status.tomorrow : it.recurring.status.inDays(next.status.inDays))
        : bills.some((b) => b.active && b.frequency === 1) ? it.home.billsAllRegistered : null;
  return (
    <PotsCard
      lines={lines}
      loansOwed={loansOwed}
      debtsOwed={debtsOwed}
      links={{ bills: routes.bills, ...(reserved > 0 ? { savings: routes.goals } : {}) }}
      hints={{ bills: hint, savings: reserved > 0 ? it.goals.homeHint(formatEuro(reserved)) : null }}
    />
  );
}

/**
 * R27 · Obiettivi: cose da comprare con una parte dei Risparmi. Ogni riga apre l'obiettivo;
 * senza obiettivi una sola riga tratteggiata per crearne uno.
 */
function GoalsSection({ goals, current, savings }: { goals: Goal[]; current: string; savings: number }) {
  const active = openGoals(goals);
  const free = freeSavings(savings, goals);
  return (
    <section className="sec" aria-labelledby="goals-title">
      <SectionHead id="goals-title" title={it.goals.title} tag={it.goals.homeTag} />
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
      {free < 0 && active.length > 0 ? <p className="goals-warn" role="status">{it.goals.notEnough(formatEuro(-free))}</p> : null}
    </section>
  );
}

/** Intestazione di sezione: titolo a sinistra, etichetta a destra ("quanto resta"). */
function SectionHead({ id, title, tag }: { id: string; title: string; tag?: string }) {
  return (
    <div className="sec-head">
      <h2 id={id}>{title}</h2>
      {tag ? <span className="sec-tag">{tag}</span> : null}
    </div>
  );
}

/**
 * "€ 232,12" con i centesimi più piccoli, come nella card principale del redesign.
 * Dopo una spesa scorre dal valore visto prima al nuovo (lo screen reader legge subito quello vero).
 */
function HeroAmount({ cents }: { cents: number }) {
  const shown = useCountUp('home:spendable', cents);
  const text = formatEuro(shown, { decimals: 'always' });
  const [whole, dec] = text.split(',');
  return (
    <p className={cents < 0 ? 'hero-amount is-over' : 'hero-amount'}>
      <span className="visually-hidden">{formatEuro(cents, { decimals: 'always' })}</span>
      <span aria-hidden="true">{whole}<span className="cents">,{dec}</span></span>
    </p>
  );
}

/** R28 · "Buste sforate: − € X · Copri da Risparmi →", solo se almeno una busta da spendere è sotto zero. */
function CoverLine({ over, onCover }: { over: number; onCover: () => void }) {
  if (over <= 0) return null;
  const amount = formatEuro(-over, { decimals: 'always' });
  return (
    <button type="button" className="hero-unassigned hero-unassigned--button hero-cover" onClick={onCover} aria-label={it.cover.lineLabel(amount)}>
      <span>{it.cover.line(amount)}</span>
      <span className="hero-unassigned__action">{it.cover.action} →</span>
    </button>
  );
}

/**
 * R26 · "Da assegnare: € X" sotto "Puoi ancora spendere", solo quando non è zero.
 * Positivo → si tocca e si mette in una busta; negativo (entrata cancellata dopo averla assegnata) → solo avviso.
 */
function UnassignedLine({ cents, onAssign }: { cents: number; onAssign: () => void }) {
  if (cents === 0) return null;
  const amount = formatEuro(cents, { decimals: 'always' });
  if (cents < 0) {
    return <p className="hero-unassigned is-over">{it.home.unassigned(amount)} · {it.home.unassignedNegative}</p>;
  }
  return (
    <button type="button" className="hero-unassigned hero-unassigned--button" onClick={onAssign} aria-label={it.home.unassignedLabel(amount)}>
      <span>{it.home.unassigned(amount)}</span>
      <span className="hero-unassigned__action">{it.home.unassignedAction} →</span>
    </button>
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

function CurrentPeriod({ period, envelopes, cardReserve, pots, savings, freeSavings: free }: { period: Period; envelopes: Envelope[]; cardReserve: number | null; pots: PotLine[]; savings: number; freeSavings: number }) {
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const txs = usePeriodTransactions(period.id);
  const lastReconciliation = useLastReconciliation();
  if (!txs || lastReconciliation === undefined) return null;

  const now = today();
  const summary = summarizePeriod(envelopes, period, txs);
  const timeToClose = isTimeToClose(period, now);


  return (
    <>
      <PageHeader
        title={period.name}
        chip={{ icon: <IconCalendar />, text: it.home.salaryIn(daysUntilSalary(period, now)) }}
        muted={formatShortRange(period.calendarStart, period.calendarEnd)}
      />

      <section className="hero" aria-label={it.home.canSpend}>
        <p className="hero-label">{it.home.canSpend}</p>
        <HeroAmount cents={summary.spendable} />
        <CoverLine over={overTotal(summary.balances)} onCover={() => setCoverOpen(true)} />
        <UnassignedLine cents={summary.unassigned} onAssign={() => setAssignOpen(true)} />
        <button type="button" className="pill-btn" onClick={() => setReconcileOpen(true)}>
          <IconCompare />
          {it.reconcile.open}
        </button>
        <div className="hero-foot">
          {timeToClose ? (
            <Link to={routes.closing} className="hero-link">{it.home.closeMonth}</Link>
          ) : (
            <span>
              <span className={lastReconciliation ? 'dot' : 'dot dot--off'} aria-hidden="true" />
              {lastReconciliation
                ? it.home.lastReconcile(it.relativeDays(daysAgo(lastReconciliation.date, now)))
                : it.home.neverReconciled}
            </span>
          )}
        </div>
      </section>

      <PaceStrip period={period} txs={txs} balances={summary.balances} spendable={summary.spendable} today={now} />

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
        <SectionHead id="envelopes-title" title={it.home.envelopes} tag={it.home.envelopesTag} />
        <ul className="env-list">
          {summary.balances.map((b) => (
            <EnvelopeRow
              key={b.envelope.id}
              balance={b}
              to={envelopeLink(b.envelope)}
              meta={null}
            />
          ))}
        </ul>
      </section>

      <CoverSheet
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        balances={summary.balances}
        savings={savings}
        free={free}
      />

      <AssignSheet
        open={assignOpen && summary.unassigned > 0}
        onClose={() => setAssignOpen(false)}
        unassigned={summary.unassigned}
        balances={summary.balances}
      />

      <ReconcileSheet
        open={reconcileOpen}
        onClose={() => setReconcileOpen(false)}
        period={period}
        envelopesTotal={summary.envelopesTotal}
        unassigned={summary.unassigned}
        cardReserve={cardReserve}
        last={lastReconciliation}
        pots={pots}
      />
    </>
  );
}
