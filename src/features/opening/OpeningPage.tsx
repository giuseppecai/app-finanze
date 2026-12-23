import { useState, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useGoals, usePeriodTransactions, usePeriods, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { HeroFigures, HeroWater } from '../../components/HeroWater';
import { IconChevronRight } from '../../components/icons';
import { InfoBox } from '../../components/InfoBox';
import { PageHeader } from '../../components/PageHeader';
import { Stepper } from '../../components/Stepper';
import { db } from '../../db/database';
import { clearDraft, loadDraft, saveDraft } from '../../db/openingDraft';
import { startPeriod } from '../../db/repositories';
import { accountPayments, otherAccountsRecurring, salaryAccountPlan } from '../../domain/accounts';
import { billsTransfer, carryUnpaid } from '../../domain/bills';
import { today } from '../../domain/clock';
import { formatLongRange } from '../../domain/dates';
import { colorVars, envelopeColors } from '../../domain/envelopeColor';
import { netSpent } from '../../domain/envelopes';
import { openingSavings } from '../../domain/estimates';
import { goalsQuotaItem, missing, openGoals, suggestedQuota } from '../../domain/goals';
import { formatEuro, parseEuro } from '../../domain/money';
import { transferChecklist, type ChecklistItem } from '../../domain/monthEnd';
import { isMoveDone, toggleMove, type OpeningDraft } from '../../domain/openingDraft';
import { activeEnvelopes, itemQuotas, planOpening, withCaps } from '../../domain/opening';
import { calendarPeriodById, nextPeriodToStart } from '../../domain/periods';
import { savedSubscriptions } from '../../domain/recurring';
import type { Bill, Envelope, Goal, IntentionOutcome, Period, Pot, Recurring, Settings, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { TransfersCard } from './TransfersCard';

/** R29 · Inizia il mese. Se c'è un mese aperto si passa prima da "Com'è andata". */
export function OpeningPage() {
  const [params] = useSearchParams();
  const current = useCurrentPeriod();
  const periods = usePeriods();
  const envelopes = useEnvelopes();
  const settings = useSettings();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(current?.id ?? null);
  const bills = useBills();
  const pots = usePots();
  const goals = useGoals();
  if (current === undefined || !periods || !envelopes || !settings || !recurring || !txs || !bills || !pots || !goals) return null;
  if (current && params.get('chiuso') !== '1') return <Navigate to={routes.closing} replace />;
  const last = periods.reduce<Period | null>((a, p) => (!a || p.id > a.id ? p : a), null);
  const target = nextPeriodToStart(last, today(), settings.periodStartDay);
  return <OpeningForm key={target.id} target={target} current={current} envelopes={envelopes} settings={settings} recurring={recurring} txs={txs} bills={bills} pots={pots} goals={goals} params={params} />;
}

type FormProps = {
  target: ReturnType<typeof nextPeriodToStart>;
  current: Period | null;
  envelopes: Envelope[];
  settings: Settings;
  recurring: Recurring[];
  txs: Transaction[];
  bills: Bill[];
  pots: Pot[];
  goals: Goal[];
  /** le risposte di "Com'è andata" */
  params: URLSearchParams;
};

/**
 * Stipendio, spese fisse (calcolate), stime per busta, quote delle Pocket e degli obiettivi. Quello che resta va in
 * Risparmi. In fondo i giroconti da spuntare. Tutto quello che scrivi resta in una bozza finché non inizia il mese.
 */
function OpeningForm({ target, current, envelopes, settings, recurring, txs, bills, pots, goals, params }: FormProps) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => loadDraft(target.id));
  const [warned, setWarned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = (patch: Partial<OpeningDraft>) => {
    const d = { ...draft, ...patch };
    setDraft(d);
    saveDraft(d);
  };

  const now = today();
  const startDay = settings.periodStartDay;
  // Conti esterni sul mese di calendario: il pezzo in anticipo (stipendio prima del 27) l'ha coperto il mese prima.
  const calendarTarget = calendarPeriodById(target.id, startDay);
  const active = activeEnvelopes(envelopes);
  const colors = envelopeColors(envelopes);
  const capsNow = Object.fromEntries(active.map((e) => [e.id, draft.caps[e.id] ?? e.cap]));
  const prevName = current?.name.split(' ')[0]!.toLowerCase() ?? null;
  const nextName = target.name.split(' ')[0]!.toLowerCase();

  const salary = parseEuro(draft.salary);
  const salaryOk = salary !== null && salary > 0;

  // Spese fisse: giroconto nella Pocket Spese fisse + pagamenti (affitto) + abbonamenti da altri conti.
  // R33: le bollette del mese che si chiude, se non registrate, restano da pagare insieme alle nuove.
  const carried = current ? carryUnpaid(bills, txs, current.id) : bills;
  const billsInfo = billsTransfer(carried, pots.find((p) => p.id === 'bills')?.balance ?? 0, target.id, savedSubscriptions(recurring, target.id, startDay, target.calendarStart));
  const otherRecurring = otherAccountsRecurring(recurring, calendarTarget);
  // R35: solo quelli che accantonano e a cui manca ancora qualcosa
  const goalList = openGoals(goals).filter((g) => g.saving !== false && missing(g) > 0);
  const goalQuotas = Object.fromEntries(goalList.map((g) => [g.id, draft.goals[g.id] ?? suggestedQuota(g, target.id)]));
  const goalItem = goalsQuotaItem(goals, goalQuotas, it.goals.title);
  const goalTotal = goalItem.reduce((s, q) => s + q.amount, 0);
  const quotas = itemQuotas(settings.monthlyItems).map((q) => (q.item.kind === 'pot' ? { ...q, amount: draft.quotas[q.item.id] ?? q.amount } : q));
  const payments = quotas.filter((q) => q.item.kind === 'payment').reduce((s, q) => s + q.amount, 0);
  const potQuotas = quotas.filter((q) => q.item.kind === 'pot');
  const potTotal = potQuotas.reduce((s, q) => s + q.amount, 0);
  const fixed = billsInfo.amount + payments + otherRecurring;
  const estimates = Object.values(capsNow).reduce((s, c) => s + c, 0);
  const toSavings = openingSavings(salary ?? 0, fixed, estimates, potTotal + goalTotal);

  // Giroconti da fare su Revolut: si spuntano, l'app non li esegue.
  const opening = planOpening(salary ?? 0, withCaps(envelopes, capsNow), [...quotas, ...goalItem], billsInfo.amount, otherRecurring);
  const salaryAccount = salaryAccountPlan(settings, salary ?? 0, settings.salaryAccountId ? accountPayments(settings.salaryAccountId, recurring, quotas, calendarTarget) : []);
  const moves = salaryOk ? transferChecklist(opening, null, salaryAccount).filter((i) => i.amount !== 0) : [];

  const undone = moves.filter((m) => !isMoveDone(draft.done, m)).length;

  function titleOf(item: ChecklistItem): string {
    if (item.kind === 'savings' && item.amount < 0) return it.start.fromSavings;
    if (item.kind === 'leave') return it.opening.leaveTitle(salaryAccount?.account.name ?? '');
    if (item.kind === 'move') return it.opening.moveTitle(salaryAccount?.account.name ?? '');
    if (item.item) return item.item.kind === 'payment' ? it.opening.payTitle(item.item.name) : item.item.name;
    return it.accounts[item.to] ?? '';
  }

  async function start() {
    if (!salaryOk || salary === null) return;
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
      clearDraft();
      navigate(routes.home, { replace: true });
    } catch (e) {
      console.error(e);
      setError(it.opening.error);
      setSaving(false);
    }
  }

  const share = salaryOk ? toSavings / salary : 0;
  return (
    <>
      <PageHeader full title={it.start.title(nextName)} accent={salaryOk && toSavings < 0 ? it.start.notEnough : it.start.putAside} chip={{ text: formatLongRange(target.calendarStart, target.calendarEnd) }} />
      <div className="stack">
        <HeroWater
          id="start:savings"
          title={it.start.resultLabel}
          pill={salaryOk ? `${Math.round(share * 100)}%` : null}
          warn={toSavings < 0}
          amount={salaryOk ? toSavings : 0}
          level={share * 2}
          sub={<p>{!salaryOk ? it.start.needSalary : toSavings < 0 ? it.start.short(formatEuro(-toSavings)) : it.start.rest}</p>}
        >
          <HeroFigures
            items={[
              { name: it.accounts.salary!, value: formatEuro(salary ?? 0) },
              { name: it.start.fixedShort, value: formatEuro(-fixed) },
              { name: it.start.envelopes, value: formatEuro(-estimates) },
              { name: it.pot.title, value: formatEuro(-(potTotal + goalTotal)) },
            ]}
          />
        </HeroWater>

        <section className="card tight">
          <div className="card-head"><h2><label htmlFor="salary">{it.start.salary}</label></h2></div>
          <div className={draft.salary !== '' && !salaryOk ? 'amount-field__box salary-box is-invalid' : 'amount-field__box salary-box'}>
            <span className="amount-field__currency" aria-hidden="true">€</span>
            <input
              id="salary"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder={it.opening.salaryPlaceholder}
              value={draft.salary}
              aria-invalid={(draft.salary !== '' && !salaryOk) || undefined}
              onChange={(e) => edit({ salary: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
            />
          </div>
        </section>

        <Link to={routes.bills} className="card link-card link-card--wide">
          <span className="link-card__text"><b>{it.start.fixed}</b><span>{it.start.fixedDetail(formatEuro(billsInfo.amount), formatEuro(payments + otherRecurring))}</span></span>
          <span className="link-card__amount">{formatEuro(fixed)}</span>
          <IconChevronRight size={18} />
        </Link>

        <section className="card tight" aria-labelledby="start-env">
          <div className="card-head"><h2 id="start-env">{it.start.envelopes}</h2><span className="card-head__amount">{formatEuro(estimates)}</span></div>
          <ul className="step-list">
            {active.map((e) => (
              <li key={e.id} style={colorVars(colors.get(e.id)) as CSSProperties}>
                <i aria-hidden="true" />
                <span className="step-list__text"><b>{e.shortName || e.name}</b>{prevName ? it.start.prev(prevName, formatEuro(netSpent(e.id, txs))) : null}</span>
                <Stepper label={it.caps.stepperLabel(e.name)} value={capsNow[e.id]!} onChange={(c) => edit({ caps: { ...draft.caps, [e.id]: c } })} />
              </li>
            ))}
          </ul>
        </section>

        {potQuotas.length + goalList.length > 0 ? (
          <section className="card tight" aria-labelledby="start-pots">
            <div className="card-head"><h2 id="start-pots">{goalList.length > 0 ? it.start.potsAndGoals : it.pot.title}</h2><span className="card-head__amount">{formatEuro(potTotal + goalTotal)}</span></div>
            <ul className="step-list">
              {potQuotas.map((q) => (
                <li key={q.item.id}>
                  <span className="step-list__text"><b>{q.item.name}</b></span>
                  <Stepper label={q.item.name} value={q.amount} onChange={(c) => edit({ quotas: { ...draft.quotas, [q.item.id]: c } })} />
                </li>
              ))}
              {goalList.map((g) => (
                <li key={g.id}>
                  <span className="step-list__text"><b>{g.name}</b>{it.goals.missingOf(formatEuro(missing(g)))}</span>
                  <Stepper label={g.name} value={goalQuotas[g.id] ?? 0} onChange={(c) => edit({ goals: { ...draft.goals, [g.id]: c } })} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <p className="page-note">{it.start.exactHint}</p>

        {moves.length > 0 ? <TransfersCard moves={moves} done={draft.done} titleOf={titleOf} onToggle={(m) => { setWarned(false); edit({ done: toggleMove(draft.done, m) }); }} /> : null}

        {error ? <InfoBox>{error}</InfoBox> : null}
        {warned && undone > 0 ? (
          <section role="alert" className="card tight peach">
            <h2>{it.start.missing(undone)}</h2>
            <p>{it.start.missingText}</p>
            <div className="peach__actions">
              <button type="button" className="solid-button" onClick={() => { setWarned(false); document.getElementById('giroconti')?.scrollIntoView({ block: 'center' }); }}>{it.start.complete}</button>
              <button type="button" className="white-button" disabled={saving} onClick={() => void start()}>{it.start.anyway}</button>
            </div>
          </section>
        ) : (
          <button type="button" className="primary-button is-tall" disabled={!salaryOk || saving} onClick={() => (undone > 0 ? setWarned(true) : void start())}>
            {!salaryOk ? it.opening.needSalary : undone > 0 ? it.start.go(nextName) : it.start.goDone(nextName)}
          </button>
        )}
      </div>
    </>
  );
}
