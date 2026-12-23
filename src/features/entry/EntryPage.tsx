import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  useBills, useCurrentPeriod, useEnvelopeColors, useEnvelopes, useGoals, useLoans, usePeople, usePeriods, usePeriodTransactions, usePots, useSettings, useTransaction,
  useTransactionsSince,
} from '../../app/data';
import { routes } from '../../app/routes';
import { JarPicker, type JarItem } from '../../components/JarPicker';
import { IconCalendar } from '../../components/icons';
import { Keypad } from '../../components/Keypad';
import { MiniToggle } from '../../components/MiniToggle';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TopBar, useCloseScreen } from '../../components/TopBar';
import { useConfirmSheet } from '../../components/ConfirmPanel';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import {
  addLoanEntry, addTransaction, deleteLoanTransaction, deleteTransaction, updateTransaction,
} from '../../db/repositories';
import { today } from '../../domain/clock';
import { addDays, formatShortDate } from '../../domain/dates';
import { preselectedEnvelope, sortEnvelopesForPicker, validateEntry } from '../../domain/entry';
import { summarizePeriod } from '../../domain/envelopes';
import { balanceWith } from '../../domain/loans';
import { formatEuro, formatEuroShort, KEYPAD_MAX_CENTS, keypadCents, keypadDisplay, keypadText } from '../../domain/money';
import { GOALS_POT, openGoals } from '../../domain/goals';
import { entryFeedback } from '../../domain/movements';
import { potDeltaOf, potLines, refundPots, type PotLine } from '../../domain/pots';
import type { Card, Cents, Envelope, Goal, ISODate, Loan, LoanDirection, Period, Person, Settings, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { BillTxEdit } from './BillTxEdit';
import { LoanEntryEdit } from './LoanEntryEdit';
import { PersonJars } from './PersonJars';

type EntryType = 'expense' | 'refund' | 'income' | 'loan';

type RefundTo = 'envelope' | 'pot' | 'goal';

/** Quello che c'era nel modulo: "Annulla e correggi" lo riapre così com'era. */
type Draft = {
  type: EntryType; amountInput: string; envelopeId: string | null; refundTo: RefundTo; goalId: string | null; potId: string | null;
  personId: string | null; direction: LoanDirection; note: string; date: ISODate; impulse: boolean; card: Card | null; source: 'manual' | 'reconcile';
};

const TYPE_PARAM: Record<string, EntryType> = { spesa: 'expense', rimborso: 'refund', prestito: 'loan' };

/** Inserimento rapido: nuovo movimento, oppure modifica con `?id=…` (da Movimenti). */
export function EntryPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const draft = (location.state as { draft?: Draft } | null)?.draft ?? null;
  const editId = params.get('id');
  const editing = useTransaction(editId);
  const current = useCurrentPeriod();
  const periods = usePeriods();
  const envelopes = useEnvelopes();
  const settings = useSettings();
  const people = usePeople();
  const loans = useLoans();
  const bills = useBills();
  const pots = usePots();
  const goals = useGoals();
  const now = today();
  const recent = useTransactionsSince(addDays(now, -60));
  const periodId = editing ? editing.periodId : current?.id;
  const periodTxs = usePeriodTransactions(periodId);

  if (editing === undefined || current === undefined || !periods || !envelopes || !settings || !recent || !periodTxs || !people || !loans || !bills || !pots || !goals) {
    return null;
  }
  if (editId && editing === null) return <Message text={it.entry.notFound} />;
  if (editing && editing.billId) {
    return <BillTxEdit tx={editing} billName={bills.find((b) => b.id === editing.billId)?.name ?? it.casa.title} />;
  }
  if (editing && (editing.type === 'loan' || editing.type === 'debt')) {
    return <LoanEntryEdit tx={editing} people={people} />;
  }
  if (!editing && !current) {
    return <Message text={it.entry.noPeriod} action={{ to: routes.opening, label: it.entry.noPeriodAction }} />;
  }
  const period = periods.find((p) => p.id === periodId);
  if (!period) return <Message text={it.entry.noPeriod} />;

  return (
    <EntryForm
      key={editing?.id ?? location.key}
      draft={editing ? null : draft}
      editing={editing}
      period={period}
      envelopes={envelopes}
      settings={settings}
      periodTxs={periodTxs}
      recentTxs={recent}
      people={people}
      loans={loans}
      pots={refundPots(potLines(pots, settings.monthlyItems))}
      // aperti, più quello del rimborso che sto modificando anche se nel frattempo è comprato
      goals={[...openGoals(goals), ...goals.filter((g) => g.doneAt !== null && g.id === editing?.goalId)]}
      today={now}
      params={params}
    />
  );
}

