import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useGoals, usePeriodTransactions, usePeriods, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { AmountField } from '../../components/AmountField';
import { IconChevronRight } from '../../components/icons';
import { InfoBox } from '../../components/InfoBox';
import { MonthHeader } from '../../components/MonthHeader';
import { Stepper } from '../../components/Stepper';
import { Tile } from '../../components/Symbol';
import { db } from '../../db/database';
import { startPeriod } from '../../db/repositories';
import { accountPayments, otherAccountsRecurring, salaryAccountPlan } from '../../domain/accounts';
import { billsTransfer, carryUnpaid } from '../../domain/bills';
import { today } from '../../domain/clock';
import { formatLongRange } from '../../domain/dates';
import { netSpent } from '../../domain/envelopes';
import { openingSavings } from '../../domain/estimates';
import { goalsQuotaItem, missing, openGoals, suggestedQuota } from '../../domain/goals';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import { transferChecklist, type ChecklistItem } from '../../domain/monthEnd';
import { activeEnvelopes, itemQuotas, planOpening, withCaps } from '../../domain/opening';
import { calendarPeriodById, nextPeriodToStart } from '../../domain/periods';
import { savedSubscriptions } from '../../domain/recurring';
import type { Cents, IntentionOutcome } from '../../domain/types';
import { it } from '../../i18n/it';

/**
 * R29 · Inizia il mese, in una schermata: stipendio, spese fisse (calcolate), stime per busta,
 * quote delle Pocket. Quello che resta va in Risparmi. Sotto, i giroconti da fare su Revolut (da leggere).
 */
