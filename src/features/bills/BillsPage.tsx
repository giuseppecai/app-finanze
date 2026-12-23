import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useLoans, usePeople, usePeriods, usePeriodTransactions, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { BottomSheet } from '../../components/BottomSheet';
import { HeroFigures, HeroWater } from '../../components/HeroWater';
import { IconPlus } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { SegmentedControl } from '../../components/SegmentedControl';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import { markFixedReviewed, saveRecurring } from '../../db/repositories';
import { today } from '../../domain/clock';
import { addDays, formatLongDate } from '../../domain/dates';
import { FIXED_KINDS, fixedByKind, type FixedGroup } from '../../domain/fixedKinds';
import { annualCost, fixedThisMonth, reviewDue } from '../../domain/insights';
import { balanceWith } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { calendarPeriodFor, nextOpeningId } from '../../domain/periods';
import { mainRecurringEnvelope, recurringRows } from '../../domain/recurring';
import type { Bill, Cents, FixedKind, MonthlyItem, Recurring } from '../../domain/types';
import { it } from '../../i18n/it';
import { RecurringSheet } from '../recurring/RecurringSheet';
import { MonthlyItemSheet } from '../settings/MonthlyItemSheet';
import { BillSheet } from './BillSheet';
import { DueCard } from './DueCard';
import { FixedGroupCard } from './FixedGroupCard';

/**
 * Spese fisse (R16, R32): quanto esce ancora questo mese e se i soldi nella Pocket bastano, poi tutte le voci
 * per tipo. "Anno" fa i conti su dodici mesi.
 */
