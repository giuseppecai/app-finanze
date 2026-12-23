import { expectedShare, fundStatus, isPeriodic, isSaving, monthlyQuota } from '../../domain/bills';
import { parseISODate } from '../../domain/dates';
import { kindOf, type FixedEntry, type FixedGroup } from '../../domain/fixedKinds';
import { formatEuro } from '../../domain/money';
import { frequencyOf, recurringQuota, type RecurringRow } from '../../domain/recurring';
import type { Bill, MonthlyItem, Recurring } from '../../domain/types';
import { inMonth, it } from '../../i18n/it';
import { monthName } from '../history/monthNames';

type Props = {
  group: FixedGroup;
  /** importi di un anno invece che di un mese */
  yearly: boolean;
  rows: RecurringRow[];
  bills: Bill[];
  payments: MonthlyItem[];
  current: string;
  /** periodo del prossimo giroconto */
  opening: string;
  startDay: number;
  now: string;
  personName: (id: string | null | undefined) => string;
  accountName: (id: string) => string | null;
  onOpenSub: (r: Recurring) => void;
  onOpenBill: (b: Bill) => void;
  onOpenPayment: (p: MonthlyItem) => void;
  onToggle: (r: Recurring) => void;
};

type Line = { id: string; name: string; value: number; detail: string; more?: string | null; warn?: boolean; paused?: boolean; open: () => void; toggle?: Recurring };

/** R32 · Un tipo di spesa fissa: totale, voci dalla più cara con la barra in proporzione, Pausa sugli abbonamenti. */
export function FixedGroupCard(p: Props) {
  const { group, yearly } = p;
  const lines: Line[] = [];
  for (const e of group.entries) {
    const line = lineOf(e, p);
    if (line) lines.push(line);
  }
  // In fondo le voci in pausa: non contano, ma da qui si riattivano.
  for (const { recurring: r } of p.rows) {
    if (!r.active && kindOf(r) === group.kind) lines.push({ id: r.id, name: r.name, value: perView(r.amount / frequencyOf(r), yearly), detail: it.fixedPage.pausedDetail, paused: true, open: () => p.onOpenSub(r), toggle: r });
  }
  if (group.kind === 'essential') {
    for (const b of p.bills) if (!b.active) lines.push({ id: b.id, name: b.name, value: perView(expectedShare(b) / b.frequency, yearly), detail: it.fixedPage.pausedDetail, paused: true, open: () => p.onOpenBill(b) });
    for (const i of p.payments) if (i.archived) lines.push({ id: i.id, name: i.name, value: perView(i.amount, yearly), detail: it.fixedPage.pausedDetail, paused: true, open: () => p.onOpenPayment(i) });
  }
  if (lines.length === 0) return null;
  const max = Math.max(1, ...lines.filter((l) => !l.paused).map((l) => l.value));
  const id = `kind-${group.kind}`;
  return (
    <section className={`card tight fixed-group fixed-group--${group.kind}`} aria-labelledby={id}>
      <div className="card-head">
        <h2 id={id}><i aria-hidden="true" />{it.kinds.plural[group.kind]}</h2>
        <span className="card-head__amount">{formatEuro(yearly ? Math.round(group.yearly) : group.monthly)}</span>
      </div>
      <ul>
        {lines.map((l) => (
          <li key={l.id} className={l.paused ? 'is-paused' : undefined}>
            <div>
              <button type="button" className="fixed-group__open" onClick={l.open}>
                <span className="fixed-group__text">
                  <b>{l.name}</b>
                  <span>{l.detail}</span>
                  {l.more ? <span className={l.warn ? 'is-over' : undefined}>{l.more}</span> : null}
                </span>
                <span className="fixed-group__amount">{formatEuro(Math.round(l.value))}</span>
              </button>
              {l.toggle && (group.kind === 'subscription' || l.paused)
                ? <button type="button" className="soft-button" aria-label={it.fixedPage.toggleLabel(l.name, !!l.paused)} onClick={() => p.onToggle(l.toggle!)}>{l.paused ? it.fixedPage.resume : it.fixedPage.pause}</button> : null}
            </div>
            <span className="fixed-group__track" aria-hidden="true"><i style={{ width: l.paused ? 0 : `${Math.min(100, (l.value / max) * 100)}%` }} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const perView = (monthly: number, yearly: boolean) => (yearly ? monthly * 12 : monthly);

function lineOf(e: FixedEntry, p: Props): Line | null {
  const value = p.yearly ? e.yearly : e.monthly;
  const base = { id: e.id, name: e.name, value };
  if (e.source === 'payment') {
    const item = p.payments.find((x) => x.id === e.id);
    return item ? { ...base, detail: it.fixedPage.paidFrom(item.payFrom ? p.accountName(item.payFrom) : null), open: () => p.onOpenPayment(item) } : null;
  }
  if (e.source === 'bill') {
    const b = p.bills.find((x) => x.id === e.id);
    return b ? { ...base, ...billDetail(b, p), open: () => p.onOpenBill(b) } : null;
  }
  const row = p.rows.find((x) => x.recurring.id === e.id);
  if (!row) return null;
  const r = row.recurring;
  const freq = frequencyOf(r);
  const { d, m } = parseISODate(row.shownDate);
  const day = row.status.kind === 'charged' ? it.fixedPage.charged(d) : row.status.kind === 'later' ? inMonth(it.months.long[m - 1]!) : it.fixedPage.onDay(d);
  const account = r.payFrom ? p.accountName(r.payFrom) : null;
  const from = r.saveFrom && r.saveFrom > p.opening ? r.saveFrom : p.opening;
  const more = e.remaining !== null
    ? it.fixedPage.left(e.remaining, formatEuro(e.left ?? 0))
    : freq > 1 ? saving(r.saving === true, recurringQuota(r, from, p.startDay), r.fund ?? 0) : null;
  return {
    ...base,
    detail: [freq > 1 ? it.fixedPage.every(formatEuro(r.amount), it.recurring.frequency[freq] ?? '') : null, day, account ? it.fixedPage.fromAccount(account) : null].filter(Boolean).join(', '),
    more, open: () => p.onOpenSub(r), toggle: r,
  };
}

function billDetail(b: Bill, p: Props): Pick<Line, 'detail' | 'more' | 'warn'> {
  const split = b.split === 'half' ? (b.payer === 'me' ? it.fixedPage.halfYou : it.fixedPage.halfThey(p.personName(b.personId))) : it.casa.splitMine;
  if (!isPeriodic(b)) return { detail: split };
  const when = b.nextDue ? inMonth(monthName(b.nextDue)) : null;
  const fund = fundStatus(b);
  const from = b.saveFrom && b.saveFrom > p.opening ? b.saveFrom : p.opening;
  const warn = isSaving(b) && fund.missing > 0;
  return {
    detail: [it.fixedPage.every(formatEuro(expectedShare(b)), it.casa.frequency[b.frequency] ?? ''), when, split].filter(Boolean).join(', '),
    more: warn ? it.casa.fundMissingShort(formatEuro(fund.missing)) : saving(isSaving(b), monthlyQuota(b, from), b.fund),
    warn,
  };
}

/** Non mensili: accantonata poco alla volta (con quanto c'è già) o tutta nel mese. */
function saving(on: boolean, quota: number, fund: number): string {
  if (!on) return it.fixedPage.lump;
  return it.fixedPage.savingUp(formatEuro(quota), fund > 0 ? formatEuro(fund) : null);
}
