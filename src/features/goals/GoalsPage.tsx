import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCurrentPeriod, useGoals, usePeriods, usePots, useSettings } from '../../app/data';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { GoalRow } from '../../components/GoalRow';
import { PageHeader } from '../../components/PageHeader';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Tile } from '../../components/Symbol';
import { Switch } from '../../components/Switch';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { SplitGoalsCard } from '../../components/SplitGoalsCard';
import { announce } from '../../components/Toast';
import { TopBar } from '../../components/TopBar';
import { db } from '../../db/database';
import { deleteGoal, moveGoal, purchaseGoal, saveGoal, type GoalAccount } from '../../db/repositories';
import { today } from '../../domain/clock';
import { addMonthsId, formatShortDate } from '../../domain/dates';
import { doneGoals, goalProgress, missing, monthlyQuota, monthlyTransfer, monthsLeft, openGoals, planPurchase, reservedTotal, suggestedQuota, validateGoal } from '../../domain/goals';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import { calendarPeriodFor, nextOpeningId, periodName } from '../../domain/periods';
import { suggestSymbol, symbolFor } from '../../domain/symbols';
import type { Cents, Goal, PeriodId } from '../../domain/types';
import { it } from '../../i18n/it';

/** Mesi che si possono scegliere come scadenza: dal mese aperto, per 3 anni. */
const MONTHS_AHEAD = 36;