function Message({ text, action }: { text: string; action?: { to: string; label: string } }) {
  return (
    <>
      <TopBar />
      <div className="placeholder">
        <p>{text}</p>
        {action ? <Link to={action.to} className="text-link">{action.label}</Link> : null}
      </div>
    </>
  );
}

type FormProps = {
  /** da "Annulla e correggi" */
  draft: Draft | null;
  editing: Transaction | null;
  period: Period;
  envelopes: Envelope[];
  settings: Settings;
  periodTxs: Transaction[];
  recentTxs: Transaction[];
  people: Person[];
  loans: Loan[];
  /** Pocket dove può andare un rimborso (R4) */
  pots: PotLine[];
  /** obiettivi dove può andare un rimborso (R34) */
  goals: Goal[];
  today: ISODate;
  params: URLSearchParams;
};

function initialAmount(params: URLSearchParams): Cents {
  const raw = params.get('importo');
  // l'importo nell'indirizzo è in centesimi (Confronta, scorciatoie): ?importo=1240 → € 12,40
  if (!raw || !/^\d+$/.test(raw) || Number(raw) > KEYPAD_MAX_CENTS) return 0;
  return Number(raw);
}

function EntryForm({ draft, editing, period, envelopes, settings, periodTxs, recentTxs, people, loans, pots, goals, today: now, params }: FormProps) {
  const close = useCloseScreen();
  const navigate = useNavigate();
  const [ask, confirmSheet] = useConfirmSheet();
  const colors = useEnvelopeColors();
  const sorted = useMemo(() => sortEnvelopesForPicker(envelopes, recentTxs, now), [envelopes, recentTxs, now]);

  const [type, setType] = useState<EntryType>(() => {
    if (draft) return draft.type;
    if (editing) return editing.type === 'income' || editing.type === 'refund' ? editing.type : 'expense';
    return TYPE_PARAM[params.get('tipo') ?? ''] ?? 'expense';
  });
  /** testo del tastierino ("12", "12,", "12,5"): l'importo in centesimi si ricava da qui */
  const [amountInput, setAmountInput] = useState(() => draft?.amountInput ?? keypadText(editing?.amount ?? initialAmount(params)));
  const amount: Cents = keypadCents(amountInput);
  const [envelopeId, setEnvelopeId] = useState<string | null>(
    () => draft?.envelopeId ?? editing?.envelopeId ?? preselectedEnvelope(sorted, settings.lastEnvelopeId)?.id ?? null,
  );
  /** R4: il rimborso va in una busta o in una Pocket (un regalo da mettere da parte) */
  const [refundTo, setRefundTo] = useState<RefundTo>(() => draft?.refundTo ?? (editing?.goalId ? 'goal' : editing?.potId ? 'pot' : 'envelope'));
  const [goalId, setGoalId] = useState<string | null>(() => draft?.goalId ?? editing?.goalId ?? goals[0]?.id ?? null);
  const [potId, setPotId] = useState<string | null>(() => draft?.potId ?? (editing?.goalId ? null : editing?.potId) ?? pots[0]?.id ?? null);
  const [personId, setPersonId] = useState<string | null>(() => draft?.personId ?? params.get('persona'));
  const [direction, setDirection] = useState<LoanDirection>(draft?.direction ?? 'lent');
  const [note, setNote] = useState(() => draft?.note ?? editing?.note ?? params.get('nota') ?? '');
  const [date, setDate] = useState<ISODate>(() => draft?.date ?? editing?.date ?? now);
  /** R22: spesa d'impulso (solo spese) */
  const [impulse, setImpulse] = useState(() => draft?.impulse ?? editing?.impulse === true);
  const [card] = useState<Card | null>(() => {
    if (draft) return draft.card;
    if (editing) return editing.card;
    const c = params.get('carta');
    return c === 'extra' || c === 'quotidiano' ? c : 'quotidiano';
  });
  // Con un importo già pronto (modifica o parametro) la prima cifra digitata lo sostituisce.
  const [amountTouched, setAmountTouched] = useState(() => !!draft || (!editing && initialAmount(params) === 0));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Residui delle buste senza il movimento che sto modificando.
  const { remaining, put } = useMemo(() => {
    const others = editing ? periodTxs.filter((t) => t.id !== editing.id) : periodTxs;
    const summary = summarizePeriod(envelopes, period, others);
    return {
      remaining: Object.fromEntries(summary.balances.map((b) => [b.envelope.id, b.remaining])),
      put: Object.fromEntries(summary.balances.map((b) => [b.envelope.id, b.put])),
    };
  }, [editing, periodTxs, envelopes, period]);

  const isIncome = type === 'income';
  const isLoan = type === 'loan';
  const toGoal = type === 'refund' && refundTo === 'goal';
  /** in una Pocket: una qualsiasi, o quella degli Obiettivi */
  const toPot = toGoal || (type === 'refund' && refundTo === 'pot');
  const goalLines: PotLine[] = goals.map((g) => ({ id: g.id, name: g.name, balance: g.saved }));
  const pot = !toPot ? null : (toGoal ? goalLines.find((g) => g.id === goalId) : pots.find((p) => p.id === potId)) ?? null;
  const envelope = envelopes.find((e) => e.id === envelopeId) ?? null;
  const person = people.find((p) => p.id === personId) ?? null;
  const pickerEnvelopes = envelope && !sorted.some((e) => e.id === envelope.id) ? [...sorted, envelope] : sorted;
  const amountText = formatEuro(amount, { decimals: 'always' });
  const errors = validateEntry({
    type: isLoan ? 'loan' : type,
    amount,
    envelopeId: isIncome || isLoan ? 'n/a' : toPot ? null : envelopeId,
    potId: toPot ? pot?.id ?? null : null,
    personId,
  });
  const canSave = errors.length === 0 && !saving;

  // Pillola sotto l'importo: cosa cambia.
  /** saldo della Pocket (o dell'obiettivo) senza il movimento che sto modificando */
  const balanceWithout = (line: PotLine): Cents => {
    const old = editing ? potDeltaOf(editing) : null;
    return line.balance - (old && (toGoal ? editing?.goalId : old.potId) === line.id ? old.delta : 0);
  };
  let feedback: { text: string; tone: 'muted' | 'over' | 'accent' } | null = null;
  if (isLoan && person) {
    const after = balanceWith(loans, person.id) + (direction === 'lent' ? amount : -amount);
    const value = formatEuro(Math.abs(after), { decimals: 'always' });
    feedback = {
      text: after > 0 ? it.entry.loanOwesYou(person.name, value) : after < 0 ? it.entry.loanYouOwe(person.name, value) : it.entry.loanEven(person.name),
      tone: 'muted',
    };
  } else if (toPot) {
    if (pot) {
      feedback = { text: it.entry.feedbackPot(pot.name, formatEuro(balanceWithout(pot) + amount, { decimals: 'always' })), tone: 'accent' };
    }
  } else if (!isIncome && !isLoan && envelope) {
    const before = remaining[envelope.id] ?? 0;
    const f = entryFeedback(type === 'refund' ? 'refund' : 'expense', before, amount);
    const value = formatEuro(f.amount, { decimals: 'always' });
    if (f.kind === 'back') feedback = { text: it.entry.feedbackBack(envelope.shortName, value), tone: 'accent' };
    else if (f.kind === 'over') feedback = { text: it.entry.feedbackOver(envelope.shortName, value), tone: 'over' };
    else feedback = { text: it.entry.feedbackLeft(envelope.shortName, value), tone: 'muted' };
  }

  // I vasi: buste ordinate per uso (R12), Pocket, obiettivi. Quello scelto conta già l'importo che scrivi.
  const envelopeJars: JarItem[] = pickerEnvelopes.map((e) => {
    const left = (remaining[e.id] ?? 0) + (e.id !== envelopeId ? 0 : type === 'refund' ? amount : -amount);
    const full = put[e.id] ?? 0;
    return { id: e.id, title: e.shortName, sub: formatEuroShort(left), fill: full > 0 ? left / full : 0, over: left < 0, color: colors.get(e.id) };
  });
  const jarOf = (line: PotLine, full: (after: Cents) => Cents, selected: string | null): JarItem => {
    const after = balanceWithout(line) + (line.id === selected ? amount : 0);
    return { id: line.id, title: line.name, sub: formatEuroShort(after), fill: after / Math.max(1, full(after)), over: after < 0 };
  };
  const richest = Math.max(1, ...pots.map((p) => p.balance + (p.id === potId ? amount : 0)));
  const potJars = pots.map((p) => jarOf(p, () => richest / 0.85, potId));
  const goalJars = goalLines.map((g) => jarOf(g, () => goals.find((x) => x.id === g.id)?.target ?? 0, goalId));
  const shownAmount = `${type === 'refund' || isIncome ? '+' : ''}€\u00a0${keypadDisplay(amountInput)}`;
  const amountSize = shownAmount.length > 9 ? 'entry__amount entry__amount--s' : shownAmount.length > 6 ? 'entry__amount entry__amount--m' : 'entry__amount';

  const saveLabel = editing
    ? it.entry.saveEdit
    : amount === 0
      ? it.entry.writeAmount
      : isLoan && !person
      ? direction === 'lent' ? it.entry.choosePersonLent : it.entry.choosePersonBorrowed
      : isLoan
      ? direction === 'lent'
        ? it.entry.saveLoan(amountText, person?.name ?? '…')
        : it.entry.saveDebt(amountText, person?.name ?? '…')
      : isIncome
        ? it.entry.saveIncome(amountText)
        : type === 'refund'
          ? it.entry.saveRefund(amountText, (toPot ? pot?.name : envelope?.shortName) ?? '')
          : it.entry.saveExpense(amountText, envelope?.shortName ?? '');

  const source = draft?.source ?? (params.get('fonte') === 'confronta' ? 'reconcile' : 'manual');

  /** "Annulla e correggi": toglie il movimento e riapre il modulo com'era. */
  function reopen(undo: () => Promise<void>): () => Promise<void> {
    const before: Draft = { type, amountInput, envelopeId, refundTo, goalId, potId, personId, direction, note, date, impulse, card, source };
    return async () => {
      try {
        await undo();
      } catch (e) {
        console.error(e);
        announce(it.entry.undoError);
        return;
      }
      // il modulo può essere già aperto per un altro movimento: allora si sostituisce
      const open = window.location.hash.startsWith(`#${routes.entry}`);
      navigate(routes.entry, { state: { draft: before }, replace: open });
    };
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      if (isLoan) {
        if (!personId) return;
        const tx = await addLoanEntry(db, { personId, direction, amount, date, reason: note, card });
        announce(
          direction === 'lent' ? it.entry.savedLoan(amountText, person?.name ?? '') : it.entry.savedDebt(amountText, person?.name ?? ''),
          reopen(() => deleteLoanTransaction(db, tx.id)), it.entry.undoAndFix,
        );
      } else {
        const t = type as 'expense' | 'refund' | 'income';
        const fields = {
          type: t, amount, envelopeId: isIncome || toPot ? null : envelopeId, potId: toGoal ? GOALS_POT : toPot ? potId : null,
          goalId: toGoal ? goalId : null,
          note: note.trim(), date, impulse: t === 'expense' && impulse,
        };
        if (editing) {
          await updateTransaction(db, editing.id, fields);
        } else {
          const tx = await addTransaction(db, {
            ...fields, card, source,
            recurringId: null, personId: null, loanAllocations: null, billId: null,
          });
          // Torna alla schermata di prima con "Salvati € 12,40 in Vita · Annulla e correggi".
          announce(
            isIncome ? it.entry.savedIncome(amountText) : it.entry.saved(amountText, (toPot ? pot?.name : envelope?.shortName) ?? ''),
            reopen(() => deleteTransaction(db, tx.id)), it.entry.undoAndFix,
          );
        }
      }
      close();
    } catch (e) {
      console.error(e);
      setError(it.entry.saveError);
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing || !(await ask({ title: it.entry.delete, message: it.entry.confirmDelete, confirmLabel: it.entry.delete }))) return;
    await deleteTransaction(db, editing.id);
    close();
  }

  const dateLabel = date === now ? it.entry.today : date === addDays(now, -1) ? it.entry.yesterday : formatShortDate(date);
  const typeOptions = editing
    ? [
        { value: 'expense' as const, label: it.entry.types.expense },
        { value: 'refund' as const, label: it.entry.types.refund },
      ]
    : [
        { value: 'expense' as const, label: it.entry.types.expense },
        { value: 'refund' as const, label: it.entry.types.refund },
        { value: 'loan' as const, label: it.entry.types.loan },
      ];

  return (
    <form
      className="entry entry--new"
      aria-label={editing ? it.entry.titleEdit : it.entry.titleNew}
      onSubmit={(e) => { e.preventDefault(); void save(); }}
    >
      <h1 className="visually-hidden">{editing ? it.entry.titleEdit : it.entry.titleNew}</h1>
      <TopBar
        cross
        center={
          isIncome ? (
            <span className="entry__type-static">{it.entry.income}</span>
          ) : (
            <SegmentedControl label={it.entry.typeLabel} options={typeOptions} value={type as 'expense' | 'refund' | 'loan'} onChange={setType} />
          )
        }
      />

      <div className="entry__amount-block">
        {isIncome ? <p className="entry__hint">{it.entry.incomeHint}</p> : null}
        <p className={amountInput === '' ? `${amountSize} is-zero` : amountSize}>{shownAmount}</p>
        <div className="entry__effects">
          {feedback ? <p role="status" className={`effect effect--${feedback.tone}`}>{feedback.text}</p> : null}
          {/* La data è un chip con la scritta: una data diversa da oggi si vede (diventa scuro). */}
          <label className={date === now ? 'date-chip' : 'date-chip is-changed'} aria-label={it.entry.dateLabel(dateLabel)}>
            <IconCalendar size={16} />
            {dateLabel}
            <input type="date" value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value); }} />
          </label>
        </div>
      </div>

      {/* Prestito e Rimborso: prima la scelta secondaria (chi presta, dove va), poi i vasi. */}
      {isLoan ? (
        <>
          <MiniToggle
            label={it.entry.loanDirection}
            options={[{ value: 'lent', label: it.entry.loanLent }, { value: 'borrowed', label: it.entry.loanBorrowed }]}
            value={direction}
            onChange={setDirection}
          />
          <PersonJars people={people} loans={loans} value={personId} change={direction === 'lent' ? amount : -amount} onChange={setPersonId} />
        </>
      ) : !isIncome ? (
        <>
          {type === 'refund' && pots.length > 0 ? (
            <MiniToggle
              label={it.entry.refundTo}
              options={[{ value: 'envelope', label: it.entry.refundToEnvelope }, { value: 'pot', label: it.entry.refundToPot }, ...(goals.length > 0 ? [{ value: 'goal' as const, label: it.entry.refundToGoal }] : [])]}
              value={refundTo}
              onChange={setRefundTo}
            />
          ) : null}
          {toGoal
            ? <JarPicker key="goals" label={it.entry.whichGoal} items={goalJars} value={goalId} onChange={setGoalId} max={4} />
            : toPot
            ? <JarPicker key="pots" label={it.entry.whichPot} items={potJars} value={potId} onChange={setPotId} max={4} />
            : <JarPicker key="envelopes" label={type === 'refund' ? it.entry.whereBack : it.entry.whichEnvelope} items={envelopeJars} value={envelopeId} onChange={setEnvelopeId} />}
        </>
      ) : null}

      <div className="entry__section entry__note-row">
        <label htmlFor="entry-note" className="visually-hidden">{isLoan ? it.entry.reason : it.entry.note}</label>
        <input
          id="entry-note"
          className="text-input"
          type="text"
          value={note}
          placeholder={isLoan ? it.entry.reasonPlaceholder : type === 'refund' ? it.entry.refundNotePlaceholder : it.entry.noteOptional}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            // "Fine" sulla tastiera chiude la tastiera, non salva.
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          }}
        />
        {type === 'expense' ? (
          <button
            type="button"
            className="impulse-toggle"
            aria-pressed={impulse}
            title={it.insights.impulseHint}
            onClick={() => setImpulse((v) => !v)}
          >
            {it.insights.impulseToggle}
          </button>
        ) : null}
      </div>

      <Keypad
        value={amountInput}
        replaceOnNextDigit={!amountTouched}
        onChange={(text) => { setAmountInput(text); setAmountTouched(true); }}
      />

      {error ? <p className="entry__error" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!canSave}>{saveLabel}</button>
      {editing ? (
        <button type="button" className="quiet-button" onClick={() => void remove()}>{it.entry.delete}</button>
      ) : null}
      {confirmSheet}
    </form>
  );
}