export function OpeningPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const current = useCurrentPeriod();
  const periods = usePeriods();
  const envelopes = useEnvelopes();
  const settings = useSettings();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(current?.id ?? null);
  const bills = useBills();
  const pots = usePots();
  const goals = useGoals();
  /** R34: quanto metti in ogni obiettivo (assente = la cifra proposta) */
  const [goalAmounts, setGoalAmounts] = useState<Record<string, Cents>>({});
  const [salaryText, setSalaryText] = useState('');
  const [caps, setCaps] = useState<Record<string, Cents> | null>(null);
  const [quotaTexts, setQuotaTexts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (current === undefined || !periods || !envelopes || !settings || !recurring || !txs || !bills || !pots || !goals) return null;
  // C'è un mese aperto: prima "Com'è andata".
  if (current && params.get('chiuso') !== '1') return <Navigate to={routes.closing} replace />;

  const now = today();
  const startDay = settings.periodStartDay;
  const last = periods.reduce<(typeof periods)[number] | null>((a, p) => (!a || p.id > a.id ? p : a), null);
  const target = nextPeriodToStart(last, now, startDay);
  // Conti esterni sul mese di calendario: il pezzo in anticipo (stipendio prima del 27) l'ha coperto il mese prima.
  const calendarTarget = calendarPeriodById(target.id, startDay);
  const active = activeEnvelopes(envelopes);
  const capsNow = caps ?? Object.fromEntries(active.map((e) => [e.id, e.cap]));
  const prevName = current?.name.toLowerCase() ?? null;

  const salary = parseEuro(salaryText);
  const salaryOk = salary !== null && salary > 0;

  // Spese fisse: giroconto nella Pocket Spese fisse + pagamenti (affitto) + abbonamenti da altri conti.
  // R33: le bollette del mese che si chiude, se non registrate, restano da pagare insieme alle nuove.
  const carried = current ? carryUnpaid(bills, txs, current.id) : bills;
  const billsInfo = billsTransfer(carried, pots.find((p) => p.id === 'bills')?.balance ?? 0, target.id, savedSubscriptions(recurring, target.id, startDay, target.calendarStart));
  const otherRecurring = otherAccountsRecurring(recurring, calendarTarget);
  const quotaOf = (id: string, fallback: Cents) => {
    const t = quotaTexts[id];
    if (t === undefined) return fallback;
    if (t.trim() === '') return 0;
    return parseEuro(t) ?? fallback;
  };
  const quotaInvalid = Object.values(quotaTexts).some((t) => t.trim() !== '' && parseEuro(t) === null);
  // R35: solo quelli che accantonano e a cui manca ancora qualcosa
  const goalList = openGoals(goals).filter((g) => g.saving !== false && missing(g) > 0);
  const goalQuotas = Object.fromEntries(goalList.map((g) => [g.id, goalAmounts[g.id] ?? suggestedQuota(g, target.id)]));
  const goalItem = goalsQuotaItem(goals, goalQuotas, it.goals.title);
  const goalTotal = goalItem.reduce((s, q) => s + q.amount, 0);
  const quotas = itemQuotas(settings.monthlyItems).map((q) => (q.item.kind === 'pot' ? { ...q, amount: quotaOf(q.item.id, q.amount) } : q));
  const payments = quotas.filter((q) => q.item.kind === 'payment').reduce((s, q) => s + q.amount, 0);
  const potQuotas = quotas.filter((q) => q.item.kind === 'pot');
  const potTotal = potQuotas.reduce((s, q) => s + q.amount, 0);
  const fixed = billsInfo.amount + payments + otherRecurring;
  const estimates = Object.values(capsNow).reduce((s, c) => s + c, 0);
  const toSavings = openingSavings(salary ?? 0, fixed, estimates, potTotal + goalTotal);

  // Giroconti da fare su Revolut: solo da leggere.
  const opening = planOpening(salary ?? 0, withCaps(envelopes, capsNow), [...quotas, ...goalItem], billsInfo.amount, otherRecurring);
  const salaryAccount = salaryAccountPlan(settings, salary ?? 0, settings.salaryAccountId ? accountPayments(settings.salaryAccountId, recurring, quotas, calendarTarget) : []);
  const moves = salaryOk ? transferChecklist(opening, null, salaryAccount).filter((i) => i.amount !== 0) : [];

  function titleOf(item: ChecklistItem): string {
    if (item.kind === 'leave') return it.opening.leaveTitle(salaryAccount?.account.name ?? '');
    if (item.kind === 'move') return it.opening.moveTitle(salaryAccount?.account.name ?? '');
    if (item.item) return item.item.kind === 'payment' ? it.opening.payTitle(item.item.name) : item.item.name;
    return it.accounts[item.to] ?? '';
  }

  async function start() {
    if (!salaryOk || salary === null || quotaInvalid) return;
    setSaving(true);
    setError(null);
    try {
      await startPeriod(db, {
        salary,
        quotas: Object.fromEntries(quotas.map((q) => [q.item.id, q.amount])),
        goalQuotas,
        caps: capsNow,
        today: now,
        savingsGoal: 0,
        intention: params.get('proposito'),
        intentionOutcome: (['done', 'partly', 'no'] as const).find((o) => o === params.get('esito')) ?? null as IntentionOutcome | null,
        keepCaps: (params.get('tieni') ?? '').split(',').filter(Boolean),
      });
      navigate(routes.home, { replace: true });
    } catch (e) {
      console.error(e);
      setError(it.opening.error);
      setSaving(false);
    }
  }

  return (
    <div className="flow">
      <MonthHeader title={it.opening.title(target.name.toLowerCase())} subtitle={formatLongRange(target.calendarStart, target.calendarEnd)} />

      <AmountField id="salary" large label={it.start.salary(Number(target.calendarStart.slice(8, 10)))} placeholder={it.opening.salaryPlaceholder} value={salaryText} onChange={setSalaryText} invalid={salaryText !== '' && !salaryOk} />

      <Link to={routes.bills} className="card link-row start-fixed">
        <Tile symbol="receipt" />
        <span className="link-row__text">
          <span className="link-row__title">{it.start.fixed}</span>
          <span className="link-row__detail">{it.start.fixedDetail(formatEuro(billsInfo.amount), formatEuro(payments + otherRecurring))}</span>
        </span>
        <span className="start-fixed__amt">{formatEuro(fixed)}</span>
        <IconChevronRight className="chev" />
      </Link>

      <section className="sec" aria-labelledby="start-env">
        <div className="sec-head"><h2 id="start-env">{it.start.estimates}</h2><span className="sec-tag">{formatEuro(estimates)}</span></div>
        <ul className="card opening-list">
          {active.map((e) => (
            <li key={e.id} className="opening-list__row">
              <span className="opening-env">
                <span>
                  <span className="opening-list__name">{e.shortName || e.name}</span>
                  {current && prevName ? (
                    <small className="start-prev">{it.start.prev(prevName, formatEuro(netSpent(e.id, txs)), formatEuro(current.allocations[e.id] ?? 0))}</small>
                  ) : null}
                </span>
              </span>
              <Stepper label={it.caps.stepperLabel(e.name)} value={capsNow[e.id] ?? e.cap} onChange={(c) => setCaps({ ...capsNow, [e.id]: c })} />
            </li>
          ))}
        </ul>
      </section>

      {potQuotas.length > 0 ? (
        <section className="card goal-field goal-quotas" aria-label={it.start.pots}>
          <p className="goal-field__title">{it.start.pots}</p>
          {potQuotas.map((q) => (
            <AmountField
              key={q.item.id}
              id={`quota-${q.item.id}`}
              label={q.item.name}
              placeholder="0"
              value={quotaTexts[q.item.id] ?? amountText(q.amount)}
              onChange={(v) => setQuotaTexts((t) => ({ ...t, [q.item.id]: v }))}
              invalid={(quotaTexts[q.item.id] ?? '').trim() !== '' && parseEuro(quotaTexts[q.item.id]!) === null}
            />
          ))}
        </section>
      ) : null}

      {goalList.length > 0 ? (
        <section className="sec" aria-labelledby="start-goals">
          <div className="sec-head"><h2 id="start-goals">{it.goals.title}</h2><span className="sec-tag">{formatEuro(goalTotal)}</span></div>
          <ul className="card opening-list">
            {goalList.map((g) => (
              <li key={g.id} className="opening-list__row">
                <span className="opening-env">
                  <span>
                    <span className="opening-list__name">{g.name}</span>
                    <small className="start-prev">{it.goals.missingOf(formatEuro(missing(g)))}</small>
                  </span>
                </span>
                <Stepper label={g.name} value={goalQuotas[g.id] ?? 0} onChange={(c) => setGoalAmounts({ ...goalAmounts, [g.id]: c })} />
              </li>
            ))}
          </ul>
          <p className="muted-note goals-hint">{it.goals.quotaHint(formatEuro(goalTotal))}</p>
        </section>
      ) : null}

      <section className="hero" aria-label={it.start.resultLabel}>
        <p className="hero__label">{it.start.resultLabel}</p>
        <p className={toSavings < 0 ? 'hero__amount hero__amount--medium is-over' : 'hero__amount hero__amount--medium'}>
          {salaryOk ? formatEuro(toSavings) : '—'}
        </p>
        <div className="hero-foot">
          <span>
            {salaryOk
              ? toSavings < 0
                ? it.start.short(formatEuro(-toSavings))
                : it.start.sum(formatEuro(salary!), formatEuro(fixed), formatEuro(estimates), formatEuro(potTotal + goalTotal))
              : it.start.needSalary}
          </span>
        </div>
      </section>

      {moves.length > 0 ? (
        <section className="sec" aria-labelledby="start-moves">
          <div className="sec-head"><h2 id="start-moves">{it.start.moves}</h2></div>
          <ul className="card due-list">
            {moves.map((m) => (
              <li key={m.key} className="due-row start-move">
                <span className="due-name">{titleOf(m)}</span>
                <span className={m.warn ? 'due-amt is-over' : 'due-amt'}>{formatEuro(m.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {error ? <InfoBox>{error}</InfoBox> : null}
      <div className="flow__spacer" />
      <button type="button" className="primary-button" disabled={!salaryOk || quotaInvalid || saving} onClick={() => void start()}>
        {salaryOk ? it.start.go(target.name.toLowerCase()) : it.opening.needSalary}
      </button>
    </div>
  );
}