export function GoalsPage() {
  const goals = useGoals();
  const pots = usePots();
  const settings = useSettings();
  const period = useCurrentPeriod();
  const periods = usePeriods();
  const [params, setParams] = useSearchParams();
  if (!goals || !pots || !settings || period === undefined || !periods) return null;

  // Il mese aperto, o quello di oggi se non ce n'è uno.
  const current: PeriodId = period?.id ?? calendarPeriodFor(today(), settings.periodStartDay).id;
  const savings = pots.find((p) => p.id === 'savings')?.balance ?? 0;
  const reserved = reservedTotal(goals);
  const nextId = nextOpeningId(periods, today(), settings.periodStartDay);
  const nextMonth = periodName(nextId).toLowerCase();
  /** R35: il giroconto che ti aspetta al prossimo "Inizia il mese" */
  const transfer = monthlyTransfer(goals, nextId);
  const active = openGoals(goals);
  const done = doneGoals(goals);

  const openId = params.get('obiettivo');
  const opened = openId ? goals.find((g) => g.id === openId && g.doneAt === null) ?? null : null;
  const creating = params.get('nuovo') === '1';
  const close = () => setParams({}, { replace: true });

  return (
    <div className="flow">
      <TopBar />
      <PageHeader full title={it.goals.title} />
      <SplitGoalsCard settings={settings} />
      <section className="hero" aria-label={it.goals.nextTransfer(nextMonth)}>
        <p className="hero__label">{it.goals.nextTransfer(nextMonth)}</p>
        <p className="hero__amount hero__amount--medium">{formatEuro(transfer)}</p>
        <p className="hero-text">{transfer > 0 ? it.goals.nextTransferNote(nextMonth) : it.goals.nextTransferNone}</p>
        <div className="hero-foot"><span>{it.goals.inPot(formatEuro(reserved))}</span></div>
      </section>

      {active.length > 0 ? (
        <ul className="goal-card">
          {active.map((g) => (
            <li key={g.id}>
              <GoalRow goal={g} current={current} onClick={() => setParams({ obiettivo: g.id }, { replace: true })} />
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="goal-add" onClick={() => setParams({ nuovo: '1' }, { replace: true })}>
        <Tile symbol="plus" tone="goal" />
        <span className="goal-add__text">
          <span className="goal-add__title">{active.length === 0 ? it.goals.emptyTitle : it.goals.newGoal}</span>
          <span className="goal-add__detail">{it.goals.emptyDetail}</span>
        </span>
      </button>
      <p className="muted-note">{it.goals.intro}</p>

      {done.length > 0 ? (
        <section className="sec" aria-labelledby="goals-done">
          <div className="sec-head"><h2 id="goals-done">{it.goals.done}</h2></div>
          <ul className="card goals-done">
            {done.map((g) => (
              <li key={g.id}>
                <Tile symbol={symbolFor(g)} tone="goal" size="sm" />
                <span>
                  <span className="goal-name">{g.name}</span>
                  <small>{it.goals.doneRow(formatEuro(g.spent ?? g.saved), formatShortDate((g.doneAt ?? '').slice(0, 10)))}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <BottomSheet open={creating} onClose={close} title={it.goals.newGoal}>
        {creating ? <GoalForm current={current} onDone={close} /> : null}
      </BottomSheet>
      <BottomSheet
        open={opened !== null}
        onClose={close}
        title={opened?.name ?? ''}
        subtitle={opened ? it.goals.detailSubtitle(formatEuro(opened.saved), formatEuro(opened.target), it.goals.month(opened.dueMonth)) : undefined}
        lead={opened ? <Tile symbol={symbolFor(opened)} tone="goal" /> : undefined}
      >
        {opened ? <GoalDetail key={opened.id} goal={opened} current={current} savings={savings} onDone={close} /> : null}
      </BottomSheet>
    </div>
  );
}

function monthOptions(current: PeriodId): PeriodId[] {
  return Array.from({ length: MONTHS_AHEAD }, (_, i) => addMonthsId(current, i));
}

/** Nuovo obiettivo o modifica: cosa, quanto costa, entro quando. */
function GoalForm({ current, goal, onDone }: { current: PeriodId; goal?: Goal; onDone: () => void }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [manualIcon, setManualIcon] = useState<string | null>(goal ? symbolFor(goal) : null);
  const [picking, setPicking] = useState(false);
  const [targetText, setTargetText] = useState(goal ? amountText(goal.target) : '');
  const [due, setDue] = useState<PeriodId>(goal?.dueMonth ?? addMonthsId(current, 3));
  const [monthly, setMonthly] = useState(goal?.saving !== false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const icon = manualIcon ?? suggestSymbol(name);
  const target = targetText.trim() === '' ? null : parseEuro(targetText);
  const months = monthOptions(current);
  if (!months.includes(due)) months.push(due);

  // Anteprima: con quanto c'è già, quanto al mese dal prossimo mese.
  const saved = goal?.saved ?? 0;
  const draft = { target: target ?? 0, saved, dueMonth: due };
  const fromMonth = addMonthsId(current, 1);
  const left = monthsLeft(due, fromMonth);
  const preview = target === null || target <= 0
    ? null
    : missing(draft) === 0
      ? it.goals.previewReached
      : left < 1
        ? it.goals.preview(formatEuro(missing(draft)), it.goals.month(due), 1)
        : it.goals.preview(formatEuro(suggestedQuota(draft, fromMonth)), it.goals.month(due), left);

  async function save() {
    const invalid = validateGoal({ name, target, dueMonth: due }, current);
    if (invalid) {
      setError(it.goals.errors[invalid]);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveGoal(db, { id: goal?.id, name, icon, target: target!, dueMonth: due, saving: monthly }, current);
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.goals.errors.generic);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="new-envelope__name">
        <TileEdit symbol={icon} onClick={() => setPicking(true)} />
        <div className="entry__section">
          <label htmlFor="goal-name" className="entry__label">{it.goals.name}</label>
          <input id="goal-name" className="text-input" value={name} placeholder={it.goals.namePlaceholder} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <SymbolPicker open={picking} name={name.trim()} current={icon} suggested={suggestSymbol(name)} onPick={setManualIcon} onClose={() => setPicking(false)} />
      <AmountField id="goal-target" label={it.goals.target} value={targetText} onChange={setTargetText} invalid={targetText !== '' && (target === null || target <= 0)} />
      <div className="entry__section">
        <label htmlFor="goal-due" className="entry__label">{it.goals.due}</label>
        <select id="goal-due" className="goal-month" value={due} onChange={(e) => setDue(e.target.value)}>
          {months.map((m) => <option key={m} value={m}>{it.goals.month(m)}</option>)}
        </select>
      </div>
      <Switch label={it.goals.saveSwitch} hint={monthly ? it.goals.saveOn : it.goals.saveOff} checked={monthly} onChange={setMonthly} />
      {monthly && preview ? <p className="goal-preview">{preview}</p> : null}
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={saving}>{goal ? it.goals.saveEdit : it.goals.create}</button>
    </form>
  );
}

type Mode = 'add' | 'remove' | 'buy' | 'edit' | 'delete';

/** Pannello di un obiettivo: metti / prendi, l'ho comprato, modifica, elimina. */
function GoalDetail({ goal, current, savings, onDone }: { goal: Goal; current: PeriodId; savings: Cents; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('add');
  const [account, setAccount] = useState<GoalAccount>('gift');
  const [amountTextValue, setAmountTextValue] = useState('');
  const [priceText, setPriceText] = useState(amountText(goal.target));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amount = parseEuro(amountTextValue);
  const price = parseEuro(priceText);

  async function run(action: () => Promise<void>, done?: string) {
    setSaving(true);
    setError(null);
    try {
      await action();
      onDone();
      if (done) announce(done);
    } catch (e) {
      console.error(e);
      const code = e instanceof Error ? e.message : '';
      setError(code in it.goals.errors ? it.goals.errors[code as keyof typeof it.goals.errors] : it.goals.errors.generic);
    } finally {
      setSaving(false);
    }
  }

  if (mode === 'edit') return <GoalForm current={current} goal={goal} onDone={onDone} />;

  if (mode === 'delete') {
    return (
      <ConfirmPanel
        message={it.goals.deleteConfirm(goal.name, goal.saved > 0 ? formatEuro(goal.saved) : null)}
        confirmLabel={it.goals.delete}
        onConfirm={() => void run(() => deleteGoal(db, goal.id, today()))}
        onCancel={() => setMode('add')}
      />
    );
  }

  if (mode === 'buy') {
    const plan = price !== null && price > 0 ? planPurchase(goal, price) : null;
    const money = (c: Cents) => (c > 0 ? formatEuro(c) : null);
    const onRevolut = plan ? it.goals.payRevolut(money(plan.fromGoal), money(plan.toSavings), money(plan.fromBudget)) : it.goals.boughtPlain;
    return (
      <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); if (price !== null && price > 0) void run(() => purchaseGoal(db, goal.id, price, today()), onRevolut); }}>
        <AmountField id="goal-price" large label={it.goals.boughtTitle} value={priceText} onChange={setPriceText} invalid={priceText !== '' && (price === null || price <= 0)} />
        <p className="goal-sheet__note">{onRevolut}</p>
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || plan === null}>{plan ? it.goals.boughtConfirm(formatEuro(price!)) : it.goals.bought}</button>
        <button type="button" className="sheet-actions__button" onClick={() => setMode('add')}>{it.settings.cancel}</button>
      </form>
    );
  }

  const validAmount = amount !== null && amount > 0 && (mode === 'add' ? account !== 'savings' || amount <= savings : amount <= goal.saved);
  const verb = mode === 'add' ? it.goals.add : it.goals.remove;
  const tooMuch = amount !== null && amount > 0 && !validAmount;
  const onRevolut = account === 'gift' ? it.goals.giftRevolut(formatEuro(amount ?? 0)) : null;
  // R35: come cambia la quota dal prossimo mese con questi soldi in più (o in meno)
  const nextQuota = (saved: Cents) => monthlyQuota({ ...goal, saved }, addMonthsId(current, 1));
  const savedAfter = validAmount ? goal.saved + (mode === 'add' ? amount! : -amount!) : goal.saved;
  const [quotaNow, quotaAfter] = [nextQuota(goal.saved), nextQuota(savedAfter)];
  const quotaNote = !validAmount ? null
    : mode === 'add' && savedAfter >= goal.target ? it.goals.quotaDone
      : quotaNow !== quotaAfter ? it.goals.quotaChange(formatEuro(quotaNow), formatEuro(quotaAfter)) : null;
  const [fromName, toName] = mode === 'add' ? [it.goals.accounts[account], it.goals.title] : [it.goals.title, it.goals.accounts[account]];
  return (
    <div className="recurring-form">
      <span className="goal-bar goal-sheet__bar" aria-hidden="true"><i style={{ width: `${goalProgress(goal) * 100}%` }} /></span>
      <SegmentedControl
        label={it.goals.amount}
        options={[{ value: 'add', label: it.goals.add }, { value: 'remove', label: it.goals.remove }]}
        value={mode}
        onChange={(m) => { setMode(m); setAccount(m === 'add' ? 'gift' : 'budget'); setError(null); }}
      />
      <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); if (validAmount) void run(() => moveGoal(db, goal.id, amount!, mode, account, today()), onRevolut ?? it.goals.toRevolut(formatEuro(amount!), fromName, toName)); }}>
        <AmountField id="goal-amount" label={it.goals.amount} value={amountTextValue} placeholder="0" onChange={setAmountTextValue} invalid={amountTextValue !== '' && !validAmount} />
        <span className="entry__label">{mode === 'add' ? it.goals.from : it.goals.to}</span>
        <SegmentedControl
          label={mode === 'add' ? it.goals.from : it.goals.to}
          options={(mode === 'add' ? (['gift', 'budget', 'savings'] as const) : (['budget', 'savings'] as const)).map((a) => ({ value: a, label: mode === 'add' ? it.goals.accountsShort[a] : it.goals.accounts[a] }))}
          value={account}
          onChange={setAccount}
        />
        <p className="goal-sheet__note">
          {tooMuch ? (mode === 'add' ? it.goals.errors.notEnoughFree : it.goals.errors.notEnoughSaved)
            : account === 'gift' ? it.goals.giftNote : account === 'budget' ? it.goals.savingsSame : mode === 'add' ? it.goals.savingsDown : it.goals.savingsUp}
        </p>
        {quotaNote ? <p className="goal-preview">{quotaNote}</p> : null}
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || !validAmount}>
          {validAmount ? it.goals.save(verb, formatEuro(amount!)) : verb}
        </button>
      </form>
      <div className="goal-sheet__actions">
        <button type="button" className="sheet-actions__button" onClick={() => setMode('buy')}>{it.goals.bought}</button>
        <button type="button" className="sheet-actions__button" onClick={() => setMode('edit')}>{it.goals.edit}</button>
      </div>
      <div className="sheet-actions">
        <button type="button" className="sheet-actions__button sheet-actions__button--danger" onClick={() => setMode('delete')}>{it.goals.delete}</button>
      </div>
    </div>
  );
}
