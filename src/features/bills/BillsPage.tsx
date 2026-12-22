import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useLoans, usePeople, usePeriods, usePeriodTransactions, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { BottomSheet } from '../../components/BottomSheet';
import { IconChevronRight, IconPlus, IconReceipt } from '../../components/icons';
import { InfoBox } from '../../components/InfoBox';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SymbolIcon, Tile } from '../../components/Symbol';
import { db } from '../../db/database';
import { markFixedReviewed } from '../../db/repositories';
import { annualCost, fixedThisMonth, reviewDue } from '../../domain/insights';
import { TopBar } from '../../components/TopBar';
import { PageHeader } from '../../components/PageHeader';
import { ScheduleRow } from '../../components/ScheduleRow';
import { billMonthOf, billsToRegister, expectedShare, fundStatus, isPeriodic, isSaving, monthlyQuota, unpaidMonths } from '../../domain/bills';
import { today } from '../../domain/clock';
import { formatShortDate, monthsBetween, parseISODate } from '../../domain/dates';
import { calendarPeriodFor, nextOpeningId } from '../../domain/periods';
import { balanceWith } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import {
  frequencyOf, mainRecurringEnvelope, nextUpcomingCharge, recurringQuota, recurringRows,
  type RecurringRow, type RecurringStatus,
} from '../../domain/recurring';
import { FIXED_KINDS, fixedByKind, kindOf, remainingInstallments, type FixedGroup } from '../../domain/fixedKinds';
import type { Bill, FixedKind, MonthlyItem, Person, Recurring, Transaction } from '../../domain/types';
import { symbolFor } from '../../domain/symbols';
import { it } from '../../i18n/it';
import { RecurringSheet } from '../recurring/RecurringSheet';
import { MonthlyItemSheet } from '../settings/MonthlyItemSheet';
import { BillSheet } from './BillSheet';

/**
 * Spese fisse (R16): abbonamenti e bollette in un solo elenco, tutti pagati dalla Pocket Spese fisse
 * con un solo giroconto a inizio mese. Tag: Abbonamento (si scala da solo) o Bolletta (la registri tu).
 */