export function BillsPage() {
  const bills = useBills();
  const recurring = useRecurring();
  const envelopes = useEnvelopes();
  const people = usePeople();
  const loans = useLoans();
  const pots = usePots();
  const period = useCurrentPeriod();
  const txs = usePeriodTransactions(period?.id ?? null);
  const periods = usePeriods();
  const settings = useSettings();
  const [bill, setBill] = useState<Bill | 'new' | null>(null);
  /** R33: mese arretrato toccato nell'elenco */
  const [billMonth, setBillMonth] = useState<string | null>(null);
  const [sub, setSub] = useState<Recurring | 'new' | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** pagamento (affitto…) da creare o modificare */
  const [pay, setPay] = useState<MonthlyItem | 'new' | null>(null);
  /** R30: Correggi il saldo della Pocket Spese fisse */
  const [potTarget, setPotTarget] = useState<PotTarget | null>(null);
  const [view, setView] = useState<'month' | 'year'>('month');
  if (!bills || !recurring || !envelopes || !people || !loans || !pots || period === undefined || !txs || !periods || !settings) return null;

  const now = today();
  const startDay = settings.periodStartDay;
  const pocket = pots.find((p) => p.id === 'bills')?.balance ?? 0;
  const opening = nextOpeningId(periods, now, startDay);
  const range = period ?? calendarPeriodFor(now, startDay);
  const periodTxs = period ? txs : [];
  const month = fixedThisMonth({ recurrings: recurring, bills, items: settings.monthlyItems, period: range, periodTxs, today: now, pocket });
  const rows = recurringRows(recurring, range, periodTxs, now);
  const payments = settings.monthlyItems.filter((i) => i.kind === 'payment');
  const groups = fixedByKind(recurring, bills, settings.monthlyItems, now);
  const count = recurring.length + bills.length + payments.length;
  const nameOf = (id: string | null | undefined) => people.find((p) => p.id === id)?.name ?? it.movements.unknownPerson;
  const roommates = [...new Set(bills.map((b) => b.personId).filter((id): id is string => !!id))];
  const defaultEnvelope = mainRecurringEnvelope(recurring) ?? envelopes.find((e) => !e.archived)?.id ?? '';
  const year = Math.round(FIXED_KINDS.reduce((s, k) => s + groups[k].yearly, 0));
  // Quanto costerebbero in un anno gli abbonamenti in pausa.
  const paused = recurring.filter((r) => !r.active);
  const saved = Math.round(annualCost(paused.map((r) => ({ ...r, active: true })), []).subscriptions);

  const [title, accent] = count === 0 ? [it.fixedPage.none, it.fixedPage.noneAccent]
    : view === 'year' ? [it.fixedPage.yearTitle(formatEuro(year)), saved > 0 ? it.fixedPage.pausedSaves(formatEuro(saved)) : groups.subscription.entries.length > 0 ? it.fixedPage.stillUsing : it.fixedPage.noSubscriptions]
      : month.dueThisMonth > 0 ? [it.fixedPage.toPayTitle(formatEuro(month.dueThisMonth)), month.forLater < 0 ? it.fixedPage.missing(formatEuro(-month.forLater)) : it.fixedPage.covered]
        : [it.fixedPage.allPaid, it.fixedPage.fineUntil(formatLongDate(addDays(range.calendarEnd, 1)))];

  const openBill = (b: Bill, m: string) => { setBillMonth(m); setBill(b); };

  /** Pausa / Riattiva dalla lista, con Annulla. */
  async function toggle(r: Recurring) {
    try {
      await saveRecurring(db, { ...r, active: !r.active });
      const amount = formatEuro(Math.round(annualCost([{ ...r, active: true }], []).subscriptions));
      announce(r.active ? it.fixedPage.pausedToast(r.name, amount) : it.fixedPage.resumedToast(r.name), () => saveRecurring(db, r));
    } catch (e) {
      console.error(e);
      announce(it.recurring.error);
    }
  }

  return (
    <>
      <PageHeader
        full
        title={title}
        accent={accent}
        extra={(
          <>
            {count > 0 ? <span className="pay-chip">{it.fixedPage.count(count)}</span> : null}
            <button type="button" className="pill-button" onClick={() => setChoosing(true)}><IconPlus size={18} />{it.common.add}</button>
          </>
        )}
      />
      <div className="stack">
        <SegmentedControl
          label={it.kinds.viewLabel}
          options={[{ value: 'month', label: it.kinds.month }, { value: 'year', label: it.kinds.year }]}
          value={view}
          onChange={setView}
        />

        {view === 'month' ? (
          <MonthHero
            pocket={pocket}
            due={month.dueThisMonth}
            later={month.forLater}
            fromSalary={month.fromSalary}
            salaryName={payments.filter((p) => !p.archived).length === 1 && month.fromSalary === payments.find((p) => !p.archived)!.amount ? payments.find((p) => !p.archived)!.name : it.fixedPage.apart}
            onCorrect={() => setPotTarget({ id: 'bills', name: it.casa.title, balance: pocket, mode: 'correct' })}
          />
        ) : <YearHero groups={groups} year={year} salary={period?.salary ?? 0} />}

        {view === 'month' && groups.subscription.entries.length > 0 && reviewDue(recurring, settings.fixedReviewedAt, now) ? (
          <section className="card ask-card">
            <h2>{it.insights.reviewTitle}</h2>
            <p>{it.insights.reviewText(formatEuro(Math.round(groups.subscription.yearly)))}</p>
            <div className="ask-card__actions">
              <button type="button" className="soft-button" onClick={() => void markFixedReviewed(db, now)}>{it.insights.reviewDone}</button>
            </div>
          </section>
        ) : null}

        {view === 'month' && period ? (
          <DueCard
            bills={bills}
            rows={rows}
            txs={txs}
            current={period.id}
            laterNames={month.forLater > 0 ? month.laterNames : []}
            accountName={(id) => settings.accounts?.find((a) => a.id === id)?.name ?? null}
            onRegister={openBill}
          />
        ) : null}

        {count === 0 ? <p className="card page-empty">{it.casa.empty}</p> : null}
        {FIXED_KINDS.map((kind) => (
          <FixedGroupCard
            key={kind}
            group={groups[kind]}
            yearly={view === 'year'}
            rows={rows}
            bills={bills}
            payments={payments}
            current={range.id}
            opening={opening}
            startDay={startDay}
            now={now}
            personName={nameOf}
            accountName={(id) => settings.accounts?.find((a) => a.id === id)?.name ?? null}
            onOpenSub={setSub}
            onOpenBill={(b) => openBill(b, b.unpaid?.[0] ?? range.id)}
            onOpenPayment={setPay}
            onToggle={(r) => void toggle(r)}
          />
        ))}

        {roommates.map((id) => {
          const name = nameOf(id);
          const balance = balanceWith(loans, id);
          return (
            <Link key={id} to={`${routes.loans}?persona=${encodeURIComponent(id)}`} className="card link-card">
              <span className="person__avatar person-soft-0" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
              <span className="link-card__text">
                <b>{it.casa.withName(name)}</b>
                <span>{balance > 0 ? it.casa.owesYou(name, formatEuro(balance)) : balance < 0 ? it.casa.youOwe(name, formatEuro(-balance)) : it.casa.nothingPending}</span>
              </span>
              {balance === 0 ? <span className="pill-mark">{it.casa.even}</span> : null}
            </Link>
          );
        })}
        {count > 0 ? <p className="page-note">{it.casa.note}</p> : null}
      </div>

      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title={it.fixed.chooseTitle}>
        <div className="choose-kind">
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setSub('new'); }}>
            <span className="choose-kind__title">{it.fixed.chooseSubscription}</span>
            <span className="choose-kind__hint">{it.fixed.chooseSubscriptionHint}</span>
          </button>
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setBillMonth(null); setBill('new'); }}>
            <span className="choose-kind__title">{it.fixed.chooseBill}</span>
            <span className="choose-kind__hint">{it.fixed.chooseBillHint}</span>
          </button>
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setPay('new'); }}>
            <span className="choose-kind__title">{it.fixed.choosePayment}</span>
            <span className="choose-kind__hint">{it.fixed.choosePaymentHint}</span>
          </button>
        </div>
      </BottomSheet>

      <MonthlyItemSheet target={pay} kind="payment" onClose={() => setPay(null)} />
      <PotSheet target={potTarget} onClose={() => setPotTarget(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null} />
      <RecurringSheet target={sub} defaultEnvelopeId={defaultEnvelope} opening={opening} periodStartDay={startDay} onClose={() => setSub(null)} />
      <BillSheet
        target={bill}
        month={billMonth}
        periods={periods}
        people={people}
        loans={loans}
        hasPeriod={!!period}
        defaultPersonId={roommates[0] ?? null}
        opening={opening}
        onClose={() => setBill(null)}
      />
    </>
  );
}

