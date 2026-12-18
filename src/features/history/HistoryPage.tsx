import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CapSuggestionCard } from '../../components/CapSuggestionCard';
import { db } from '../../db/database';
import { keepCap } from '../../db/repositories';
import { capKeptHides, impulseSummary, monthSavings, recentClosedIds } from '../../domain/insights';
import { IntentionCard, WhenCard, WholeMonth } from './MonthInsights';
import { MonthStrip, PaceChart, StatGrid, WhereBullets } from './HistoryViola';
import { useCurrentPeriod, useEnvelopeColors, useEnvelopes, usePeriods, usePeriodTransactions, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { IconCalendar } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { today } from '../../domain/clock';
import { diffDays, formatShortRange } from '../../domain/dates';
import { estimateRows } from '../../domain/estimates';
import type { EnvelopeBalance } from '../../domain/envelopes';
import { formatEuro } from '../../domain/money';
import { calendarPeriodById } from '../../domain/periods';
import { capSuggestion, cumulativeSpending, monthPace, recentHistory, roundToEuro, type HistoryPeriod } from '../../domain/stats';
import type { Envelope, Period, Settings } from '../../domain/types';
import { it } from '../../i18n/it';

const monthName = (id: string) => it.months.long[Number(id.slice(5, 7)) - 1] ?? id;

type Txs = Parameters<typeof cumulativeSpending>[0];

/**
 * Storico (redesign Viola): il racconto del mese. Striscia dei mesi, card "Speso a novembre" con il
 * ritmo della stima, riquadri 2 × 2, "Dove sono andati", tutto lo stipendio, consiglio sul tetto.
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
  let header = <PageHeader title={it.history.title} />;
  if (current) {
    const days = diffDays(current.calendarStart, current.calendarEnd) + 1;
    const day = Math.min(days, diffDays(current.calendarStart, now) + 1);
    header = (
      <PageHeader
        title={it.history.title}
        chip={{ icon: <IconCalendar />, text: it.history.dayOf(day, days) }}
        muted={formatShortRange(current.calendarStart, current.calendarEnd)}
      />
    );
  }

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
        {header}
        <p className="placeholder">{it.history.empty}</p>
      </>
    );
  }

  const sel = history.find((h) => h.periodId === selId) ?? history[history.length - 1]!;
  const selPeriod = periods.find((p) => p.id === sel.periodId)!;
  const envById = new Map(envelopes.map((e) => [e.id, e]));
  const lastClosed = recentClosedIds(periods, 3);
  const suggestions = envelopes
    .filter((e) => !e.archived)
    .map((e) => ({ envelope: e, s: capSuggestion(e, periods) }))
    .filter((x) => x.s !== null && x.envelope.cap < x.s.suggestedCap && (keptNow.includes(x.envelope.id) || !capKeptHides(settings.capKept, x.envelope.id, lastClosed[0] ?? null)));
  const trend = history.map((h) => periods.find((p) => p.id === h.periodId)!).filter(Boolean);

  return (
    <>
      {header}

      {history.length > 1 ? <MonthStrip history={history} selected={sel.periodId} onSelect={setSelected} /> : null}

      <PaceCard sel={sel} period={selPeriod} txs={selTxs} prevId={prevId} prevStored={periods.find((p) => p.id === prevId) ?? null} startDay={settings.periodStartDay} prevTxs={prevTxs} history={history} now={now} envById={envById} items={settings.monthlyItems} />

      <section className="sec" aria-labelledby="where-title">
        <div className="sec-head">
          <h2 id="where-title">{it.history.whereTitle}</h2>
          <span className="sec-tag">{formatEuro(sel.spent)}</span>
        </div>
        <WhereBullets sel={sel} envById={envById} colors={colors} />
      </section>

      <WholeMonth period={selPeriod} trend={trend} items={settings.monthlyItems} />

      <WhenCard txs={selTxs} />

      <IntentionCard period={selPeriod} />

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
    </>
  );
}

type PaceProps = {
  sel: HistoryPeriod;
  period: Period;
  txs: Txs;
  prevId: string | null;
  prevStored: Period | null;
  startDay: number;
  prevTxs: Txs;
  history: HistoryPeriod[];
  now: string;
  envById: Map<string, Envelope>;
  items: Settings['monthlyItems'];
};

/** Card viola "Speso a novembre": totale contro la stima, curva lime con il ritmo; sotto, i riquadri 2 × 2. */
function PaceCard({ sel, period, txs, prevId, prevStored, startDay, prevTxs, history, now, envById, items }: PaceProps) {
  const days = diffDays(period.calendarStart, period.calendarEnd) + 1;
  const day = sel.inProgress ? Math.min(days, diffDays(period.calendarStart, now) + 1) : days;
  const curve = cumulativeSpending(txs, period.calendarStart, days).slice(0, day);
  // Il mese prima com'è stato davvero (può essere finito prima: stipendio in anticipo, R2).
  const prevPeriod = prevId ? (prevStored ?? calendarPeriodById(prevId, startDay)) : null;
  const prevDays = prevPeriod ? diffDays(prevPeriod.calendarStart, prevPeriod.calendarEnd) + 1 : 0;
  const prevCurve = prevPeriod && prevTxs.some((t) => t.envelopeId !== null) ? cumulativeSpending(prevTxs, prevPeriod.calendarStart, prevDays) : null;
  const closed = history.filter((h) => !h.inProgress);
  const pace = monthPace({ spent: sel.spent, day, days, previous: prevCurve, closedSpent: closed.map((h) => h.spent) });
  const prevName = prevId ? monthName(prevId) : '';
  const prevPerDay = prevCurve && prevCurve.length > 0 ? Math.round(prevCurve[prevCurve.length - 1]! / prevCurve.length) : null;
  const [whole, cents] = formatEuro(sel.spent, { decimals: 'always' }).split(',');
  const impulse = impulseSummary(txs as Parameters<typeof impulseSummary>[0], sel.spent);
  const topName = impulse?.top ? envById.get(impulse.top.envelopeId)?.shortName ?? null : null;
  const saved = period.salary > 0 ? monthSavings(period, items) : null;

  return (
    <>
      <section className="hero pace-card" aria-label={it.history.spentIn(monthName(sel.periodId))}>
        <p className="hero-label pace-card__label">
          <span>{it.history.spentIn(monthName(sel.periodId))}</span>
          <span>{it.history.budgetLabel(formatEuro(sel.capsTotal))}</span>
        </p>
        <p className="hero-amount pace-card__amount">
          <span>{whole}<span className="cents">,{cents}</span></span>
          <span className="hero-amount__of">{it.history.of(formatEuro(sel.capsTotal))}</span>
        </p>
        <PaceChart curve={curve} days={days} estimate={sel.capsTotal} start={period.calendarStart} inProgress={sel.inProgress} />
      </section>

      <StatGrid
        tiles={[
          { k: it.history.perDay, icon: 'calendar', v: formatEuro(pace.perDay, { decimals: 'always' }), n: it.history.prevPerDay(it.history.sameDay(prevName), prevPerDay === null ? '—' : formatEuro(prevPerDay, { decimals: 'always' })) },
          { k: it.history.average6, icon: 'chart', v: pace.average === null ? '—' : formatEuro(roundToEuro(pace.average)), n: closed.length > 0 ? it.history.overMonths(closed.filter((h) => h.overBudget).length, closed.length) : '—' },
          { k: it.insights.impulseTitle, icon: 'zap', v: formatEuro(impulse?.total ?? 0), n: impulse ? it.history.impulseNote(impulse.share, topName && impulse.top ? `${topName}, ${formatEuro(impulse.top.amount)}` : null) : '—' },
          ...(saved ? [{ k: it.insights.savedLabel, icon: 'piggy-bank' as const, v: saved.rate === null ? '—' : `${saved.rate}%`, n: it.history.savedOf(formatEuro(roundToEuro(saved.saved))), good: true }] : []),
        ]}
      />
    </>
  );
}