export function BillsPage() {
  const bills = useBills();
  const recurring = useRecurring();
  const envelopes = useEnvelopes();
  const people = usePeople();
  const loans = useLoans();
  const pots = usePots();
  const period = useCurrentPeriod();
  const txs = usePeriodTransactions(period?.id ?? null);
  const periods = usePeriods();
  const settings = useSettings();
  const [bill, setBill] = useState<Bill | 'new' | null>(null);
  /** R33: mese arretrato toccato nell'elenco */
  const [billMonth, setBillMonth] = useState<string | null>(null);
  const [sub, setSub] = useState<Recurring | 'new' | null>(null);
  const [choosing, setChoosing] = useState(false);
  /** pagamento (affitto…) da creare o modificare */
  const [pay, setPay] = useState<MonthlyItem | 'new' | null>(null);
  /** R30: Correggi il saldo della Pocket Spese fisse */
  const [potTarget, setPotTarget] = useState<PotTarget | null>(null);
  /** R32: Mese o Anno */
  const [view, setView] = useState<'month' | 'year'>('month');
  if (!bills || !recurring || !envelopes || !people || !loans || !pots || period === undefined || !txs || !periods || !settings) return null;

  const now = today();
  const startDay = settings.periodStartDay;
  const pot = pots.find((p) => p.id === 'bills')?.balance ?? 0;
  const opening = nextOpeningId(periods, now, startDay);
  const toRegister = period ? billsToRegister(bills, txs, period.id).length : 0;
  // Pagamenti come l'affitto: spese fisse anche loro, ma escono dallo stipendio (non dalla Pocket).
  const payments = settings.monthlyItems.filter((i) => i.kind === 'payment');
  const range = period ?? calendarPeriodFor(now, startDay);
  // La Pocket divisa in due: quello che esce ancora questo mese e quello che resta per le scadenze dopo.
  const month = fixedThisMonth({
    recurrings: recurring, bills, items: settings.monthlyItems, period: range, periodTxs: period ? txs : [], today: now, pocket: pot,
  });
  const current = range.id;
  const rows = recurringRows(recurring, range, period ? txs : [], now);
  const next = period ? nextUpcomingCharge(rows) : null;
  const names = new Map(people.map((p) => [p.id, p]));
  const roommates = [...new Set(bills.map((b) => b.personId).filter((id): id is string => !!id))];
  const defaultEnvelope = mainRecurringEnvelope(recurring) ?? envelopes.find((e) => !e.archived)?.id ?? '';

  // Questo mese: abbonamenti con addebito nel periodo, bollette mensili e periodiche attese ora (o in ritardo).
  const billNow = (b: Bill) => !isPeriodic(b) || (!!b.nextDue && b.nextDue <= current);
  const byActive = <T extends { active: boolean }>(a: T, b: T) => (a.active ? 0 : 1) - (b.active ? 0 : 1);
  const items: Item[] = [
    ...rows.map((row): Item => ({ kind: 'sub', row })),
    // R33: una riga per ogni mese arretrato, oltre a quella del mese in corso.
    ...bills.flatMap((b): Item[] => [...unpaidMonths(b).map((late): Item => ({ kind: 'bill', bill: b, late })), { kind: 'bill', bill: b }]),
    ...payments.map((p): Item => ({ kind: 'pay', item: p })),
  ];
  const isNow = (i: Item) => (i.kind === 'sub' ? i.row.date !== null : i.kind === 'pay' ? true : billNow(i.bill));
  const sortKey = (i: Item) =>
    i.kind === 'sub' ? i.row.shownDate : i.kind === 'pay' ? '0' : i.late ? `${i.late}-00` : i.bill.nextDue && isPeriodic(i.bill) ? `${i.bill.nextDue}-99` : `${current}-99`;
  const sort = (a: Item, b: Item) =>
    byActive(active(a), active(b)) || sortKey(a).localeCompare(sortKey(b)) || nameOf(a).localeCompare(nameOf(b), 'it');
  // R32: tre gruppi per tipo; in ogni gruppo prima quello che tocca questo mese (per data), poi il resto.
  const kindOfItem = (i: Item): FixedKind => (i.kind === 'sub' ? kindOf(i.row.recurring) : 'essential');
  const inGroup = (k: FixedKind) => [...items.filter((i) => kindOfItem(i) === k && isNow(i)).sort(sort), ...items.filter((i) => kindOfItem(i) === k && !isNow(i)).sort(sort)];
  const groups = fixedByKind(recurring, bills, settings.monthlyItems, now);
  const yearTotal = FIXED_KINDS.reduce((s, k) => s + groups[k].yearly, 0);

  const ctx: RowContext = {
    names, txs, current, opening, startDay, period: !!period, now,
    accountName: (id) => settings.accounts?.find((a) => a.id === id)?.name ?? null,
  };
  const open = (i: Item) => (i.kind === 'sub' ? setSub(i.row.recurring) : i.kind === 'pay' ? setPay(i.item) : (setBillMonth(i.late ?? current), setBill(i.bill)));

  return (
    <div className="flow">
      <TopBar right={<button type="button" className="pill-button" onClick={() => setChoosing(true)}><IconPlus size={20} />{it.common.add}</button>} />
      <PageHeader
        full
        title={it.casa.title}
        chip={toRegister > 0
          ? { icon: <IconReceipt />, text: it.casa.toRegisterChip(toRegister) }
          : next ? { icon: <IconReceipt />, text: it.fixed.nextCharge(next.recurring.name, statusLabel(next.status, now)) } : null}
        muted={it.casa.fromPocket}
      />

      <SegmentedControl
        label={it.kinds.viewLabel}
        options={[{ value: 'month', label: it.kinds.month }, { value: 'year', label: it.kinds.year }]}
        value={view}
        onChange={setView}
      />

      {view === 'month' ? (
        <PocketCard
          pot={pot}
          due={month.dueThisMonth}
          later={month.forLater}
          laterNames={month.laterNames}
          fromSalary={month.fromSalary}
          onCorrect={() => setPotTarget({ id: 'bills', name: it.casa.title, balance: pot, mode: 'correct' })}
        />
      ) : (
        <YearSummary groups={groups} total={yearTotal} />
      )}

      {reviewDue(recurring, settings.fixedReviewedAt, now) ? (
        <div className="insight">
          <Tile symbol="lightbulb" />
          <div className="insight__body">
            <p className="insight__title">{it.insights.reviewTitle}</p>
            <p className="insight__text">{it.insights.reviewText(formatEuro(annualCost(recurring, bills).subscriptions))}</p>
            <button type="button" className="insight__action" onClick={() => void markFixedReviewed(db, now)}>{it.insights.reviewDone}</button>
          </div>
        </div>
      ) : null}

      {roommates.map((id) => {
        const name = names.get(id)?.name ?? it.movements.unknownPerson;
        const balance = balanceWith(loans, id);
        return (
          <Link key={id} to={`${routes.loans}?persona=${encodeURIComponent(id)}`} className="card link-row">
            <span className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            <span className="link-row__text">
              <span className="link-row__title">{it.casa.withName(name)}</span>
              <span className="link-row__detail">
                {balance > 0 ? it.casa.owesYou(name, formatEuro(balance)) : balance < 0 ? it.casa.youOwe(name, formatEuro(-balance)) : it.casa.nothingPending}
              </span>
            </span>
            {balance === 0 ? <span className="chip chip--done">{it.casa.even}</span> : null}
            <IconChevronRight className="chev" />
          </Link>
        );
      })}

      {items.length === 0 ? <p className="card empty-card">{it.casa.empty}</p> : null}

      {view === 'month' ? (
        <>
          <KindSplit groups={groups} />
          {FIXED_KINDS.map((k) => {
            const list = inGroup(k);
            if (list.length === 0) return null;
            return <ItemList key={k} kind={k} title={it.kinds.plural[k]} tag={it.kinds.perMonth(formatEuro(groups[k].monthly))} items={list} ctx={ctx} onOpen={open} />;
          })}
        </>
      ) : (
        (['subscription', 'installment', 'essential'] as const).map((k) => (
          <YearList key={k} group={groups[k]} recurring={recurring} onOpen={(r) => setSub(r)} />
        ))
      )}

      <div className="flow__spacer" />
      <InfoBox>{it.casa.note}</InfoBox>

      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title={it.fixed.chooseTitle}>
        <div className="choose-kind">
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setSub('new'); }}>
            <span className="choose-kind__title">{it.fixed.chooseSubscription}</span>
            <span className="choose-kind__hint">{it.fixed.chooseSubscriptionHint}</span>
          </button>
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setBillMonth(null); setBill('new'); }}>
            <span className="choose-kind__title">{it.fixed.chooseBill}</span>
            <span className="choose-kind__hint">{it.fixed.chooseBillHint}</span>
          </button>
          <button type="button" className="choose-kind__option" onClick={() => { setChoosing(false); setPay('new'); }}>
            <span className="choose-kind__title">{it.fixed.choosePayment}</span>
            <span className="choose-kind__hint">{it.fixed.choosePaymentHint}</span>
          </button>
        </div>
      </BottomSheet>

      <MonthlyItemSheet target={pay} kind="payment" onClose={() => setPay(null)} />
      <PotSheet target={potTarget} onClose={() => setPotTarget(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null} />
      <RecurringSheet target={sub} defaultEnvelopeId={defaultEnvelope} opening={opening} periodStartDay={startDay} onClose={() => setSub(null)} />
      <BillSheet
        target={bill}
        month={billMonth}
        periods={periods}
        people={people}
        loans={loans}
        hasPeriod={!!period}
        defaultPersonId={roommates[0] ?? null}
        opening={opening}
        onClose={() => setBill(null)}
      />
    </div>
  );
}

