import { useState } from 'react';
import { useSettings } from '../../app/data';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { OptionList } from '../../components/OptionList';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Switch } from '../../components/Switch';
import { db } from '../../db/database';
import { deleteRecurring, newId, runRecurringCharges, saveRecurring } from '../../db/repositories';
import { nowISO, today } from '../../domain/clock';
import { addMonthsId } from '../../domain/dates';
import { parseEuro, amountText } from '../../domain/money';
import { formatEuro } from '../../domain/money';
import { frequencyOf, nextChargeDate, RECURRING_FREQUENCIES, recurringDuePeriod, recurringQuota } from '../../domain/recurring';
import { SavingPrompt } from '../../components/SavingPrompt';
import { accountCards, needsCardChoice } from '../../domain/accounts';
import { guessRecurringKind, kindOf, remainingInstallments } from '../../domain/fixedKinds';
import type { Card, FixedKind, Recurring, RecurringFrequency } from '../../domain/types';
import { it } from '../../i18n/it';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

const monthName = (id: string) => it.months.long[Number(id.slice(5, 7)) - 1] ?? id;

/** "marzo 2027" */
function monthLabel(id: string): string {
  const [y, m] = id.split('-');
  return `${it.months.long[Number(m) - 1] ?? id} ${y}`;
}

/** Mesi proponibili per il prossimo addebito: i prossimi 24 a partire da questo (un annuale può essere tra 12 mesi). */
function monthOptions(from: string, selected: string): string[] {
  const list = Array.from({ length: 24 }, (_, i) => addMonthsId(from, i));
  return list.includes(selected) ? list : [selected, ...list];
}

/** Mesi per l'ultima rata: i prossimi 5 anni (più quello già scelto, se è prima). */
function lastDueOptions(from: string, selected: string | null): string[] {
  const list = Array.from({ length: 60 }, (_, i) => addMonthsId(from, i));
  return selected && !list.includes(selected) ? [selected, ...list] : list;
}

type Props = {
  /** abbonamento da modificare, oppure 'new' per crearne uno; null = pannello chiuso */
  target: Recurring | 'new' | null;
  defaultEnvelopeId: string;
  /** prossimo "Inizio del mese" (primo mese in cui si può accantonare) */
  opening: string;
  periodStartDay: number;
  onClose: () => void;
};

type FormProps = { target: Recurring | 'new'; defaultEnvelopeId: string; opening: string; periodStartDay: number; onDone: () => void };

/** Pannello di modifica: importo, giorno, carta, attivo; Elimina / Salva (R8). */
export function RecurringSheet({ target, defaultEnvelopeId, opening, periodStartDay, onClose }: Props) {
  return (
    <BottomSheet
      open={target !== null}
      onClose={onClose}
      title={target === 'new' ? it.recurring.sheetNew : target?.name ?? ''}
    >
      {target !== null ? (
        <RecurringForm
          key={target === 'new' ? 'new' : target.id}
          target={target}
          defaultEnvelopeId={defaultEnvelopeId}
          opening={opening}
          periodStartDay={periodStartDay}
          onDone={onClose}
        />
      ) : null}
    </BottomSheet>
  );
}

