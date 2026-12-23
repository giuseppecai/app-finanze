import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLoans, usePeople } from '../../app/data';
import { routes } from '../../app/routes';
import { useCountUp } from '../../components/motion';
import { PageHeader } from '../../components/PageHeader';
import { announce } from '../../components/Toast';
import { db } from '../../db/database';
import { deletePotEvent, movePot, registerRepayment, undoRepaymentTransaction } from '../../db/repositories';
import { today } from '../../domain/clock';
import { formatShortDate } from '../../domain/dates';
import { applyRepayment, mainDebtor, personBalances, totalDebt, totalOwed, type PersonBalance } from '../../domain/loans';
import { formatEuro, parseEuro, amountText } from '../../domain/money';
import type { Loan, Person } from '../../domain/types';
import { it } from '../../i18n/it';

/** Restituzione appena registrata: l'app ricorda di rimetterla in Risparmi (R31). */
type PutBack = { amount: number; name: string } | null;

/** Colori delle persone, nell'ordine della lista (quante sono: si ricomincia). */
const COLORS = 5;

/** Prestiti (R9, R31): un promemoria di chi ti deve quanto. Le Pocket non si muovono da sole. */
export function LoansPage() {
  const loans = useLoans();
  const people = usePeople();
  const [params] = useSearchParams();
  /** undefined = non ancora toccato: aperta la prima persona (o quella nell'indirizzo) */
  const [picked, setPicked] = useState<string | null | undefined>(() => params.get('persona') ?? undefined);
  const [history, setHistory] = useState(false);
  const [putBack, setPutBack] = useState<PutBack>(null);
  const [putting, setPutting] = useState(false);
  const toGet = totalOwed(loans ?? []);
  const shownTotal = useCountUp('loans:total', toGet);
  if (!loans || !people) return null;

  const names = new Map(people.map((p) => [p.id, p]));
  const nameOf = (id: string) => names.get(id)?.name ?? it.movements.unknownPerson;
  const balances = personBalances(loans);
  const creditors = balances.filter((b) => b.balance > 0);
  const debts = balances.filter((b) => b.balance < 0);
  const toGive = totalDebt(loans);
  const open = picked === undefined ? balances[0]?.personId ?? null : picked;
  const main = mainDebtor(balances);
  const hasClosed = loans.some((l) => l.closedAt !== null || l.remaining === 0);

  const [title, accent] = creditors.length > 0
    ? [it.loans.theyOwe(formatEuro(toGet)), creditors.length === 1 ? it.loans.onlyMissing(nameOf(creditors[0]!.personId)) : main ? it.loans.mostlyFrom(nameOf(main)) : it.loans.fromMany(creditors.length)]
    : debts.length > 0
      ? [it.loans.youOweTitle(formatEuro(toGive)), debts.length === 1 ? it.loans.toOne(nameOf(debts[0]!.personId)) : it.loans.toMany(debts.length)]
      : [it.loans.allEven, it.loans.noneOpen];

  async function putInSavings() {
    if (!putBack || putting) return;
    setPutting(true);
    try {
      const event = await movePot(db, 'savings', { kind: 'put', amount: putBack.amount }, today(), it.movements.repayment(putBack.name));
      setPutBack(null);
      announce(it.loans.putBackDone(formatEuro(putBack.amount)), () => deletePotEvent(db, event.id));
    } catch (e) {
      console.error(e);
    } finally {
      setPutting(false);
    }
  }

  return (
    <>
      <PageHeader full title={title} accent={accent} chip={{ text: it.loans.reminderChip }} />
      <div className="stack">
        {creditors.length > 0 ? (
          <section className="card--prugna owed" aria-label={it.loans.toGet}>
            <div className="hero-water__head"><h2>{it.loans.toGet}</h2><span className="pill-mark">{it.loans.people(creditors.length)}</span></div>
            <p className="hero-water__amount">
              <span className="visually-hidden">{formatEuro(toGet)}</span><span aria-hidden="true">{formatEuro(shownTotal)}</span>
            </p>
            <span className="owed__bar" aria-hidden="true">
              {creditors.map((b, i) => <i key={b.personId} className={`person-${i % COLORS}`} style={{ flexGrow: b.balance }} />)}
            </span>
            {toGive > 0 ? <p className="owed__debt">{it.loans.youOweTotal(formatEuro(toGive))}</p> : null}
          </section>
        ) : null}

        {putBack ? (
          <section className="card ask-card" aria-label={it.loans.putBackTitle}>
            <h2>{it.loans.putBackTitle}</h2>
            <p>{it.loans.putBackText(formatEuro(putBack.amount), putBack.name)}</p>
            <div className="ask-card__actions">
              <button type="button" className="solid-button" disabled={putting} onClick={() => void putInSavings()}>{it.loans.putBackAction}</button>
              <button type="button" className="soft-button" onClick={() => setPutBack(null)}>{it.loans.putBackLater}</button>
            </div>
          </section>
        ) : null}

        {balances.map((b, i) => (
          <PersonCard
            key={b.personId}
            color={i % COLORS}
            balance={b}
            person={names.get(b.personId)}
            loans={loans}
            open={open === b.personId}
            onToggle={() => setPicked(open === b.personId ? null : b.personId)}
            onRegistered={(txId, text, back) => {
              setPicked(b.personId);
              setPutBack(back);
              announce(text, async () => {
                setPutBack(null);
                await undoRepaymentTransaction(db, txId);
              });
            }}
          />
        ))}

        <p className="page-note">{balances.length > 0 ? it.loans.oldestFirst : it.loans.howToLend}</p>
        <Link to={`${routes.entry}?tipo=prestito`} className="primary-button">{it.loans.newLoan}</Link>
        {hasClosed ? (
          <button type="button" className="soft-button" aria-expanded={history} onClick={() => setHistory((h) => !h)}>{history ? it.loans.hideHistory : it.loans.closedHistory}</button>
        ) : null}
        {history ? <ClosedHistory loans={loans} names={names} /> : null}
      </div>
    </>
  );
}