const KIND_COLOR: Record<FixedKind, string> = { essential: 'var(--type-inevitabili)', installment: 'var(--type-rate)', subscription: 'var(--type-abbonamenti)' };

/** R32 · La Pocket Spese fisse in una card chiara: saldo, una barra "esce questo mese / per dopo", a cosa servono i soldi per dopo. */
function PocketCard({ pot, due, later, laterNames, fromSalary, onCorrect }: { pot: number; due: number; later: number; laterNames: string[]; fromSalary: number; onCorrect: () => void }) {
  const short = later < 0;
  const base = Math.max(1, Math.max(0, due) + Math.abs(later));
  return (
    <section className="card pocket-card" aria-label={it.fixed.pocketTitle}>
      <div className="pocket-card__top">
        <span className="pocket-card__label">{it.fixed.pocketTitle}</span>
        <button type="button" className="text-link" onClick={onCorrect}>{it.pot.correct}</button>
      </div>
      <p className={pot < 0 ? 'pocket-card__amount is-over' : 'pocket-card__amount'}>{formatEuro(pot)}</p>
      <span className="pocket-card__bar" aria-hidden="true">
        <i style={{ width: `${(Math.max(0, due) / base) * 100}%` }} />
        <i className={short ? 'is-short' : 'is-later'} style={{ width: `${(Math.abs(later) / base) * 100}%` }} />
      </span>
      <div className="pocket-card__legend">
        <div><span className="pocket-card__k"><i className="dot dot--due" />{it.fixed.heroLabel}</span><b>{formatEuro(due)}</b></div>
        <div><span className="pocket-card__k"><i className={short ? 'dot dot--short' : 'dot dot--later'} />{short ? it.fixed.missingLabel : it.fixed.forLaterLabel}</span><b className={short ? 'is-over' : undefined}>{formatEuro(Math.abs(later))}</b></div>
      </div>
      {laterNames.length > 0 && !short ? <p className="pocket-card__note">{it.fixed.laterFor(laterNames.join(', '))}</p> : null}
      {fromSalary > 0 ? <p className="pocket-card__note">{it.fixed.heroSalary(formatEuro(fromSalary))}</p> : null}
    </section>
  );
}

