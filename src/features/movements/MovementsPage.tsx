import type { CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAllTransactions, useBills, useEnvelopeColors, useEnvelopes, useGoals, usePeople, usePeriods, usePeriodTransactions, usePots, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { IconChevronDown, IconClose } from '../../components/icons';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { EnvelopeFilter, MonthCalendar } from './MonthPanel';
import { searchMovements, searchSummary, searchTerms } from '../../domain/insights';
import { PageHeader } from '../../components/PageHeader';
import { today } from '../../domain/clock';
import { addDays, diffDays, formatDayHeading, formatShortRange } from '../../domain/dates';
import { summarizePeriod } from '../../domain/envelopes';
import { formatEuro } from '../../domain/money';
import { spentSplit } from '../../domain/monthView';
import { dayTotalKind, expensesSummary, groupByDay, signedAmount } from '../../domain/movements';
import { currentPeriod } from '../../domain/periods';
import type { Envelope, Period, Person, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

export function MovementsPage() {
  const [params, setParams] = useSearchParams();
  const periods = usePeriods();
  const envelopes = useEnvelopes();
  const people = usePeople();
  const colors = useEnvelopeColors();

  const sorted = periods ? periods.slice().sort((a, b) => (a.id < b.id ? 1 : -1)) : [];
  const fallback = periods ? currentPeriod(periods) ?? sorted[0] ?? null : null;
  const period = sorted.find((p) => p.id === params.get('periodo')) ?? fallback;
  const txs = usePeriodTransactions(period?.id ?? null);
  const bills = useBills();
  // R19 · Cerca: la ricerca sta nell'indirizzo, così tornando da un movimento resta.
  const query = params.get('cerca') ?? '';
  const searching = searchTerms(query) !== null;
  const all = useAllTransactions(searching);

  if (!periods || !envelopes || !people || !txs || !bills || !all) return null;

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  if (!period) {
    return (
      <>
        <PageHeader title={it.movements.title} />
        <p className="placeholder">{it.movements.empty}</p>
      </>
    );
  }

  const now = today();
  const setDay = (d: string | null) => setParam('giorno', d);
  const selected = envelopes.find((e) => e.id === params.get('busta')) ?? null;
  const found = searching ? searchMovements(all, query, { envelopes, people, bills }) ?? [] : null;
  // La ricerca guarda tutti i mesi: il giorno scelto nel calendario non conta.
  const dayParam = params.get('giorno');
  const day = !found && dayParam && dayParam >= period.calendarStart && dayParam <= period.calendarEnd ? dayParam : null;
  const inEnvelope = (t: Transaction) => !selected || t.envelopeId === selected.id;
  const source = found ?? txs;
  const visible = source.filter((t) => inEnvelope(t) && (!day || t.date === day));
  const visibleEnvelopes = envelopes.filter((e) => (found ? found.some((t) => t.envelopeId === e.id) || e.id === selected?.id : !e.archived || e.id in period.allocations));
  const isCurrent = now >= period.calendarStart && now <= period.calendarEnd;
  const view = params.get('vista');
  const full = view ? view === 'mese' : !isCurrent;

  const summary = found ? searchSummary(visible) : null;
  const balance = selected && !found && !day ? summarizePeriod(envelopes, period, txs).balances.find((b) => b.envelope.id === selected.id) ?? null : null;
  const total = balance?.spent ?? summary?.total ?? expensesSummary(visible).total;
  const top = spentSplit(visibleEnvelopes.map((e) => e.id), txs).reduce<{ id: string; spent: number } | null>((m, x) => (x.spent > (m?.spent ?? 0) ? x : m), null);
  const accent = summary ? it.movements.searchFound(summary.count, summary.months)
    : day ? it.movements.inOneDay
    : balance ? (balance.remaining < 0
      ? it.movements.envOver(formatEuro(-balance.remaining), formatEuro(balance.put))
      : it.movements.envLeft(formatEuro(balance.remaining), formatEuro(balance.put)))
    : top ? it.movements.mostly(envelopes.find((e) => e.id === top.id)?.shortName ?? '')
    : it.movements.noneYet;

  return (
    <>
      <PageHeader
        title={it.movements.spentTitle(formatEuro(total))}
        accent={accent}
        muted={found ? it.movements.allMonths : formatShortRange(period.calendarStart, period.calendarEnd)}
        extra={found ? null : <PeriodSelect periods={sorted} value={period} today={now} onChange={(id) => setParams({ periodo: id, ...(selected ? { busta: selected.id } : {}) }, { replace: true })} />}
      />

      <div className="stack">
        <SearchField value={query} onChange={(v) => setParam('cerca', v === '' ? null : v)} />

        {found ? null : (
          <MonthCalendar period={period} txs={txs} envelope={selected} day={day} full={full} today={now} onDay={setDay} onFull={(f) => setParam('vista', f ? 'mese' : 'settimana')} />
        )}
        <EnvelopeFilter txs={day ? source.filter((t) => t.date === day) : source} envelopes={visibleEnvelopes} colors={colors} selected={selected?.id ?? null} onFilter={(id) => setParam('busta', id)} />

        <MovementList
          txs={visible}
          envelopes={envelopes}
          people={people}
          emptyText={found ? it.insights.searchEmpty(query.trim()) : selected || day ? it.movements.emptyFiltered : it.movements.empty}
          colors={colors}
          showYear={!!found}
        />
      </div>
    </>
  );
}

/** R19 · Cerca in tutti i mesi. */
function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const short = value.trim() !== '' && searchTerms(value) === null;
  return (
    <div className="search-field">
      <label htmlFor="movements-search" className="visually-hidden">{it.insights.search}</label>
      <input
        id="movements-search"
        className="text-input"
        type="text"
        value={value}
        placeholder={it.insights.searchPlaceholder}
        autoComplete="off"
        enterKeyHint="search"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
      {value !== '' ? (
        <button type="button" className="search-field__clear" aria-label={it.insights.searchClear} onClick={() => onChange('')}><IconClose size={18} /></button>
      ) : null}
      {short ? <p className="search-field__hint">{it.insights.searchShort}</p> : null}
    </div>
  );
}

/** La pillola in alto: il giorno del mese in corso (o il nome del mese scelto), tocca per cambiare mese. */
function PeriodSelect({ periods, value, today: now, onChange }: { periods: Period[]; value: Period; today: string; onChange: (id: string) => void }) {
  const isCurrent = now >= value.calendarStart && now <= value.calendarEnd;
  const text = isCurrent
    ? it.history.dayOf(diffDays(value.calendarStart, now) + 1, diffDays(value.calendarStart, value.calendarEnd) + 1)
    : `${value.name} ${value.id.slice(0, 4)}`;
  return (
    <label className="period-chip">
      <span className="visually-hidden">{it.movements.periodLabel}</span>
      <span aria-hidden="true">{text}</span>
      <IconChevronDown />
      <select value={value.id} onChange={(e) => onChange(e.target.value)}>
        {periods.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} {p.id.slice(0, 4)} · {formatShortRange(p.calendarStart, p.calendarEnd)}
          </option>
        ))}
      </select>
    </label>
  );
}