type CardProps = {
  color: number;
  balance: PersonBalance;
  person: Person | undefined;
  loans: Loan[];
  open: boolean;
  onToggle: () => void;
  /** back: la restituzione da rimettere in Risparmi (solo prestiti fatti da te) */
  onRegistered: (txId: string, text: string, back: PutBack) => void;
};

function PersonCard({ color, balance, person, loans, open, onToggle, onRegistered }: CardProps) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = person?.name ?? it.movements.unknownPerson;
  const lent = balance.balance > 0;
  const total = Math.abs(balance.balance);

  const parsed = text.trim() === '' ? 0 : parseEuro(text);
  const amount = parsed ?? 0;
  const tooMuch = amount > total;
  const preview = amount > 0 && !tooMuch ? applyRepayment(loans, balance.personId, amount, 'preview') : null;
  const covered = new Map((preview?.allocations ?? []).map((a) => [a.loanId, a.amount]));

  let previewText = '';
  if (parsed === null) previewText = it.reconcile.invalid;
  else if (tooMuch) previewText = it.loans.tooMuch(formatEuro(total, { decimals: 'always' }));
  else if (amount > 0) {
    const money = formatEuro(amount, { decimals: 'always' });
    const left = formatEuro(total - amount, { decimals: 'always' });
    previewText = lent
      ? amount === total ? it.loans.previewAll(money) : it.loans.previewPart(left, money)
      : amount === total ? it.loans.previewDebtAll(money) : it.loans.previewDebtPart(left, money);
  }

  async function register() {
    if (!preview || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await registerRepayment(db, { personId: balance.personId, amount, date: today() });
      const money = formatEuro(amount);
      onRegistered(r.transaction.id, lent ? it.loans.toastLent(money, name, r.closedCount) : it.loans.toastBorrowed(money, name, r.closedCount), lent ? { amount, name } : null);
      setText('');
    } catch (e) {
      console.error(e);
      setError(it.loans.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card person" aria-label={name}>
      <button type="button" className="person__head" aria-expanded={open} onClick={onToggle}>
        <span className={`person__avatar person-soft-${color}`} aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className="person__who">
          <span className="person__name">{name}</span>
          <span className="person__detail">{it.loans.count(balance.openLoans.length, lent)}</span>
        </span>
        <span className="person__total">{lent ? formatEuro(total) : it.loans.youOwe(formatEuro(total))}</span>
      </button>
      {open ? (
        <>
          <ul className="person__loans">
            {balance.openLoans.map((l) => {
              const c = covered.get(l.id) ?? 0;
              const closes = c >= l.remaining && c > 0;
              const partial = c > 0 && !closes;
              return (
                <li key={l.id} className={closes ? 'is-closing' : undefined}>
                  <span>{l.reason || (lent ? it.entry.types.loan : it.entry.debt)} <small>{formatShortDate(l.date)}</small></span>
                  <span className="person__right">
                    <b>{formatEuro(l.remaining)}</b>
                    {closes ? <small>{it.loans.closes}</small> : partial ? <small>{it.loans.remains(formatEuro(l.remaining - c))}</small>
                      : l.remaining < l.amount ? <small>{it.loans.ofAmount(formatEuro(l.amount))}</small> : null}
                  </span>
                </li>
              );
            })}
          </ul>
          <form className="person__repay" onSubmit={(e) => { e.preventDefault(); void register(); }}>
            <label htmlFor={`repay-${balance.personId}`}>{lent ? it.loans.gaveBack : it.loans.youGave}</label>
            <div>
              <span className={parsed === null || tooMuch ? 'amount-field__box is-invalid' : 'amount-field__box'}>
                <span className="amount-field__currency" aria-hidden="true">€</span>
                <input
                  id={`repay-${balance.personId}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </span>
              <button type="button" className="soft-button" onClick={() => setText(amountText(total))}>{it.loans.all}</button>
              <button type="submit" className="solid-button" disabled={!preview || busy}>{it.loans.register}</button>
            </div>
            <p className={parsed === null || tooMuch ? 'sheet-note is-over' : 'sheet-note'} aria-live="polite">{previewText}</p>
            {error ? <p className="sheet-note is-over" role="alert">{error}</p> : null}
          </form>
        </>
      ) : null}
    </section>
  );
}

function ClosedHistory({ loans, names }: { loans: Loan[]; names: Map<string, Person> }) {
  const closed = loans.filter((l) => l.closedAt !== null || l.remaining === 0);
  const byPerson = new Map<string, Loan[]>();
  for (const l of closed.sort((a, b) => (a.date < b.date ? 1 : -1))) {
    byPerson.set(l.personId, [...(byPerson.get(l.personId) ?? []), l]);
  }
  return (
    <>
      {[...byPerson.entries()].map(([personId, list]) => (
        <section key={personId} className="card day-group">
          <div className="day-group__head"><h2>{names.get(personId)?.name ?? it.movements.unknownPerson}</h2></div>
          <ul className="movement-list">
            {list.map((l) => (
              <li key={l.id} className="movement">
                <span className="movement__text">
                  <span className="movement__title">{l.reason || it.entry.types.loan}</span>
                  <span className="movement__detail">
                    {formatShortDate(l.date)}
                    {l.direction === 'borrowed' ? ` · ${it.loans.debtTag}` : ''}
                    {l.offsets ? ` · ${it.loans.offsetNote}` : ''}
                  </span>
                </span>
                <span className="movement__amount">{formatEuro(l.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