/** R32 · Una barra divisa per tipo, con i tre "al mese". */
function KindSplit({ groups }: { groups: Record<FixedKind, FixedGroup> }) {
  const total = FIXED_KINDS.reduce((s, k) => s + groups[k].monthly, 0);
  if (total <= 0) return null;
  return (
    <div className="kind-split" aria-label={FIXED_KINDS.map((k) => `${it.kinds.plural[k]} ${formatEuro(groups[k].monthly)}`).join(', ')}>
      <span className="kind-split__bar" aria-hidden="true">
        {FIXED_KINDS.map((k) => <i key={k} style={{ flexGrow: groups[k].monthly, background: KIND_COLOR[k] }} />)}
      </span>
    </div>
  );
}

/** R32 · Vista Anno: totale, barra per tipo e la frase sugli abbonamenti. */
function YearSummary({ groups, total }: { groups: Record<FixedKind, FixedGroup>; total: number }) {
  const top = groups.subscription.entries[0];
  return (
    <>
      <section className="card pocket-card" aria-label={it.kinds.inAYear}>
        <span className="pocket-card__label">{it.kinds.inAYear}</span>
        <p className="pocket-card__amount">{formatEuro(Math.round(total))}<span className="pocket-card__sub">{it.insights.yearPerMonth(formatEuro(Math.round(total / 12)))}</span></p>
        <span className="kind-split__bar" aria-hidden="true">
          {FIXED_KINDS.map((k) => <i key={k} style={{ flexGrow: groups[k].yearly, background: KIND_COLOR[k] }} />)}
        </span>
        <div className="pocket-card__legend pocket-card__legend--3">
          {FIXED_KINDS.map((k) => (
            <div key={k}><span className="pocket-card__k"><i className="dot" style={{ background: KIND_COLOR[k] }} />{it.kinds.plural[k]}</span><b>{formatEuro(Math.round(groups[k].yearly))}</b></div>
          ))}
        </div>
      </section>
      {top ? (
        <p className="kind-tip">{it.kinds.subscriptionsTip(formatEuro(Math.round(groups.subscription.yearly)), top.name, formatEuro(Math.round(top.yearly)))}</p>
      ) : null}
    </>
  );
}

/** R32 · Vista Anno: le voci di un tipo dal più caro (le rate con quanto manca). */
function YearList({ group, recurring, onOpen }: { group: FixedGroup; recurring: Recurring[]; onOpen: (r: Recurring) => void }) {
  if (group.entries.length === 0) return null;
  const max = group.entries[0]?.yearly ?? 0;
  return (
    <section className="recurring-list-section" aria-labelledby={`year-${group.kind}`}>
      <div className="kind-head">
        <h2 id={`year-${group.kind}`} className="kind-head__title"><i className="dot" style={{ background: KIND_COLOR[group.kind] }} />{it.kinds.plural[group.kind]}</h2>
        <span className="kind-head__tag">{group.kind === 'installment' ? it.kinds.leftTag : it.kinds.yearTag}</span>
      </div>
      <div className="card year-card">
      <ul className="year-list">
        {group.entries.map((e) => {
          const r = e.source === 'recurring' ? recurring.find((x) => x.id === e.id) : undefined;
          const value = e.left ?? e.yearly;
          const body = (
            <span className="year-list__body">
              <span className="year-list__top">
                <span className="year-list__name">{e.name}{e.remaining !== null ? <small> · {it.kinds.ratesCount(e.remaining)}</small> : group.kind === 'installment' ? <small> · {it.kinds.noEnd}</small> : null}</span>
                <span className="year-list__amount">{formatEuro(Math.round(value))}</span>
              </span>
              <span className="year-list__bar" aria-hidden="true"><i style={{ width: `${max > 0 ? Math.min(100, (e.yearly / max) * 100) : 0}%`, background: KIND_COLOR[group.kind] }} /></span>
            </span>
          );
          return (
            <li key={e.id}>
              {r ? (
                <button type="button" className="year-list__row" onClick={() => onOpen(r)}>{body}<IconChevronRight className="chev" /></button>
              ) : <div className="year-list__row">{body}</div>}
            </li>
          );
        })}
      </ul>
      </div>
    </section>
  );
}