function RecurringForm({ target, defaultEnvelopeId, opening, periodStartDay, onDone }: FormProps) {
  const existing = target === 'new' ? null : target;
  const [confirming, setConfirming] = useState(false);
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? amountText(existing.amount) : '');
  const [day, setDay] = useState(existing?.dayOfMonth ?? 1);
  const [frequency, setFrequency] = useState<RecurringFrequency>(existing ? frequencyOf(existing) : 1);
  const thisMonth = today().slice(0, 7);
  const [nextMonth, setNextMonth] = useState<string>(() =>
    existing && frequencyOf(existing) > 1 ? nextChargeDate(existing, today()).slice(0, 7) : thisMonth,
  );
  const [card, setCard] = useState<Card>(existing?.card ?? 'extra');
  const [active, setActive] = useState(existing?.active ?? true);
  const [saving, setSaving_] = useState(existing?.saving === true);
  const [saveFrom, setSaveFrom] = useState<string | null>(existing?.saveFrom ?? null);
  const [fund, setFund] = useState(existing?.fund ?? 0);
  const [prompting, setPrompting] = useState(false);
  const settings = useSettings();
  const accounts = settings?.accounts ?? [];
  /** da quale conto parte (null = Revolut, Pocket Spese fisse) */
  const [payFrom, setPayFrom] = useState<string | null>(existing?.payFrom ?? null);
  const [payCard, setPayCard] = useState<string | null>(existing?.payCard ?? null);
  const payAccount = accounts.find((a) => a.id === payFrom) ?? null;
  // Carta da scegliere: Revolut (Quotidiano/Extra), oppure quelle del conto se ne ha più di una.
  const accountCardList = accountCards(payAccount);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** R32: tipo scelto a mano (null = indovinato dal nome finché non lo scegli) */
  const [pickedKind, setPickedKind] = useState<FixedKind | null>(existing?.kind ?? null);
  const kind: FixedKind = pickedKind ?? (existing ? kindOf(existing) : guessRecurringKind(name));
  const [lastDue, setLastDue] = useState<string | null>(existing?.lastDue ?? null);

  const cents = parseEuro(amount);
  const valid = name.trim() !== '' && cents !== null && cents > 0;
  // Scadenza per cui si accantona: il primo addebito dal prossimo "Inizio del mese".
  const draft = { dayOfMonth: day, frequency, anchorMonth: nextMonth };
  const due = frequency > 1 ? recurringDuePeriod(draft, opening, periodStartDay) : null;
  // Quota del primo mese in cui si accantona (da saveFrom, o dal prossimo "Inizio del mese").
  const quotaFrom = saveFrom && saveFrom > opening ? saveFrom : opening;
  const quota = cents && cents > 0 && saving
    ? recurringQuota({ ...draft, id: '', name, amount: cents, envelopeId: '', card, active: true, createdAt: '', saving, saveFrom, fund }, quotaFrom, periodStartDay)
    : 0;

  async function save() {
    if (!valid || cents === null) {
      setError(it.recurring.invalid);
      return;
    }
    setBusy(true);
    try {
      await saveRecurring(db, {
        id: existing?.id ?? newId(),
        name,
        amount: cents,
        dayOfMonth: day,
        frequency,
        anchorMonth: frequency > 1 ? nextMonth : null,
        saving: frequency > 1 && saving && !payFrom,
        saveFrom: frequency > 1 && saving && !payFrom ? saveFrom : null,
        payFrom: payAccount ? payAccount.id : null,
        payCard: payAccount && needsCardChoice(payAccount) ? (accountCardList.find((c) => c.id === payCard)?.id ?? accountCardList[0]!.id) : null,
        fund: frequency > 1 && saving ? fund : 0,
        kind,
        lastDue: kind === 'installment' ? lastDue : null,
        envelopeId: existing?.envelopeId ?? defaultEnvelopeId,
        card,
        active,
        createdAt: existing?.createdAt ?? nowISO(),
      });
      // Un addebito già maturato in questo mese (es. riattivato dopo una pausa) si scala subito.
      await runRecurringCharges(db, today());
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.recurring.error);
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    await deleteRecurring(db, existing.id);
    onDone();
  }

  if (prompting && cents !== null && cents > 0 && due) {
    return (
      <SavingPrompt
        name={name.trim() || it.recurring.sheetNew}
        target={cents}
        due={due}
        frequency={frequency}
        opening={opening}
        initial={{ saveFrom: saveFrom ?? undefined, fund }}
        onYes={(c) => {
          setSaving_(true);
          setSaveFrom(c.saveFrom);
          setFund(c.fund);
          setPrompting(false);
        }}
        onNo={() => {
          setSaving_(false);
          setPrompting(false);
        }}
      />
    );
  }

  if (confirming) {
    return <ConfirmPanel message={it.recurring.confirmDelete(existing?.name ?? '')} confirmLabel={it.recurring.delete} onConfirm={() => void remove()} onCancel={() => setConfirming(false)} />;
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      {existing ? null : (
        <div className="entry__section">
          <label htmlFor="rec-name" className="entry__label">{it.recurring.name}</label>
          <input id="rec-name" className="text-input" value={name} placeholder={it.recurring.namePlaceholder} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      <div className="recurring-form__grid">
        <AmountField id="rec-amount" label={it.recurring.amount} value={amount} onChange={setAmount} invalid={amount !== '' && (cents === null || cents <= 0)} />
        <div className="select-field">
          <label htmlFor="rec-frequency">{it.recurring.frequencyLabel}</label>
          <select id="rec-frequency" value={frequency} onChange={(e) => setFrequency(Number(e.target.value) as RecurringFrequency)}>
            {RECURRING_FREQUENCIES.map((f) => <option key={f} value={f}>{it.recurring.frequency[f]}</option>)}
          </select>
        </div>
      </div>
      <div className={frequency > 1 ? 'recurring-form__grid recurring-form__grid--month' : undefined}>
        <div className="select-field">
          <label htmlFor="rec-day">{it.recurring.day}</label>
          <select id="rec-day" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAYS.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        {frequency > 1 ? (
          <div className="select-field">
            <label htmlFor="rec-next">{it.recurring.nextMonth}</label>
            <select id="rec-next" value={nextMonth} onChange={(e) => setNextMonth(e.target.value)}>
              {monthOptions(thisMonth, nextMonth).map((id) => <option key={id} value={id}>{monthLabel(id)}</option>)}
            </select>
          </div>
        ) : null}
      </div>
      {frequency > 1 ? <p className="muted-note">{it.recurring.nextMonthHint}</p> : null}
      <OptionList
        legend={it.kinds.question}
        value={kind}
        onChange={(k) => setPickedKind(k)}
        options={(['essential', 'installment', 'subscription'] as const).map((k) => ({ value: k, title: it.kinds.names[k], detail: it.kinds.details[k] }))}
      />
      {kind === 'installment' ? (
        <div className="select-field">
          <label htmlFor="rec-last">{it.kinds.lastDue}</label>
          <select id="rec-last" value={lastDue ?? ''} onChange={(e) => setLastDue(e.target.value || null)}>
            <option value="">{it.kinds.noLastDue}</option>
            {lastDueOptions(thisMonth, lastDue).map((id) => <option key={id} value={id}>{monthLabel(id)}</option>)}
          </select>
        </div>
      ) : null}
      {kind === 'installment' && lastDue && cents ? (
        <p className="muted-note">{it.kinds.remaining(remainingInstallments({ dayOfMonth: day, frequency, anchorMonth: frequency > 1 ? nextMonth : null, lastDue }, today()) ?? 0, formatEuro((remainingInstallments({ dayOfMonth: day, frequency, anchorMonth: frequency > 1 ? nextMonth : null, lastDue }, today()) ?? 0) * cents))}</p>
      ) : kind === 'installment' ? <p className="muted-note">{it.kinds.lastDueHint}</p> : null}
      {accounts.length > 0 ? (
        <div className="select-field">
          <label htmlFor="rec-pay-from">{it.accounts2.payFrom}</label>
          <select id="rec-pay-from" value={payFrom ?? ''} onChange={(e) => setPayFrom(e.target.value || null)}>
            <option value="">{it.accounts2.payFromRevolutFixed}</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      ) : null}
      {frequency > 1 && !payFrom ? (
        <Switch
          label={it.saving.switchLabel}
          hint={saving
            ? `${it.saving.onHint(formatEuro(quota), monthName(quotaFrom))} · ${it.saving.onFundHint(formatEuro(fund), formatEuro(cents ?? 0))}`
            : it.saving.offHintRecurring(monthName(nextMonth), formatEuro(cents ?? 0))}
          checked={saving}
          onChange={(on) => {
            if (!on) setSaving_(false);
            else if (cents === null || cents <= 0) setError(it.recurring.invalid);
            else setPrompting(true);
          }}
        />
      ) : null}
      {!payAccount ? (
        <div className="recurring-form__card">
          <span className="entry__label">{it.recurring.card}</span>
          <SegmentedControl
            label={it.recurring.card}
            options={[
              { value: 'extra', label: it.cards.extra },
              { value: 'quotidiano', label: it.cards.quotidiano },
            ]}
            value={card}
            onChange={setCard}
          />
        </div>
      ) : needsCardChoice(payAccount) ? (
        <div className="select-field">
          <label htmlFor="rec-pay-card">{it.accounts2.cardLabel}</label>
          <select id="rec-pay-card" value={payCard ?? accountCardList[0]!.id} onChange={(e) => setPayCard(e.target.value)}>
            {accountCardList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      ) : null}
      <Switch label={it.recurring.active} hint={it.recurring.activeHint} checked={active} onChange={setActive} />
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <div className="recurring-form__actions">
        {existing ? (
          <button type="button" className="outcome__button outcome__button--secondary" onClick={() => setConfirming(true)}>{it.recurring.delete}</button>
        ) : null}
        <button type="submit" className="primary-button recurring-form__save" disabled={busy}>{it.recurring.save}</button>
      </div>
    </form>
  );
}
