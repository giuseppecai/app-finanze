// Redesign Viola · pezzi dello Storico: striscia dei mesi (MonthStrip), curva con il ritmo della stima
// (PaceChart), riquadri 2 × 2, "Dove sono andati" con barre a scala comune (BulletRow).
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { IconCalendar, IconChart } from '../../components/icons';
import { SymbolIcon } from '../../components/Symbol';
import { addDays, formatShortDate } from '../../domain/dates';
import { colorVars, type EnvelopeColor } from '../../domain/envelopeColor';
import { formatEuro } from '../../domain/money';
import { bulletScale, roundToEuro, whereItWent, type HistoryPeriod } from '../../domain/stats';
import type { Envelope } from '../../domain/types';
import { it } from '../../i18n/it';

const monthShort = (id: string) => {
  const s = it.months.short[Number(id.slice(5, 7)) - 1] ?? id;
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const monthName = (id: string) => it.months.long[Number(id.slice(5, 7)) - 1] ?? id;

/** Striscia degli ultimi mesi: mini barre con la linea della stima; tocca un mese per sceglierlo. */
export function MonthStrip({ history, selected, onSelect }: { history: HistoryPeriod[]; selected: string; onSelect: (id: string) => void }) {
  const max = Math.max(1, ...history.map((h) => Math.max(h.spent, h.capsTotal)));
  const est = history[history.length - 1]!.capsTotal;
  const h = (v: number) => `${Math.max(4, (v / max) * 64)}px`;
  return (
    <section className="mstrip" aria-label={it.history.chooseMonth}>
      <div className="mstrip__cols" role="radiogroup" aria-label={it.history.chooseMonth}>
        {history.map((m) => {
          const isSel = m.periodId === selected;
          const showValue = m.overBudget || m.inProgress || isSel;
          return (
            <button
              key={m.periodId}
              type="button"
              role="radio"
              aria-checked={isSel}
              aria-label={it.history.barLabel(monthName(m.periodId), formatEuro(m.spent), m.inProgress, m.overBudget)}
              className={`mstrip__col${m.overBudget ? ' is-over' : ''}${m.inProgress ? ' is-current' : ''}`}
              onClick={() => onSelect(m.periodId)}
            >
              <span className={showValue ? 'mstrip__value' : 'mstrip__value is-hidden'}>{formatEuro(roundToEuro(m.spent))}</span>
              <span className="mstrip__plot">
                <span className="mstrip__est" style={{ bottom: h(m.capsTotal) }} />
                <span className="mstrip__bar" style={{ height: h(m.spent) }} />
              </span>
              <span className="mstrip__label">{monthShort(m.periodId)}</span>
            </button>
          );
        })}
      </div>
      <div className="mstrip__foot">
        <span>{it.history.stripHint}</span>
        <span><i aria-hidden="true" />{it.history.stripEstimate(formatEuro(est))}</span>
      </div>
    </section>
  );
}

/** Curva a gradini lime con l'area, diagonale tratteggiata del ritmo della stima e scarto di oggi. */
export function PaceChart({ curve, days, estimate, start, inProgress }: { curve: number[]; days: number; estimate: number; start: string; inProgress: boolean }) {
  const W = 310;
  const H = 168;
  const top = 26;
  const bottom = 140;
  const max = Math.max(estimate, ...curve) * 1.04 || 1;
  const x = (i: number) => (days <= 1 ? 0 : (i / (days - 1)) * W);
  const y = (v: number) => bottom - (v / max) * (bottom - top);
  const steps = curve.map((v, i) => (i === 0 ? `M0 ${y(v)}` : `H${x(i)} V${y(v)}`)).join(' ');
  const end = curve.length - 1;
  const spent = curve[end] ?? 0;
  const pace = Math.round((estimate * (end + 1)) / days);
  const gap = spent - pace;
  const ex = x(Math.max(0, end));
  const label = gap <= 0 ? it.history.paceUnder(formatEuro(-gap, { decimals: 'always' })) : it.history.paceOver(formatEuro(gap, { decimals: 'always' }));
  const lw = label.length * 6.6 + 18;
  const lx = Math.min(W - lw, Math.max(0, ex - lw / 2));
  const ly = Math.min(y(spent), y(pace)) - 30;
  const mid = Math.floor((days - 1) / 2);
  return (
    <svg className="pace" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={it.history.paceAria(formatEuro(spent, { decimals: 'always' }), end + 1, formatEuro(pace, { decimals: 'always' }))}>
      <line x1="0" y1={bottom} x2={W} y2={y(estimate)} stroke="rgba(255,255,255,.55)" strokeWidth="1.5" strokeDasharray="5 5" />
      <text className="lbl" x={W} y={y(estimate) - 8} textAnchor="end">{it.history.paceRhythm}</text>
      {end >= 0 ? (
        <>
          <path d={`${steps} V${bottom} H0 Z`} fill="rgba(201,242,107,.2)" />
          <path d={steps} fill="none" stroke="var(--spark)" strokeWidth="2.5" />
          <line x1={ex} y1={y(spent)} x2={ex} y2={y(pace)} stroke="#fff" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx={ex} cy={y(pace)} r="3" fill="#fff" />
          <circle cx={ex} cy={y(spent)} r="5" fill="var(--spark)" stroke="#fff" strokeWidth="2" />
          <rect x={lx} y={ly} width={lw} height="22" rx="11" fill="var(--spark)" />
          <text className="lbl-chip" x={lx + lw / 2} y={ly + 15} textAnchor="middle">{label}</text>
        </>
      ) : null}
      <text className="lbl" x="0" y={H - 4}>{formatShortDate(start)}</text>
      <text className="lbl" x={x(mid)} y={H - 4} textAnchor="middle">{formatShortDate(addDays(start, mid))}</text>
      {inProgress && end > 2 && end < days - 4 && Math.abs(end - mid) > 4 ? <text className="lbl" x={ex} y={H - 4} textAnchor="middle">{it.history.paceToday}</text> : null}
      <text className="lbl" x={W} y={H - 4} textAnchor="end">{formatShortDate(addDays(start, days - 1))}</text>
    </svg>
  );
}

type Tile = { k: string; icon: 'calendar' | 'chart' | 'zap' | 'piggy-bank'; v: string; n: string; good?: boolean };

/** Riquadri 2 × 2 (al giorno, media 6 mesi, d'impulso, risparmiato). */
export function StatGrid({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="stat-grid">
      {tiles.map((t) => (
        <div key={t.k} className={t.good ? 'stat-tile stat-tile--good' : 'stat-tile'}>
          <span className={t.icon === 'zap' ? 'stat-tile__k stat-tile__k--low' : 'stat-tile__k'}>
            {t.icon === 'calendar' ? <IconCalendar size={15} /> : t.icon === 'chart' ? <IconChart size={15} /> : <SymbolIcon id={t.icon} size={15} />}
            {t.k}
          </span>
          <span className="stat-tile__v">{t.v}</span>
          <span className="stat-tile__n">{t.n}</span>
        </div>
      ))}
    </div>
  );
}

/** "Dove sono andati": barra divisa in cima e, per ogni busta, binario lungo quanto la stima. */
export function WhereBullets({ sel, envById, colors }: { sel: HistoryPeriod; envById: Map<string, Envelope>; colors: Map<string, EnvelopeColor> }) {
  const rows = whereItWent(sel.rows);
  if (rows.length === 0) return <p className="placeholder">{it.history.nothingSpent}</p>;
  const scale = bulletScale(rows);
  const look = (id: string) => colorVars(colors.get(id)) as CSSProperties;
  return (
    <div className="card cats">
      <div className="split-bar split-bar--static" aria-hidden="true">
        {rows.map((r) => <i key={r.envelopeId} style={{ ...look(r.envelopeId), flexGrow: r.spent }} />)}
      </div>
      <ul className="cats__list">
        {rows.map((r) => {
          const e = envById.get(r.envelopeId);
          const over = r.final < 0;
          const b = scale.get(r.envelopeId)!;
          return (
            <li key={r.envelopeId}>
              <Link to={`${routes.movements}?busta=${encodeURIComponent(r.envelopeId)}&periodo=${sel.periodId}`} className="cat" style={look(r.envelopeId)}>
                <span className="cat-ini" aria-hidden="true">{(e?.shortName ?? '?').charAt(0).toUpperCase()}</span>
                <span className="cat-body">
                  <span className="cat-top">
                    <span className="cat-n">{e?.shortName ?? '—'} <small>{Math.round(r.share * 100)}%</small></span>
                    <span className={over ? 'cat-v over' : 'cat-v'}>{formatEuro(r.spent)}</span>
                  </span>
                  <span className="bullet" aria-hidden="true">
                    <span className="bullet__track" style={{ width: `${b.track * 100}%` }}>
                      <i style={{ width: `${b.track > 0 ? (Math.min(b.fill, b.mark) / b.track) * 100 : 0}%` }} />
                      {over ? <i className="bullet__over" style={{ left: `${(b.mark / b.track) * 100}%`, width: `${((b.fill - b.mark) / b.track) * 100}%` }} /> : null}
                      <u style={{ left: `${(b.mark / b.track) * 100}%` }} />
                    </span>
                  </span>
                  <span className="cat-sub">
                    {over ? <span className="over-t">{it.history.overBy(formatEuro(-r.final))}</span> : it.history.leftShort(formatEuro(r.final))}
                    {' · '}{it.history.putShort(formatEuro(r.put))}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
