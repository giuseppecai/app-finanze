import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useBills, useCurrentPeriod, useEnvelopeColors, useEnvelopes, useGoals, useLoans, usePeople, usePeriods, usePeriodTransactions, usePots, useSettings, useTransaction,
  useTransactionsSince,
} from '../../app/data';
import { routes } from '../../app/routes';
import { ChipRow, initialOf, type ChipItem } from '../../components/ChipRow';
import { IconCalendar, IconPencil } from '../../components/icons';
import { Keypad } from '../../components/Keypad';
import { MiniToggle } from '../../components/MiniToggle';
import { SymbolIcon } from '../../components/Symbol';
import { TypeMenu } from '../../components/TypeMenu';
import { TopBar, useCloseScreen } from '../../components/TopBar';
import { useConfirmSheet } from '../../components/ConfirmPanel';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import {
  addLoanEntry, addTransaction, deleteTransaction, updateTransaction,
} from '../../db/repositories';
import { today } from '../../domain/clock';
import { addDays, formatShortDate } from '../../domain/dates';
import { preselectedEnvelope, sortEnvelopesForPicker, validateEntry } from '../../domain/entry';
import { summarizePeriod } from '../../domain/envelopes';
import { colorVars } from '../../domain/envelopeColor';
import { balanceWith } from '../../domain/loans';
import { formatEuro, KEYPAD_MAX_CENTS, keypadCents, keypadDisplay, keypadText } from '../../domain/money';
import { GOALS_POT, openGoals } from '../../domain/goals';
import { entryFeedback } from '../../domain/movements';
import { potDeltaOf, potLines, refundPots, type PotLine } from '../../domain/pots';
import type { Card, Cents, Envelope, Goal, ISODate, Loan, LoanDirection, Period, Person, Settings, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { BillTxEdit } from './BillTxEdit';
import { LoanEntryEdit } from './LoanEntryEdit';
import { PersonChips } from './PersonChips';

type EntryType = 'expense' | 'refund' | 'income' | 'loan';

const TYPE_PARAM: Record<string, EntryType> = { spesa: 'expense', rimborso: 'refund', prestito: 'loan' };

/** Inserimento rapido: nuovo movimento, oppure modifica con `?id=…` (da Movimenti). */
export function EntryPage() {
  const [params] = useSearchParams();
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
      key={editing?.id ?? 'new'}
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

function EntryForm({ editing, period, envelopes, settings, periodTxs, recentTxs, people, loans, pots, goals, today: now, params }: FormProps) {
  const close = useCloseScreen();
  const [ask, confirmSheet] = useConfirmSheet();
  const colors = useEnvelopeColors();
  const sorted = useMemo(() => sortEnvelopesForPicker(envelopes, recentTxs, now), [envelopes, recentTxs, now]);

  const [type, setType] = useState<EntryType>(() => {
    if (editing) return editing.type === 'income' || editing.type === 'refund' ? editing.type : 'expense';
    return TYPE_PARAM[params.get('tipo') ?? ''] ?? 'expense';
  });
  /** testo del tastierino ("12", "12,", "12,5"): l'importo in centesimi si ricava da qui */
  const [amountInput, setAmountInput] = useState(() => keypadText(editing?.amount ?? initialAmount(params)));
  const amount: Cents = keypadCents(amountInput);
  const [envelopeId, setEnvelopeId] = useState<string | null>(
    () => editing?.envelopeId ?? preselectedEnvelope(sorted, settings.lastEnvelopeId)?.id ?? null,
  );
  /** R4: il rimborso va in una busta o in una Pocket (un regalo da mettere da parte) */
  const [refundTo, setRefundTo] = useState<'envelope' | 'pot' | 'goal'>(() => (editing?.goalId ? 'goal' : editing?.potId ? 'pot' : 'envelope'));
  const [goalId, setGoalId] = useState<string | null>(() => editing?.goalId ?? goals[0]?.id ?? null);
  const [potId, setPotId] = useState<string | null>(() => (editing?.goalId ? null : editing?.potId) ?? pots[0]?.id ?? null);
  const [personId, setPersonId] = useState<string | null>(() => params.get('persona'));
  const [direction, setDirection] = useState<LoanDirection>('lent');
  const [note, setNote] = useState(() => editing?.note ?? params.get('nota') ?? '');
  const [date, setDate] = useState<ISODate>(() => editing?.date ?? now);
  /** R22: spesa d'impulso (solo spese) */
  const [impulse, setImpulse] = useState(() => editing?.impulse === true);
  const [card] = useState<Card | null>(() => {
    if (editing) return editing.card;
    const c = params.get('carta');
    return c === 'extra' || c === 'quotidiano' ? c : 'quotidiano';
  });
  // Con un importo già pronto (modifica o parametro) la prima cifra digitata lo sostituisce.
  const [amountTouched, setAmountTouched] = useState(() => !editing && initialAmount(params) === 0);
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

  // Pillola sotto l'importo: effetto della spesa sulla busta, con la mini barra di quanto resterà.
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
      // Saldo della Pocket senza il movimento che sto modificando.
      const old = editing ? potDeltaOf(editing) : null;
      const before = pot.balance - (old && (toGoal ? editing?.goalId : old.potId) === pot.id ? old.delta : 0);
      feedback = { text: it.entry.feedbackPot(pot.name, formatEuro(before + amount, { decimals: 'always' })), tone: 'accent' };
    }
  } else if (!isIncome && !isLoan && envelope) {
    const before = remaining[envelope.id] ?? 0;
    const f = entryFeedback(type === 'refund' ? 'refund' : 'expense', before, amount);
    const value = formatEuro(f.amount, { decimals: 'always' });
    if (f.kind === 'back') feedback = { text: it.entry.feedbackBack(envelope.shortName, value), tone: 'accent' };
    else if (f.kind === 'over') feedback = { text: it.entry.feedbackOver(envelope.shortName, value), tone: 'over' };
    else feedback = { text: it.entry.feedbackLeft(envelope.shortName, value), tone: 'muted' };
  }

  // Fila delle buste (ordinate per uso, R12) e delle Pocket: anello di quanto è speso, "restano € X".
  const envelopeChips: ChipItem[] = pickerEnvelopes.map((e) => {
    const rest = remaining[e.id] ?? 0;
    const p = put[e.id] ?? 0;
    return {
      id: e.id, initial: initialOf(e.shortName), title: e.shortName, color: colors.get(e.id),
      sub: rest < 0 ? it.entry.chipOver(formatEuro(-rest)) : it.entry.chipLeft(formatEuro(rest)),
      fill: p > 0 ? (p - rest) / p : rest < 0 ? 1 : 0, over: rest < 0,
    };
  });
  const potChips: ChipItem[] = pots.map((p) => ({ id: p.id, initial: initialOf(p.name), title: p.name, sub: formatEuro(p.balance), fill: null }));
  const goalChips: ChipItem[] = goalLines.map((g) => ({ id: g.id, initial: initialOf(g.name), title: g.name, sub: formatEuro(g.balance), fill: null }));
  // Il colore della busta scelta tinge cursore, pillola dell'effetto e Salva; prestiti e Pocket restano viola.
  const look = !isLoan && !toPot && envelope ? (colorVars(colors.get(envelope.id)) as CSSProperties) : undefined;
  const [whole, decimals] = keypadDisplay(amountInput).split(',');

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

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      if (isLoan) {
        if (!personId) return;
        await addLoanEntry(db, { personId, direction, amount, date, reason: note, card });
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
            ...fields, card, source: params.get('fonte') === 'confronta' ? 'reconcile' : 'manual',
            recurringId: null, personId: null, loanAllocations: null, billId: null,
          });
          // Torna alla schermata di prima con "Salvati € 12,40 in Vita · Annulla".
          announce(
            isIncome ? it.entry.savedIncome(amountText) : it.entry.saved(amountText, (toPot ? pot?.name : envelope?.shortName) ?? ''),
            () => deleteTransaction(db, tx.id),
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
      className="entry"
      style={look}
      aria-label={editing ? it.entry.titleEdit : it.entry.titleNew}
      onSubmit={(e) => { e.preventDefault(); void save(); }}
    >
      <TopBar
        cross
        center={
          isIncome ? (
            <span className="entry__type-static">{it.entry.income}</span>
          ) : (
            <TypeMenu label={it.entry.typeLabel} options={typeOptions} value={type as 'expense' | 'refund' | 'loan'} onChange={setType} />
          )
        }
        right={
          /* La data è un chip con la scritta: una data diversa da oggi si vede (diventa scuro). */
          <label className={date === now ? 'date-chip' : 'date-chip is-changed'} aria-label={it.entry.dateLabel(dateLabel)}>
            <IconCalendar size={18} />
            {dateLabel}
            <input type="date" value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value); }} />
          </label>
        }
      />

      <div className="entry__amount-block">
        {isIncome ? <p className="entry__hint">{it.entry.incomeHint}</p> : null}
        <p className="entry__amount" aria-live="polite">
          {type === 'refund' || isIncome ? <span className="sign">+</span> : null}<span className="cur">€</span>
          <span className={amountInput === '' ? 'is-empty' : undefined}>{whole}{decimals !== undefined ? <span className="dec">,{decimals}</span> : null}</span>
          <span className="caret" aria-hidden="true" />
        </p>
        {feedback ? <p className={`effect effect--${feedback.tone}`}>{feedback.text}</p> : null}
      </div>

      {/* Una sola struttura per Spesa, Rimborso e Prestito: titolo della sezione a sinistra,
          scelta secondaria (busta/Pocket, chi presta) come interruttore piccolo a destra. */}
      {isLoan ? (
        <div className="entry__section">
          <div className="entry__head">
            <h2 className="entry__label">{direction === 'lent' ? it.entry.toWhom : it.entry.fromWhom}</h2>
            <MiniToggle
              label={it.entry.loanDirection}
              options={[{ value: 'lent', label: it.entry.loanLent }, { value: 'borrowed', label: it.entry.loanBorrowed }]}
              value={direction}
              onChange={setDirection}
            />
          </div>
          <PersonChips people={people} loans={loans} value={personId} onChange={setPersonId} />
        </div>
      ) : !isIncome ? (
        <div className="entry__section">
          <div className="entry__head">
            <h2 className="entry__label">{toGoal ? it.entry.whichGoal : toPot ? it.entry.whichPot : type === 'refund' ? it.entry.whereBack : it.entry.whichEnvelope}</h2>
            {type === 'refund' && pots.length > 0 ? (
              <MiniToggle
                label={it.entry.refundTo}
                options={[{ value: 'envelope', label: it.entry.refundToEnvelope }, { value: 'pot', label: it.entry.refundToPot }, ...(goals.length > 0 ? [{ value: 'goal' as const, label: it.entry.refundToGoal }] : [])]}
                value={refundTo}
                onChange={setRefundTo}
              />
            ) : null}
          </div>
          {toGoal
            ? <ChipRow label={it.entry.whichGoal} items={goalChips} value={goalId} onChange={setGoalId} />
            : toPot
            ? <ChipRow label={it.entry.potLabel} items={potChips} value={potId} onChange={setPotId} />
            : <ChipRow label={it.entry.envelopeLabel} items={envelopeChips} value={envelopeId} onChange={setEnvelopeId} />}
        </div>
      ) : null}

      <div className="entry__section entry__note-row">
        <label htmlFor="entry-note" className="visually-hidden">{isLoan ? it.entry.reason : it.entry.note}</label>
        <IconPencil size={18} className="entry__note-icon" />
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
            <SymbolIcon id="zap" size={16} />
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
