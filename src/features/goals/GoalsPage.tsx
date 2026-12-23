import { useState } from 'react';
import { useCurrentPeriod, useGoals, usePeriods, usePots, useSettings } from '../../app/data';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { HeroWater } from '../../components/HeroWater';
import { PageHeader } from '../../components/PageHeader';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Switch } from '../../components/Switch';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { SplitGoalsCard } from '../../components/SplitGoalsCard';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import { deleteGoal, moveGoal, purchaseGoal, saveGoal, type GoalAccount } from '../../db/repositories';
import { today } from '../../domain/clock';
import { addMonthsId, formatShortDate, monthsBetween } from '../../domain/dates';
import { doneGoals, goalProgress, goalStatus, missing, monthlyQuota, monthlyTransfer, monthsLeft, openGoals, paceOptions, planPurchase, reservedTotal, suggestedQuota, validateGoal } from '../../domain/goals';
import { amountText, formatEuro, parseEuro } from '../../domain/money';
import { calendarPeriodFor, nextOpeningId } from '../../domain/periods';
import { suggestSymbol, symbolFor } from '../../domain/symbols';
import type { Cents, Goal, PeriodId } from '../../domain/types';
import { inMonth, it } from '../../i18n/it';

/** Mesi che si possono scegliere come scadenza: dal mese aperto, per 3 anni. */
const MONTHS_AHEAD = 36;

type Panel = 'add' | 'remove' | 'buy' | 'edit';
/** quanto propongono "Metti" e "Prendi" */
const STEP = 1000;

/** "febbraio", o "febbraio 2028" se manca un anno o più */
function shortMonth(id: PeriodId, from: PeriodId): string {
  const name = it.months.long[Number(id.slice(5, 7)) - 1] ?? id;
  return monthsBetween(from, id) >= 11 ? `${name} ${id.slice(0, 4)}` : name;
}