type Item = { kind: 'sub'; row: RecurringRow } | { kind: 'bill'; bill: Bill; late?: string } | { kind: 'pay'; item: MonthlyItem };

const active = (i: Item) => (i.kind === 'sub' ? i.row.recurring : i.kind === 'pay' ? { active: !i.item.archived } : i.bill);
const nameOf = (i: Item) => (i.kind === 'sub' ? i.row.recurring.name : i.kind === 'pay' ? i.item.name : i.bill.name);

type RowContext = {
  names: Map<string, Person>;
  txs: Transaction[];
  /** periodo in corso ('YYYY-MM') */
  current: string;
  /** periodo del prossimo giroconto */
  opening: string;
  startDay: number;
  /** c'è un mese aperto (altrimenti niente stati "scalato" / "da registrare") */
  period: boolean;
  now: string;
  /** nome di un altro conto (Isybank…) */
  accountName: (id: string) => string | null;
};

function statusLabel(status: RecurringStatus, now: string): string {
  switch (status.kind) {
    case 'charged':
      return it.recurring.status.charged;
    case 'paused':
      return it.recurring.status.paused;
    case 'none':
      return it.recurring.status.none;
    case 'later':
      return it.recurring.status.later(monthsBetween(now.slice(0, 7), status.date.slice(0, 7)));
    case 'upcoming':
      return status.inDays <= 0 ? it.recurring.status.today : status.inDays === 1 ? it.recurring.status.tomorrow : it.recurring.status.inDays(status.inDays);
  }
}

/** "febbraio" (o "febbraio 2028" se non è entro un anno) */
function dueMonth(id: string, opening: string): string {
  const [y, m] = id.split('-');
  const name = it.months.long[Number(m) - 1] ?? id;
  return monthsBetween(opening, id) >= 12 ? `${name} ${y}` : name;
}

