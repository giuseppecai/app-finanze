import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useGoals, useLoans, usePeriods, usePeriodTransactions, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { IconChevronDown, IconChevronRight } from '../../components/icons';
import { db } from '../../db/database';
import { updateSettings } from '../../db/repositories';
import { today } from '../../domain/clock';
import { localISODate } from '../../domain/dates';
import { openGoals, reservedTotal } from '../../domain/goals';
import { annualCost } from '../../domain/insights';
import { personBalances, totalDebt, totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { daysAgo } from '../../domain/movements';
import { nextOpeningId, periodName } from '../../domain/periods';
import { potLines, potsTotal } from '../../domain/pots';
import { fundsDestinations } from '../../domain/settings';
import type { Period, Settings } from '../../domain/types';
import { it } from '../../i18n/it';
import { OtherAccountsGroup } from './AccountsGroup';
import { useExportBackup } from './DataSection';
import { EnvelopesSection } from './EnvelopesSection';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** Imposta: le buste, il passaggio al mese dopo, i conti su Revolut, gli altri conti, il backup. */
export function SettingsPage() {
  const envelopes = useEnvelopes();
  const settings = useSettings();
  const periods = usePeriods();
  const current = useCurrentPeriod();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(current?.id ?? null);
  const pots = usePots();
  // Il messaggio sta qui: dopo il salvataggio l'editor si ricrea con le stime nuove.
  const [message, setMessage] = useState<string | null>(null);
  if (!envelopes || !settings || !periods || current === undefined || !recurring || !txs || !pots) return null;
  const lines = potLines(pots, settings.monthlyItems);
  return (
    <EnvelopesSection
      key={envelopes.map((e) => `${e.id}:${e.cap}:${e.archived}`).join('|')}
      envelopes={envelopes}
      periods={periods}
      current={current}
      txs={txs}
      recurring={recurring}
      destinations={fundsDestinations(lines, null, current !== null, it.funds.unassignedName)}
      balances={Object.fromEntries(lines.map((l) => [l.id, l.balance]))}
      message={message}
      setMessage={setMessage}
      extra={<StartDay day={settings.periodStartDay} />}
    >
      <NextMonthCard current={current} day={settings.periodStartDay} nextName={periodName(nextOpeningId(periods, today(), settings.periodStartDay)).split(' ')[0]!.toLowerCase()} />
      <RevolutCard settings={settings} />
      <OtherAccountsGroup settings={settings} />
      <BackupCard settings={settings} />
      <Link to={routes.howItWorks} className="card link-card link-card--wide">
        <span className="link-card__text"><b>{it.insights.howRow}</b><span>{it.insights.howDetail}</span></span>
        <IconChevronRight size={18} />
      </Link>
    </EnvelopesSection>
  );
}

/** "Stipendio il 27": la pillola è il selettore del giorno in cui comincia il mese. Si salva subito. */
function StartDay({ day }: { day: number }) {
  return (
    <span className="pay-chip day-chip">
      {it.settings.payDay(day)}<IconChevronDown size={15} />
      <select aria-label={it.settings.startDay} value={day} onChange={(e) => void updateSettings(db, { periodStartDay: Number(e.target.value) })}>
        {DAYS.map((d) => <option key={d} value={d}>{it.settings.startDayOption(d)}</option>)}
      </select>
    </span>
  );
}

/** L'ingresso a "Com'è andata" e "Inizia il mese". */
function NextMonthCard({ current, day, nextName }: { current: Period | null; day: number; nextName: string }) {
  return (
    <Link to={current ? routes.closing : routes.opening} className="card card--prugna next-month">
      <span>{it.settings.restart(day)}</span>
      <b>{current ? it.settings.closeAndStart(current.name.split(' ')[0]!.toLowerCase(), nextName) : it.settings.startMonth(nextName)}</b>
      <span>{it.settings.startMonthDetail}</span>
    </Link>
  );
}

function RevolutCard({ settings }: { settings: Settings }) {
  const pots = usePots();
  const goals = useGoals();
  const loans = useLoans();
  const recurring = useRecurring();
  const bills = useBills();
  if (!pots || !goals || !loans || !recurring || !bills) return null;
  const lines = potLines(pots, settings.monthlyItems);
  const own = lines.filter((l) => l.id !== 'bills');
  const count = recurring.filter((r) => r.active).length + bills.filter((b) => b.active).length
    + settings.monthlyItems.filter((i) => i.kind === 'payment' && !i.archived).length;
  const perMonth = Math.round(annualCost(recurring, bills, settings.monthlyItems).total / 12);
  const toBuy = openGoals(goals);
  const people = personBalances(loans).length;
  const rows = [
    { to: routes.pots, name: it.pot.title, detail: own.map((l) => l.name).join(', '), amount: potsTotal(own) },
    { to: routes.bills, name: it.settings.billsRow, detail: it.settings.fixedDetail(count, formatEuro(perMonth)), amount: lines.find((l) => l.id === 'bills')?.balance ?? 0 },
    { to: routes.goals, name: it.goals.title, detail: toBuy.length > 0 ? toBuy.map((g) => g.name).join(', ') : it.settings.noGoals, amount: reservedTotal(goals) },
    { to: routes.loans, name: it.settings.loansRow, detail: it.settings.loansWith(people), amount: totalOwed(loans) - totalDebt(loans) },
  ];
  return (
    <section className="card tight" aria-labelledby="on-revolut">
      <div className="card-head"><h2 id="on-revolut">{it.settings.onRevolut}</h2></div>
      <ul className="link-list">
        {rows.map((r) => (
          <li key={r.to}>
            <Link to={r.to}>
              <span className="link-card__text"><b>{r.name}</b><span>{r.detail}</span></span>
              <span className={r.amount < 0 ? 'link-card__amount is-over' : 'link-card__amount'}>{formatEuro(r.amount)}</span>
              <IconChevronRight size={16} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BackupCard({ settings }: { settings: Settings }) {
  const [message, setMessage] = useState<string | null>(null);
  const exportBackup = useExportBackup(setMessage);
  const last = settings.lastBackupAt;
  return (
    <section className="card tight" aria-labelledby="backup-card">
      <div className="card-head">
        <div><h2 id="backup-card">{it.settings.backup}</h2><p className="card-note">{last ? it.settings.lastBackup(it.relativeDays(daysAgo(localISODate(new Date(last)), today()))) : it.settings.neverBackup}</p></div>
        <button type="button" className="solid-button dark-button" onClick={() => void exportBackup()}>{it.settings.exportShort}</button>
      </div>
      {message ? <p className="card-note is-over" role="alert">{message}</p> : null}
      <p className="card-note">{it.settings.backupShort}</p>
      <Link to={routes.backup} className="soft-button">{it.settings.import}</Link>
    </section>
  );
}