export function GoalsPage() {
  const goals = useGoals();
  const pots = usePots();
  const settings = useSettings();
  const period = useCurrentPeriod();
  const periods = usePeriods();
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  if (!goals || !pots || !settings || period === undefined || !periods) return null;

  // Il mese aperto, o quello di oggi se non ce n'è uno.
  const current: PeriodId = period?.id ?? calendarPeriodFor(today(), settings.periodStartDay).id;
  const savings = pots.find((p) => p.id === 'savings')?.balance ?? 0;
  /** il prossimo "Inizia il mese": da lì partono le quote (R35) */
  const nextId = nextOpeningId(periods, today(), settings.periodStartDay);
  const transfer = monthlyTransfer(goals, nextId);
  const active = openGoals(goals);
  const done = doneGoals(goals);
  const goal = active.find((g) => g.id === picked) ?? active[0] ?? null;
  const status = goal ? goalStatus(goal, addMonthsId(nextId, -1)) : null;

  const headline: [string, string] = !goal || !status ? [it.goals.noneTitle, it.goals.noneAccent]
    : status.kind === 'reached' ? [it.goals.reachedTitle(goal.name), it.goals.reachedAccent]
      : status.kind === 'overdue' ? [it.goals.overdueTitle(goal.name), it.goals.overdueAccent]
        : status.kind === 'manual' ? [it.goals.manualTitle(goal.name, formatEuro(missing(goal))), it.goals.manualAccent]
          : [it.goals.readyTitle(goal.name), `${inMonth(shortMonth(goal.dueMonth, nextId))}.`];
  const put = goal ? Math.min(STEP, missing(goal)) : 0;
  const take = goal ? Math.min(STEP, goal.saved) : 0;

  return (
    <>
      <PageHeader full title={headline[0]} accent={headline[1]} chip={{ text: it.goals.pocketChip }} />
      <div className="stack">
        <SplitGoalsCard settings={settings} />
        {goal && status ? (
          <>
            <HeroWater
              id={`goal:${goal.id}`}
              title={goal.name}
              pill={`${Math.round(goalProgress(goal) * 100)}%`}
              amount={goal.saved}
              level={goalProgress(goal)}
              sub={<p>{missing(goal) > 0 ? it.goals.ofMissing(formatEuro(goal.target), formatEuro(missing(goal))) : it.goals.ofTargetOnly(formatEuro(goal.target))}</p>}
            />
            <div className="goal-actions">
              {status.kind === 'reached'
                ? <button type="button" className="solid-button is-tall" onClick={() => setPanel('buy')}>{it.goals.bought}</button>
                : <button type="button" className="solid-button is-tall" onClick={() => setPanel('add')}>{it.goals.save(it.goals.add, formatEuro(put))}</button>}
              <button type="button" className="white-button is-tall" disabled={take === 0} onClick={() => setPanel('remove')}>{take > 0 ? it.goals.save(it.goals.remove, formatEuro(take)) : it.goals.remove}</button>
              {status.kind === 'reached' ? null : <button type="button" className="soft-button" onClick={() => setPanel('buy')}>{it.goals.bought}</button>}
              <button type="button" className={status.kind === 'reached' ? 'soft-button is-wide' : 'soft-button'} onClick={() => setPanel('edit')}>{it.goals.edit}</button>
            </div>

            <section className="card tight" aria-labelledby="goals-list">
              <div className="card-head"><h2 id="goals-list">{it.goals.list}</h2>{transfer > 0 ? <span>{it.goals.perMonth(formatEuro(transfer))}</span> : null}</div>
              <ul className="goal-list2">
                {active.map((g) => (
                  <li key={g.id}>
                    <button type="button" className="goal-pick" aria-pressed={g.id === goal.id} onClick={() => setPicked(g.id)}>
                      <i aria-hidden="true" style={{ width: `${goalProgress(g) * 100}%` }} />
                      <span className="goal-pick__text"><b>{g.name}</b><span>{listStatus(g, addMonthsId(nextId, -1), nextId)}</span></span>
                      <span className="goal-pick__amount">{it.goals.ofTarget(formatEuro(g.saved), formatEuro(g.target))}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="card-note">{it.goals.pocketNote(formatEuro(reservedTotal(goals)), transfer > 0 ? formatEuro(transfer) : null, inMonth(shortMonth(nextId, nextId)))}</p>
            </section>

            <PaceCard key={`${goal.id}:${goal.dueMonth}:${goal.saved}`} goal={goal} from={nextId} firstMonth={current} />
          </>
        ) : null}

        <section className="card tight" aria-labelledby="goal-new">
          <div className="card-head"><h2 id="goal-new">{it.goals.newGoal}</h2></div>
          <GoalForm key={goals.length} quick current={current} from={nextId} onDone={(g) => { if (g) setPicked(g.id); }} />
        </section>

        {done.length > 0 ? (
          <section className="card tight" aria-labelledby="goals-done">
            <div className="card-head"><h2 id="goals-done">{it.goals.done}</h2></div>
            <ul className="done-list">
              {done.map((g) => (
                <li key={g.id}><b>{g.name}</b><span>{it.goals.doneRow(formatEuro(g.spent ?? g.saved), formatShortDate((g.doneAt ?? '').slice(0, 10)))}</span></li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      <BottomSheet
        open={panel !== null && goal !== null}
        onClose={() => setPanel(null)}
        title={goal?.name ?? ''}
        subtitle={goal ? it.goals.detailSubtitle(formatEuro(goal.saved), formatEuro(goal.target), it.goals.month(goal.dueMonth)) : undefined}
      >
        {panel && goal ? <GoalPanel key={`${goal.id}:${panel}`} goal={goal} panel={panel} proposed={panel === 'remove' ? take : put} current={current} from={nextId} savings={savings} onDone={() => setPanel(null)} /> : null}
      </BottomSheet>
    </>
  );
}

function listStatus(goal: Goal, current: PeriodId, from: PeriodId): string {
  const s = goalStatus(goal, current);
  switch (s.kind) {
    case 'reached': return it.goals.listReached;
    case 'overdue': return it.goals.listOverdue(inMonth(shortMonth(goal.dueMonth, from)));
    case 'manual': return it.goals.listManual;
    case 'saving': return s.months === 0 ? it.goals.statusLast(formatEuro(s.quota)) : it.goals.perMonth(formatEuro(s.quota));
  }
}

/** R35 · "Metti un po' di più": il cursore anticipa la scadenza; il pulsante la salva (nessun dato nuovo). */
function PaceCard({ goal, from, firstMonth }: { goal: Goal; from: PeriodId; firstMonth: PeriodId }) {
  const options = paceOptions(goal, from);
  const [index, setIndex] = useState(1);
  const [saving, setSaving] = useState(false);
  const now = options[0];
  const chosen = options[Math.min(index, options.length - 1)];
  if (!now || !chosen || options.length < 2) return null;
  const months = monthsLeft(goal.dueMonth, from);
  const quota = it.goals.perMonth(formatEuro(chosen.quota));

  async function save() {
    if (!chosen || chosen.sooner === 0) return;
    setSaving(true);
    try {
      const { id, name, target, dueMonth } = goal;
      await saveGoal(db, { id, name, target, dueMonth: chosen.dueMonth }, firstMonth);
      announce(it.goals.paceSaved(goal.name, inMonth(shortMonth(chosen.dueMonth, from)), quota), async () => { await saveGoal(db, { id, name, target, dueMonth }, firstMonth); });
    } catch (e) {
      console.error(e);
      announce(it.goals.errors.generic);
      setSaving(false);
    }
  }

  return (
    <section className="card--prugna pace" aria-labelledby="pace-title">
      <div className="hero-water__head"><h2 id="pace-title">{it.goals.paceTitle}</h2><span className="pill-mark">{it.goals.paceMore(formatEuro(chosen.quota - now.quota))}</span></div>
      <p className="pace__big"><b>{chosen.sooner}</b> {chosen.sooner === 1 ? it.goals.monthSooner : it.goals.monthsSooner}</p>
      <div className="pace__bars">
        <div><p><span>{it.goals.paceNow(it.goals.perMonth(formatEuro(now.quota)))}</span><b>{shortMonth(now.dueMonth, from)}</b></p><span className="pace__track is-now" /></div>
        <div><p><span>{it.goals.paceSo(quota)}</span><b>{shortMonth(chosen.dueMonth, from)}</b></p><span className="pace__track"><i style={{ width: `${((months - chosen.sooner) / months) * 100}%` }} /></span></div>
      </div>
      <input type="range" min={0} max={options.length - 1} step={1} value={Math.min(index, options.length - 1)} aria-label={it.goals.paceSlider} aria-valuetext={`${quota}, ${shortMonth(chosen.dueMonth, from)}`} onChange={(e) => setIndex(Number(e.target.value))} />
      <button type="button" className="white-button is-tall" disabled={saving || chosen.sooner === 0} onClick={() => void save()}>{chosen.sooner === 0 ? it.goals.paceSame : it.goals.save(it.goals.add, quota)}</button>
      <p className="pace__note">{it.goals.paceNote}</p>
    </section>
  );
}

function monthOptions(current: PeriodId): PeriodId[] {
  return Array.from({ length: MONTHS_AHEAD }, (_, i) => addMonthsId(current, i));
}

/** Nuovo obiettivo (nella pagina, `quick`) o modifica (nel pannello): cosa, quanto costa, entro quando. */
function GoalForm({ current, from, goal, quick = false, onDone }: { current: PeriodId; from: PeriodId; goal?: Goal; quick?: boolean; onDone: (saved?: Goal) => void }) {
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
  const left = monthsLeft(due, from);
  const preview = target === null || target <= 0
    ? null
    : missing(draft) === 0
      ? it.goals.previewReached
      : left < 1
        ? it.goals.preview(formatEuro(missing(draft)), it.goals.month(due), 1)
        : it.goals.preview(formatEuro(suggestedQuota(draft, from)), it.goals.month(due), left);

  async function save() {
    const invalid = validateGoal({ name, target, dueMonth: due }, current);
    if (invalid) {
      setError(it.goals.errors[invalid]);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await saveGoal(db, { id: goal?.id, name, icon, target: target!, dueMonth: due, saving: monthly }, current);
      onDone(saved);
    } catch (e) {
      console.error(e);
      setError(it.goals.errors.generic);
    } finally {
      setSaving(false);
    }
  }

  const dueField = (
    <select id={quick ? 'goal-new-due' : 'goal-due'} aria-label={quick ? it.goals.due : undefined} className="goal-month" value={due} onChange={(e) => setDue(e.target.value)}>
      {months.map((m) => <option key={m} value={m}>{quick ? it.goals.dueOption(it.months.short[Number(m.slice(5)) - 1]!, m.slice(0, 4)) : it.goals.month(m)}</option>)}
    </select>
  );
  if (quick) {
    const typed = name.trim() !== '' && target !== null && target > 0;
    return (
      <form className="goal-quick" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input className="text-input" aria-label={it.goals.name} placeholder={it.goals.name} value={name} onChange={(e) => setName(e.target.value)} />
        <div>
          <input className="text-input" inputMode="decimal" autoComplete="off" aria-label={it.goals.targetLabel} placeholder={it.goals.target} value={targetText} onChange={(e) => setTargetText(e.target.value)} />
          {dueField}
        </div>
        {preview ? <p className="card-note" aria-live="polite">{preview}</p> : null}
        {error ? <p className="sheet-note is-over" role="alert">{error}</p> : null}
        <button type="submit" className="solid-button" disabled={saving || !typed}>{it.goals.createShort}</button>
      </form>
    );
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
        {dueField}
      </div>
      <Switch label={it.goals.saveSwitch} hint={monthly ? it.goals.saveOn : it.goals.saveOff} checked={monthly} onChange={setMonthly} />
      {monthly && preview ? <p className="goal-preview">{preview}</p> : null}
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={saving}>{goal ? it.goals.saveEdit : it.goals.create}</button>
    </form>
  );
}

/** Pannello di un obiettivo, aperto già sull'azione toccata: metti / prendi, l'ho comprato, modifica (con elimina). */
function GoalPanel({ goal, panel, proposed, current, from, savings, onDone }: { goal: Goal; panel: Panel; proposed: Cents; current: PeriodId; from: PeriodId; savings: Cents; onDone: () => void }) {
  const [mode, setMode] = useState<Panel | 'delete'>(panel);
  const [account, setAccount] = useState<GoalAccount>(panel === 'remove' ? 'budget' : 'gift');
  const [amountTextValue, setAmountTextValue] = useState(proposed > 0 ? amountText(proposed) : '');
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

  if (mode === 'edit') {
    return (
      <>
        <GoalForm current={current} from={from} goal={goal} onDone={() => onDone()} />
        <button type="button" className="sheet-actions__button sheet-actions__button--danger" onClick={() => setMode('delete')}>{it.goals.deleteGoal}</button>
      </>
    );
  }

  if (mode === 'delete') {
    return (
      <ConfirmPanel
        message={it.goals.deleteConfirm(goal.name, goal.saved > 0 ? formatEuro(goal.saved) : null)}
        confirmLabel={it.goals.delete}
        onConfirm={() => void run(() => deleteGoal(db, goal.id, today()))}
        onCancel={() => setMode('edit')}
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
        <p className="sheet-note">{onRevolut}</p>
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || plan === null}>{plan ? it.goals.boughtConfirm(formatEuro(price!)) : it.goals.bought}</button>
      </form>
    );
  }

  const validAmount = amount !== null && amount > 0 && (mode === 'add' ? account !== 'savings' || amount <= savings : amount <= goal.saved);
  const verb = mode === 'add' ? it.goals.add : it.goals.remove;
  const tooMuch = amount !== null && amount > 0 && !validAmount;
  const onRevolut = account === 'gift' ? it.goals.giftRevolut(formatEuro(amount ?? 0)) : null;
  // R35: come cambia la quota dal prossimo mese con questi soldi in più (o in meno)
  const nextQuota = (saved: Cents) => monthlyQuota({ ...goal, saved }, from);
  const savedAfter = validAmount ? goal.saved + (mode === 'add' ? amount! : -amount!) : goal.saved;
  const [quotaNow, quotaAfter] = [nextQuota(goal.saved), nextQuota(savedAfter)];
  const quotaNote = !validAmount ? null
    : mode === 'add' && savedAfter >= goal.target ? it.goals.quotaDone
      : quotaNow !== quotaAfter ? it.goals.quotaChange(formatEuro(quotaNow), formatEuro(quotaAfter)) : null;
  const [fromName, toName] = mode === 'add' ? [it.goals.accounts[account], it.goals.title] : [it.goals.title, it.goals.accounts[account]];
  return (
    <div className="recurring-form">
      <SegmentedControl
        label={it.goals.amount}
        options={[{ value: 'add', label: it.goals.add }, { value: 'remove', label: it.goals.remove }]}
        value={mode}
        onChange={(m) => { setMode(m); setAccount(m === 'add' ? 'gift' : 'budget'); setAmountTextValue(''); setError(null); }}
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
        <p className="sheet-note">
          {tooMuch ? (mode === 'add' ? it.goals.errors.notEnoughFree : it.goals.errors.notEnoughSaved)
            : account === 'gift' ? it.goals.giftNote : account === 'budget' ? it.goals.savingsSame : mode === 'add' ? it.goals.savingsDown : it.goals.savingsUp}
        </p>
        {quotaNote ? <p className="goal-preview">{quotaNote}</p> : null}
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={saving || !validAmount}>
          {validAmount ? it.goals.save(verb, formatEuro(amount!)) : verb}
        </button>
      </form>
    </div>
  );
}