/** Mese: quanto c'è nella Pocket Spese fisse. L'acqua è alta se basta per quello che deve ancora uscire. */
function MonthHero({ pocket, due, later, fromSalary, salaryName, onCorrect }: { pocket: Cents; due: Cents; later: Cents; fromSalary: Cents; salaryName: string; onCorrect: () => void }) {
  const cover = due > 0 ? Math.max(0, Math.min(1, pocket / due)) : pocket >= 0 ? 1 : 0;
  return (
    <HeroWater
      id="fixed:pocket"
      title={it.fixed.pocketTitle}
      pill={later < 0 ? it.fixedPage.pillMissing(formatEuro(-later)) : it.fixedPage.pillEnough}
      warn={later < 0}
      amount={pocket}
      level={cover * 0.85}
      sub={<><p>{it.fixedPage.onRevolutNow}</p><button type="button" className="glass-button" onClick={onCorrect}>{it.pot.correct}</button></>}
    >
      <HeroFigures
        items={[
          { name: it.fixed.heroLabel, value: formatEuro(-due) },
          { name: it.fixed.forLaterLabel, value: formatEuro(Math.max(0, later)) },
          ...(fromSalary > 0 ? [{ name: salaryName, value: formatEuro(fromSalary) }] : []),
        ]}
      />
    </HeroWater>
  );
}

/** Anno: il costo medio di un mese; l'acqua è la parte dello stipendio che se ne va. */
function YearHero({ groups, year, salary }: { groups: Record<FixedKind, FixedGroup>; year: Cents; salary: Cents }) {
  const monthly = Math.round(year / 12);
  const share = salary > 0 ? monthly / salary : null;
  return (
    <HeroWater
      id="fixed:year"
      title={it.fixedPage.yearHero}
      pill={share !== null ? it.fixedPage.ofSalary(Math.round(share * 100)) : null}
      amount={monthly}
      level={share ?? 0.4}
      sub={<p>{it.fixedPage.yearSub}</p>}
    >
      <HeroFigures items={FIXED_KINDS.map((k) => ({ name: it.kinds.plural[k], value: formatEuro(Math.round(groups[k].yearly / 100) * 100) }))} />
    </HeroWater>
  );
}
