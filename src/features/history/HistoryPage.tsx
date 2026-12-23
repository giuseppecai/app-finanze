import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CapSuggestionCard } from '../../components/CapSuggestionCard';
import { db } from '../../db/database';
import { keepCap } from '../../db/repositories';
import { capKeptHides, impulseSummary, monthSavings, recentClosedIds } from '../../domain/insights';
import { IntentionCard, SavingsTrend, WhenCard, WholeMonth } from './MonthInsights';
import { KpiGrid, MonthColumns, SpentCard, WhereCard, type Kpi } from './HistoryCards';
import { monthName } from './monthNames';
import { useCurrentPeriod, useEnvelopeColors, useEnvelopes, usePeriods, usePeriodTransactions, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { PageHeader } from '../../components/PageHeader';
import { today } from '../../domain/clock';
import { diffDays, formatShortDate, formatShortRange } from '../../domain/dates';
import { estimateRows } from '../../domain/estimates';
import type { EnvelopeBalance } from '../../domain/envelopes';
import { formatEuro } from '../../domain/money';
import { dearestDay, monthMood, monthStats } from '../../domain/monthView';
import { calendarPeriodById } from '../../domain/periods';
import { capSuggestion, cumulativeSpending, estimatePace, monthPace, recentHistory, roundToEuro } from '../../domain/stats';
import { inMonth, it } from '../../i18n/it';

/**
 * Storico: il racconto del mese. I mesi in colonna, "Speso a novembre" contro il ritmo della stima, i
 * numeri chiave, dove e quando sono andati, lo stipendio intero; in fondo risparmio, proposito e tetti.
 */
export function HistoryPage() {
  const periods = usePeriods();
  const envelopes = useEnvelopes();
  const colors = useEnvelopeColors();
  const settings = useSettings();
  const current = useCurrentPeriod();
  const txs = usePeriodTransactions(current?.id ?? null);
  const [selected, setSelected] = useState<string | null>(null);
  /** buste per cui si è appena scelto "Tieni": restano visibili con le spese più grandi */
  const [keptNow, setKeptNow] = useState<string[]>([]);

  // Movimenti del mese scelto e del mese prima (per la curva e il confronto)
  const ids = (periods ?? []).map((p) => p.id).sort();
  const selId = selected ?? current?.id ?? ids[ids.length - 1] ?? null;
  const prevId = selId ? ids[ids.indexOf(selId) - 1] ?? null : null;
  const selTxs = usePeriodTransactions(selId);
  const prevTxs = usePeriodTransactions(prevId);

  if (!periods || !envelopes || !settings || current === undefined || !txs || !selTxs || !prevTxs) return null;

  const now = today();
  const order = envelopes.map((e) => e.id);
  // R29: il mese in corso si legge contro la stima (non contano riporti, assegnati e coperti dei mesi vecchi)
  const currentData = current ? {
    period: current,
    balances: estimateRows(envelopes, current, txs).map((r) => ({ envelope: r.envelope, allocated: r.estimate, carryIn: 0, assigned: 0, covered: 0, put: r.estimate, spent: r.spent, remaining: -r.diff }) as EnvelopeBalance),
  } : null;
  const history = recentHistory(periods, order, currentData);
  if (history.length === 0) {
    return (
      <>
        <PageHeader title={it.history.title} />
        <p className="placeholder">{it.history.empty}</p>
      </>
    );
  }

  const sel = history.find((h) => h.periodId === selId) ?? history[history.length - 1]!;
  const period = periods.find((p) => p.id === sel.periodId)!;
  const envById = new Map(envelopes.map((e) => [e.id, e]));
  const lastClosed = recentClosedIds(periods, 3);
  const suggestions = envelopes
    .filter((e) => !e.archived)
    .map((e) => ({ envelope: e, s: capSuggestion(e, periods) }))
    .filter((x) => x.s !== null && x.envelope.cap < x.s.suggestedCap && (keptNow.includes(x.envelope.id) || !capKeptHides(settings.capKept, x.envelope.id, lastClosed[0] ?? null)));
  const trend = history.map((h) => periods.find((p) => p.id === h.periodId)!).filter(Boolean);

  const days = diffDays(period.calendarStart, period.calendarEnd) + 1;
  const day = sel.inProgress ? Math.max(1, Math.min(days, diffDays(period.calendarStart, now) + 1)) : days;
  // Un mese chiuso può non avere i movimenti: allora niente curva né numeri presi dai movimenti.
  const hasTxs = selTxs.some((t) => t.envelopeId !== null);
  const curve = hasTxs || sel.inProgress ? cumulativeSpending(selTxs, period.calendarStart, days).slice(0, day) : null;
  const mood = monthMood({ inProgress: sel.inProgress, spent: sel.spent, estimate: sel.capsTotal }, estimatePace(sel.spent, sel.capsTotal, day, days).gap);
  const title = {
    under: it.history.moodUnder, fast: it.history.moodFast, over: it.history.moodOver,
    closed: it.history.moodClosed(monthName(sel.periodId), formatEuro(sel.spent)),
  }[mood];
  const left = sel.capsTotal - sel.spent;
  const accent = left === 0 ? it.history.onEstimate : left > 0 ? it.history.underEstimate(formatEuro(left)) : it.history.overEstimate(formatEuro(-left));
  const savings = period.salary > 0 ? monthSavings(period, settings.monthlyItems) : null;
  const savedRate = savings && savings.rate !== null ? `${savings.rate}%` : null;

  return (
    <>
      <PageHeader title={title} accent={accent} muted={it.history.lastMonths(history.length)} chip={{ text: formatShortRange(period.calendarStart, period.calendarEnd) }} />

      <div className="stack">
        {history.length > 1 ? <MonthColumns history={history} selected={sel.periodId} onSelect={setSelected} /> : null}
        <SpentCard key={sel.periodId} sel={sel} mood={mood} curve={curve} days={days} start={period.calendarStart} savedRate={savedRate} />
        <KpiGrid tiles={kpis()} />
        <WhereCard sel={sel} envById={envById} colors={colors} />
        <WhenCard key={`when-${sel.periodId}`} txs={selTxs} />
        <WholeMonth period={period} previous={periods.find((p) => p.id === prevId) ?? null} items={settings.monthlyItems} />
        <SavingsTrend periods={trend} selected={sel.periodId} items={settings.monthlyItems} />
        <IntentionCard period={period} />

        {suggestions.map(({ envelope, s }) =>
          s ? (
            <CapSuggestionCard
              key={envelope.id}
              envelope={envelope}
              suggestion={s}
              periodIds={lastClosed}
              // Un solo modo per cambiare un tetto: il pannello di Imposta, con il tetto suggerito già scritto
              raise={
                <Link to={`${routes.settings}?busta=${encodeURIComponent(envelope.id)}&tetto=${s.suggestedCap}`} className="insight__action insight__action--primary">
                  {it.history.raiseCap(formatEuro(s.suggestedCap))}
                </Link>
              }
              onKeep={() => {
                setKeptNow((k) => [...k, envelope.id]);
                if (lastClosed[0]) void keepCap(db, envelope.id, lastClosed[0]);
              }}
            />
          ) : null,
        )}
      </div>
    </>
  );

  /** I sei numeri del mese scelto. */
  function kpis(): Kpi[] {
    // Il mese prima com'è stato davvero (può essere finito prima: stipendio in anticipo, R2).
    const prev = prevId ? periods!.find((p) => p.id === prevId) ?? calendarPeriodById(prevId, settings!.periodStartDay) : null;
    const prevDays = prev ? diffDays(prev.calendarStart, prev.calendarEnd) + 1 : 0;
    const prevSpent = prev && prevTxs!.some((t) => t.envelopeId !== null) ? cumulativeSpending(prevTxs!, prev.calendarStart, prevDays)[prevDays - 1]! : null;
    const others = history.filter((h) => !h.inProgress && h.periodId !== sel.periodId);
    const pace = monthPace({ spent: sel.spent, day, days, previous: null, closedSpent: others.map((h) => h.spent) });
    const impulse = impulseSummary(selTxs!, sel.spent);
    const auto = monthStats(selTxs!, period.calendarStart, period.calendarEnd, now).auto;
    const dear = dearestDay(selTxs!);
    const shortName = (id: string | null | undefined) => (id ? envById.get(id)?.shortName ?? null : null);
    return [
      { k: it.history.perDay, v: formatEuro(pace.perDay), n: prevSpent === null ? it.history.inDays(day) : it.history.prevPerDay(inMonth(monthName(prevId!)), formatEuro(Math.round(prevSpent / prevDays))) },
      { k: it.history.average, v: pace.average === null ? '—' : formatEuro(roundToEuro(pace.average)), n: others.length > 0 ? it.history.overMonths(others.filter((h) => h.overBudget).length, others.length) : it.history.noOthers },
      ...(hasTxs ? [
        { k: it.history.impulse, v: formatEuro(impulse?.total ?? 0), n: impulse ? it.history.impulseNote(impulse.share, shortName(impulse.top?.envelopeId)) : it.history.none, tone: 'impulse' as const },
        { k: it.history.auto, v: formatEuro(auto.total), n: it.history.autoNote(auto.count) },
      ] : []),
      ...(dear ? [{ k: it.history.dearest, v: formatEuro(dear.spent), n: it.history.dearestNote(formatShortDate(dear.date), dear.top.note || shortName(dear.top.envelopeId) || '') }] : []),
      ...(savings ? [{ k: it.history.saved, v: formatEuro(savings.saved), n: it.history.savedNote(savedRate ?? '—'), ...(savings.saved > 0 ? { tone: 'good' as const } : {}) }] : []),
    ];
  }
}
