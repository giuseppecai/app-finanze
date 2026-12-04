import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCurrentPeriod, useGoals, usePots, useSettings } from '../../app/data';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { GoalRow } from '../../components/GoalRow';
import { IconPiggyBank } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Tile } from '../../components/Symbol';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { TopBar } from '../../components/TopBar';
import { db } from '../../db/database';
import { deleteGoal, moveGoal, purchaseGoal, saveGoal } from '../../db/repositories';
import { today } from '../../domain/clock';
import { addMonthsId, formatShortDate } from '../../domain/dates';
import { doneGoals, freeSavings, goalProgress, missing, monthsLeft, openGoals, planPurchase, reservedTotal, suggestedQuota, validateGoal } from '../../domain/goals';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import { calendarPeriodFor } from '../../domain/periods';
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
  const [params, setParams] = useSearchParams();
  if (!goals || !pots || !settings || period === undefined) return null;

  // Il mese aperto, o quello di oggi se non ce n'è uno.
  const current: PeriodId = period?.id ?? calendarPeriodFor(today(), settings.periodStartDay).id;
  const savings = pots.find((p) => p.id === 'savings')?.balance ?? 0;
  const free = freeSavings(savings, goals);
  const reserved = reservedTotal(goals);
  const active = openGoals(goals);
  const done = doneGoals(goals);

  const openId = params.get('obiettivo');
  const opened = openId ? goals.find((g) => g.id === openId && g.doneAt === null) ?? null : null;
  const creating = params.get('nuovo') === '1';
  const close = () => setParams({}, { replace: true });

  return (
    <div className="flow">
      <TopBar />
      <PageHeader full title={it.goals.title} chip={{ icon: <IconPiggyBank />, text: it.goals.homeTag }} />
      <p className="goals-summary">{it.goals.summary(formatEuro(savings), formatEuro(reserved), formatEuro(free))}</p>
      {free < 0 ? <p className="goals-warn" role="status">{it.goals.notEnough(formatEuro(-free))}</p> : null}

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
        {creating ? <GoalForm current={current} free={free} onDone={close} /> : null}
      </BottomSheet>
      <BottomSheet
        open={opened !== null}
        onClose={close}
        title={opened?.name ?? ''}
        subtitle={opened ? it.goals.detailSubtitle(formatEuro(opened.saved), formatEuro(opened.target), it.goals.month(opened.dueMonth)) : undefined}
        lead={opened ? <Tile symbol={symbolFor(opened)} tone="goal" /> : undefined}
      >
        {opened ? <GoalDetail key={opened.id} goal={opened} current={current} free={free} onDone={close} /> : null}
      </BottomSheet>
    </div>
  );
}

function monthOptions(current: PeriodId): PeriodId[] {
  return Array.from({ length: MONTHS_AHEAD }, (_, i) => addMonthsId(current, i));
}

