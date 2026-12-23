import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useBills, useCurrentPeriod, useEnvelopes, useGoals, useLoans, usePeriods, usePeriodTransactions, usePots, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { IconArrowRight } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { SplitGoalsCard } from '../../components/SplitGoalsCard';
import { today } from '../../domain/clock';
import { formatDayHeading } from '../../domain/dates';
import { estimateRows, monthOverview, suggestedTake } from '../../domain/estimates';
import { freeByDay, freeToSpend, spendableRows, worstOver, type FreeToSpend } from '../../domain/freeToSpend';
import { totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { daysUntilSalary, isTimeToClose } from '../../domain/periods';
import { potLines } from '../../domain/pots';
import type { Envelope, Period, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { BackupReminder } from './BackupReminder';
import { ForecastCard } from './ForecastCard';
import { FreeCard } from './FreeCard';
import { HomeTiles } from './HomeTiles';
import { JarsCard } from './JarsCard';
import { QuickAdd } from './QuickAdd';
import { UpcomingCard } from './UpcomingCard';

/** Home (R36): quanto puoi spendere al giorno, i soldi liberi, come finisce il mese, le buste, cosa arriva. */
export function HomePage() {
  const period = useCurrentPeriod();
  const envelopes = useEnvelopes();
  const pots = usePots();
  const loans = useLoans();
  const settings = useSettings();
  const periods = usePeriods();
  const bills = useBills();
  const goals = useGoals();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(period?.id ?? null);
  const [pot, setPot] = useState<PotTarget | null>(null);
  if (period === undefined || !envelopes || !pots || !loans || !settings || !periods || !bills || !goals || !recurring || !txs) return null;
  // Primo avvio: prima la configurazione in 3 passi.
  if (!settings.onboardingDone && !period) return <Navigate to={routes.onboarding} replace />;

  const now = today();
  const lines = potLines(pots, settings.monthlyItems);
  const savings = lines.find((l) => l.id === 'savings');
  const takeFromSavings = (amount: number) => {
    if (!savings) return;
    const note = totalOwed(loans) > 0 ? it.pot.onRevolut(formatEuro(savings.balance)) : undefined;
    setPot({ id: savings.id, name: savings.name, balance: savings.balance, note, mode: 'take', amount, reason: 'budget' });
  };

  return (
    <div className="home">
      {period
        ? <MonthTop period={period} envelopes={envelopes} txs={txs} now={now} onTake={takeFromSavings} />
        : <NoPeriod />}
      <BackupReminder settings={settings} periods={periods} />
      {period ? (
        <UpcomingCard period={period} recurring={recurring} bills={bills} items={settings.monthlyItems} pocket={lines.find((l) => l.id === 'bills')?.balance ?? 0} txs={txs} now={now} />
      ) : null}
      <SplitGoalsCard settings={settings} />
      <HomeTiles lines={lines} goals={goals} loans={loans} />
      {period?.intention ? (
        <section className="home-intention">
          <h2>{it.insights.intentionOf(period.name.toLowerCase())}</h2>
          <p>{period.intention}</p>
        </section>
      ) : null}
      <PotSheet target={pot} onClose={() => setPot(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null} />
    </div>
  );
}

/** Seconda frase del titolo: la busta più sforata, poi il ritmo. */
function advice(free: FreeToSpend, worst: Envelope | null): string {
  if (worst) return it.free.careful(it.free.envelopeWords[worst.shortName.toLowerCase()] ?? `“${worst.shortName}”`);
  return free.status === 'ok' ? it.free.good : it.free.slowDown;
}

function MonthTop({ period, envelopes, txs, now, onTake }: { period: Period; envelopes: Envelope[]; txs: Transaction[]; now: string; onTake: (amount: number) => void }) {
  const rows = estimateRows(envelopes, period, txs);
  const free = freeToSpend(rows, txs, period, now);
  const { overTotal } = monthOverview(rows);
  const wholeFree = formatEuro(Math.floor(Math.max(0, free.free) / 100) * 100);
  return (
    <>
      <PageHeader
        title={free.daysLeft === 1 ? it.free.lastDay(wholeFree) : it.free.perDay(formatEuro(free.perDay))}
        accent={advice(free, worstOver(rows)?.envelope ?? null)}
        muted={formatDayHeading(now)}
        extra={isTimeToClose(period, now)
          ? <Link to={routes.closing} className="header-action">{it.free.closeMonth}<IconArrowRight size={16} /></Link>
          : <span className="pay-chip">{it.home.salaryIn(daysUntilSalary(period, now))}</span>}
      />
      <QuickAdd envelopes={envelopes.filter((e) => !e.archived)} today={now} />
      <FreeCard free={free} period={period} today={now} />
      <ForecastCard free={free} days={freeByDay(free, rows, txs, period, now)} period={period} today={now} />
      <JarsCard rows={spendableRows(rows)} periodId={period.id} onTake={overTotal > 0 ? () => onTake(suggestedTake(overTotal)) : null} />
    </>
  );
}

function NoPeriod() {
  return (
    <>
      <PageHeader title={it.appName} />
      <section className="card--viola home-start">
        <h2>{it.home.noPeriodTitle}</h2>
        <p>{it.home.noPeriodText}</p>
        <Link to={routes.opening} className="home-start__go">{it.home.noPeriodAction}</Link>
      </section>
    </>
  );
}