function ItemList({ kind, title, tag, items, ctx, onOpen }: { kind: FixedKind; title: string; tag: string; items: Item[]; ctx: RowContext; onOpen: (i: Item) => void }) {
  return (
    <section className={`recurring-list-section kind-${kind}`} aria-labelledby={`kind-${kind}`}>
      <div className="kind-head">
        <h2 id={`kind-${kind}`} className="kind-head__title"><i className="dot" style={{ background: KIND_COLOR[kind] }} />{title}</h2>
        <span className="kind-head__tag">{tag}</span>
      </div>
      <ul className="card movement-list">
        {items.map((i) => (
          <li key={`${i.kind}-${i.kind === 'sub' ? i.row.recurring.id : i.kind === 'pay' ? i.item.id : `${i.bill.id}-${i.late ?? ''}`}`}>
            {i.kind === 'sub' ? <SubRow row={i.row} ctx={ctx} onOpen={() => onOpen(i)} />
              : i.kind === 'pay' ? <PaymentRow item={i.item} ctx={ctx} onOpen={() => onOpen(i)} />
              : <BillRow bill={i.bill} lateMonth={i.late ?? null} ctx={ctx} onOpen={() => onOpen(i)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Seconda riga dei non mensili, corta: "ogni anno · € 3,16 al mese" (accantonato) o "ogni anno · tutto nel mese". */
function savingLine(frequency: number, saving: boolean, quota: number): string {
  return `${it.recurring.frequency[frequency] ?? ''} · ${saving ? it.fixed.perMonth(formatEuro(quota)) : it.saving.lumpRow}`;
}

function SubRow({ row, ctx, onOpen }: { row: RecurringRow; ctx: RowContext; onOpen: () => void }) {
  const { recurring: r, shownDate, status } = row;
  const { d, m } = parseISODate(shownDate);
  const freq = frequencyOf(r);
  const from = r.saveFrom && r.saveFrom > ctx.opening ? r.saveFrom : ctx.opening;
  const showChip = ctx.period || status.kind === 'paused' || status.kind === 'later';
  return (
    <ScheduleRow
      boxTop={String(d)}
      boxBottom={it.months.short[m - 1]}
      title={r.name}
      detail={r.payFrom && ctx.accountName(r.payFrom) ? `${it.recurring.frequency[freq] ?? ''} · ${it.opening.fromAccount(ctx.accountName(r.payFrom)!)}` : it.recurring.frequency[freq] ?? ''}
      detail2={kindOf(r) === 'installment' && r.lastDue && r.active
        ? it.kinds.remaining(remainingInstallments(r, ctx.now) ?? 0, formatEuro((remainingInstallments(r, ctx.now) ?? 0) * r.amount))
        : freq > 1 && r.active ? savingLine(freq, r.saving === true, recurringQuota(r, from, ctx.startDay)) : null}
      amount={formatEuro(r.amount)}
      paused={!r.active}
      chip={showChip ? <span className={`chip chip--${status.kind}`}>{statusLabel(status, ctx.now)}</span> : null}
      ariaLabel={it.recurring.editLabel(r.name)}
      onClick={onOpen}
    />
  );
}

/** Pagamento come l'affitto: ogni mese, dallo stipendio (o da un altro conto). */
function PaymentRow({ item, ctx, onOpen }: { item: MonthlyItem; ctx: RowContext; onOpen: () => void }) {
  return (
    <ScheduleRow
      boxTop={<SymbolIcon id={symbolFor(item)} size={20} />}
      title={item.name}
      detail={it.fixed.paymentDetail(item.payFrom ? ctx.accountName(item.payFrom) : null)}
      amount={formatEuro(item.amount)}
      paused={item.archived}
      chip={item.archived ? <span className="chip chip--paused">{it.fixed.paused}</span> : null}
      ariaLabel={it.opening.editItem(item.name)}
      onClick={onOpen}
    />
  );
}

function BillRow({ bill: b, lateMonth, ctx, onOpen }: { bill: Bill; lateMonth: string | null; ctx: RowContext; onOpen: () => void }) {
  const name = b.personId ? ctx.names.get(b.personId)?.name ?? it.movements.unknownPerson : '';
  const periodic = isPeriodic(b);
  const split = b.split === 'half' ? (b.payer === 'me' ? it.fixed.halfYouPay : it.fixed.halfTheyPay(name)) : it.casa.splitMine;
  const paid = ctx.txs.filter((t) => t.billId === b.id && t.type === 'expense' && (isPeriodic(b) || billMonthOf(t) === ctx.current)).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
  const late = periodic && b.nextDue ? b.nextDue < ctx.current : false;
  const from = b.saveFrom && b.saveFrom > ctx.opening ? b.saveFrom : ctx.opening;
  // Riquadro: il mese in cui arriva (mensili: questo mese; senza data: trattino)
  const month = periodic ? b.nextDue ?? null : lateMonth ?? ctx.current;
  const [y, m] = month ? month.split('-') : [null, null];
  const chip = !b.active ? (
    <span className="chip chip--paused">{it.casa.paused}</span>
  ) : !periodic ? (
    !ctx.period ? null : paid && !lateMonth
      ? <span className="chip chip--done">{it.casa.registeredOn(formatShortDate(paid.date))}</span>
      : <span className="chip chip--upcoming">{it.casa.toRegister}</span>
  ) : b.nextDue ? (
    late
      ? <span className="chip chip--upcoming">{it.casa.dueLateChip}</span>
      : b.nextDue === ctx.current
        ? <span className="chip chip--upcoming">{it.casa.toRegister}</span>
        : <span className="chip chip--later">{it.casa.dueChip(dueMonth(b.nextDue, ctx.opening))}</span>
  ) : null;
  const fund = fundStatus(b);
  return (
    <ScheduleRow
      boxTop={m ? it.months.short[Number(m) - 1] ?? '' : <IconReceipt size={20} aria-label={it.fixed.noDate} />}
      boxBottom={y && y !== ctx.current.slice(0, 4) ? y : null}
      title={b.name}
      detail={`${it.fixed.tagBill} · ${split}`}
      detail2={periodic ? (
        <span className={isSaving(b) && fund.missing > 0 ? 'is-over' : undefined}>
          {isSaving(b) && fund.missing > 0
            ? `${it.recurring.frequency[b.frequency] ?? ''} · ${it.casa.fundMissingShort(formatEuro(fund.missing))}`
            : savingLine(b.frequency, isSaving(b), monthlyQuota(b, from))}
        </span>
      ) : null}
      amount={formatEuro(expectedShare(b))}
      paused={!b.active}
      chip={chip}
      onClick={onOpen}
    />
  );
}