function dayLabel(date: string): string {
  const now = today();
  const name = formatDayHeading(date);
  const near = date === now ? it.movements.today : date === addDays(now, -1) ? it.movements.yesterday : null;
  return near ? `${near}, ${name.charAt(0).toLowerCase()}${name.slice(1)}` : name;
}

/** le entrate hanno il +, le spese sono scritte senza segno */
const plus = (cents: number) => `+${formatEuro(cents)}`;

type ListProps = { txs: Transaction[]; envelopes: Envelope[]; people: Person[]; emptyText: string; showYear?: boolean; colors: Map<string, EnvelopeColor> };

function MovementList({ txs, envelopes, people, emptyText, showYear = false, colors }: ListProps) {
  if (txs.length === 0) return <p className="placeholder">{emptyText}</p>;
  const envById = new Map(envelopes.map((e) => [e.id, e]));
  const personById = new Map(people.map((p) => [p.id, p]));
  return (
    <>
      {groupByDay(txs).map((group) => {
        const kind = dayTotalKind(group);
        return (
          <section key={group.date} className="card day-group">
            <div className="day-group__head">
              <h2>{dayLabel(group.date)}{showYear && group.date.slice(0, 4) !== today().slice(0, 4) ? ` ${group.date.slice(0, 4)}` : ''}</h2>
              {kind === 'none' ? null : <span>{kind === 'spent' ? formatEuro(-group.total) : plus(group.total)}</span>}
            </div>
            <ul className="movement-list">
              {group.transactions.map((tx) => (
                <MovementRow key={tx.id} tx={tx} envelope={tx.envelopeId ? envById.get(tx.envelopeId) : undefined} person={tx.personId ? personById.get(tx.personId) : undefined} color={tx.envelopeId ? colors.get(tx.envelopeId) : undefined} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function MovementRow({ tx, envelope, person, color }: { tx: Transaction; envelope?: Envelope; person?: Person; color?: EnvelopeColor }) {
  const accounts = useSettings()?.accounts ?? [];
  const pots = usePots();
  const goals = useGoals();
  const isLoan = tx.type === 'loan' || tx.type === 'loanRepayment' || tx.type === 'debt' || tx.type === 'debtRepayment';
  const personName = person?.name ?? it.movements.unknownPerson;
  // Quale carta: si scrive solo se non è la solita.
  const card = tx.card && tx.card !== 'quotidiano' ? it.cards[tx.card] : null;

  let tone = 'movement__icon';
  let title: string;
  let detail: (string | null | undefined)[];
  if (tx.type === 'income') {
    tone += ' movement__icon--in';
    title = tx.note || it.movements.income;
    detail = [it.movements.income, card];
  } else if (isLoan) {
    const label = {
      loan: it.movements.loan(personName),
      loanRepayment: it.movements.repayment(personName),
      debt: it.movements.debt(personName),
      debtRepayment: it.movements.debtRepayment(personName),
    }[tx.type as 'loan' | 'loanRepayment' | 'debt' | 'debtRepayment'];
    title = tx.note || label;
    detail = [label];
  } else if (tx.type === 'refund' && tx.potId) {
    // Rimborso messo in una Pocket (R4): un regalo, soldi da mettere da parte.
    const goal = tx.goalId ? goals?.find((g) => g.id === tx.goalId) : undefined;
    const pot = goal ?? pots?.find((p) => p.id === tx.potId);
    const potName = pot?.name ?? (tx.goalId ? it.goals.title : it.entry.potLabel);
    tone += ' movement__icon--in';
    title = tx.note || potName;
    detail = [potName, it.movements.potRefund];
  } else if (tx.type === 'expense' && !tx.envelopeId && tx.billId) {
    title = tx.note || it.casa.title;
    detail = [it.movements.fromBillsPot];
  } else {
    if (envelope) tone += ' movement__icon--busta';
    title = tx.note || envelope?.name || '';
    // Pagato da un altro conto (rata da Isybank): il conto, e la carta se ne ha più di una.
    const account = tx.accountId ? accounts.find((a) => a.id === tx.accountId) : undefined;
    detail = [
      envelope?.shortName,
      ...(account ? [account.name, account.cards?.find((c) => c.id === tx.accountCardId)?.name] : [card]),
      tx.type === 'refund' ? it.movements.refund : null,
      tx.impulse && tx.type === 'expense' ? it.movements.impulse : null,
      tx.source === 'recurring' ? it.movements.auto : null,
    ];
  }

  const positive = !isLoan && signedAmount(tx) > 0;
  const content = (
    <>
      <span className={tone} aria-hidden="true">{(Array.from(title.trim())[0] ?? '·').toUpperCase()}</span>
      <span className="movement__text">
        <span className="movement__title">{title}</span>
        <span className="movement__detail">{detail.filter(Boolean).join(', ')}</span>
      </span>
      <span className={positive ? 'movement__amount is-positive' : 'movement__amount'}>{positive ? plus(tx.amount) : formatEuro(tx.amount)}</span>
    </>
  );

  // Le restituzioni si gestiscono (e si annullano) dalla schermata Prestiti.
  const isRepayment = tx.type === 'loanRepayment' || tx.type === 'debtRepayment';
  const to = isRepayment ? `${routes.loans}?persona=${encodeURIComponent(tx.personId ?? '')}` : `${routes.entry}?id=${encodeURIComponent(tx.id)}`;
  return (
    <li>
      <Link to={to} className="movement" style={colorVars(color) as CSSProperties}>
        {content}
      </Link>
    </li>
  );
}