/** Nuovo obiettivo o modifica: cosa, quanto costa, entro quando (+ quanto prenotare subito, solo creando). */
function GoalForm({ current, free, goal, onDone }: { current: PeriodId; free: Cents; goal?: Goal; onDone: () => void }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [manualIcon, setManualIcon] = useState<string | null>(goal ? symbolFor(goal) : null);
  const [picking, setPicking] = useState(false);
  const [targetText, setTargetText] = useState(goal ? amountText(goal.target) : '');
  const [due, setDue] = useState<PeriodId>(goal?.dueMonth ?? addMonthsId(current, 3));
  const [reserveText, setReserveText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const icon = manualIcon ?? suggestSymbol(name);
  const target = targetText.trim() === '' ? null : parseEuro(targetText);
  const reserve = reserveText.trim() === '' ? 0 : parseEuro(reserveText);
  const months = monthOptions(current);
  if (!months.includes(due)) months.push(due);

  // Anteprima: con quanto già prenotato (o da prenotare subito), quanto al mese dal prossimo mese.
  const saved = goal?.saved ?? (reserve ?? 0);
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
    if (reserve === null) {
      setError(it.goals.errors.invalidAmount);
      return;
    }
    if (!goal && reserve > free) {
      setError(it.goals.errors.notEnoughFree);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveGoal(db, { id: goal?.id, name, icon, target: target!, dueMonth: due, reserveNow: goal ? 0 : reserve }, current);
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
      {!goal ? (
        <>
          <AmountField id="goal-reserve" label={it.goals.reserveNow} value={reserveText} placeholder="0" onChange={setReserveText} invalid={reserve === null || (reserve ?? 0) > free} />
          <p className="muted-note">{it.goals.reserveHint(formatEuro(Math.max(0, free)))}</p>
        </>
      ) : null}
      {preview ? <p className="goal-preview">{preview}</p> : null}
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={saving}>{goal ? it.goals.saveEdit : it.goals.create}</button>
    </form>
  );
}

type Mode = 'add' | 'remove' | 'buy' | 'edit' | 'delete';

/** Pannello di un obiettivo: aggiungi / togli, l'ho comprato, modifica, elimina. */
function GoalDetail({ goal, current, free, onDone }: { goal: Goal; current: PeriodId; free: Cents; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('add');
  const [amountTextValue, setAmountTextValue] = useState('');
  const [priceText, setPriceText] = useState(amountText(goal.saved > 0 ? goal.saved : goal.target));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amount = parseEuro(amountTextValue);
  const price = parseEuro(priceText);

  async function run(action: () => Promise<void>) {
    setSaving(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (e) {
      console.error(e);
      const code = e instanceof Error ? e.message : '';
      setError(code in it.goals.errors ? it.goals.errors[code as keyof typeof it.goals.errors] : it.goals.errors.generic);
    } finally {
      setSaving(false);
    }
  }

  if (mode === 'edit') return <GoalForm current={current} free={free} goal={goal} onDone={onDone} />;

  if (mode === 'delete') {
    return (
      <ConfirmPanel
        message={it.goals.deleteConfirm(goal.name, goal.saved > 0 ? formatEuro(goal.saved) : null)}
        confirmLabel={it.goals.delete}
        onConfirm={() => void run(() => deleteGoal(db, goal.id))}
        onCancel={() => setMode('add')}
      />
    );
  }

  if (mode === 'buy') {
    const plan = price !== null && price > 0 ? planPurchase(goal, price) : null;
    return (
      <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); if (price !== null && price > 0) void run(() => purchaseGoal(db, goal.id, price)); }}>
        <AmountField id="goal-price" large label={it.goals.boughtTitle} value={priceText} onChange={setPriceText} invalid={priceText !== '' && (price === null || price <= 0)} />
        {plan ? (
          <p className="goal-sheet__note">
            {it.goals.boughtRevolut(formatEuro(price!))}
            {plan.fromFree > 0 ? ` ${it.goals.boughtMore(formatEuro(plan.fromFree))}` : ''}
            {plan.backToFree > 0 ? ` ${it.goals.boughtLess(formatEuro(plan.backToFree))}` : ''}
          </p>
        ) : null}
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || plan === null}>{plan ? it.goals.boughtConfirm(formatEuro(price!)) : it.goals.bought}</button>
        <button type="button" className="sheet-actions__button" onClick={() => setMode('add')}>{it.settings.cancel}</button>
      </form>
    );
  }

  const validAmount = amount !== null && amount > 0 && (mode === 'add' ? amount <= free : amount <= goal.saved);
  return (
    <div className="recurring-form">
      <span className="goal-bar goal-sheet__bar" aria-hidden="true"><i style={{ width: `${goalProgress(goal) * 100}%` }} /></span>
      <SegmentedControl
        label={it.goals.amount}
        options={[{ value: 'add', label: it.goals.add }, { value: 'remove', label: it.goals.remove }]}
        value={mode}
        onChange={(m) => { setMode(m); setError(null); }}
      />
      <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); if (validAmount) void run(() => moveGoal(db, goal.id, amount!, mode)); }}>
        <AmountField id="goal-amount" label={it.goals.amount} value={amountTextValue} placeholder="0" onChange={setAmountTextValue} invalid={amountTextValue !== '' && !validAmount} />
        <p className="goal-sheet__note">{mode === 'add' ? it.goals.moveHintAdd(formatEuro(Math.max(0, free))) : it.goals.moveHintRemove(formatEuro(goal.saved))}</p>
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || !validAmount}>
          {validAmount ? (mode === 'add' ? it.goals.addSave(formatEuro(amount!)) : it.goals.removeSave(formatEuro(amount!))) : mode === 'add' ? it.goals.add : it.goals.remove}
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
