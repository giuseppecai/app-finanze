import { useState, type PointerEvent } from 'react';
import { addDays, formatShortDate, parseISODate } from '../../domain/dates';
import type { DayPoint, FreeToSpend } from '../../domain/freeToSpend';
import { formatEuro } from '../../domain/money';
import type { Cents, ISODate, Period } from '../../domain/types';
import { it } from '../../i18n/it';

const W = 318;
const BOTTOM = 146;
const euros = (c: Cents) => formatEuro(Math.round(c / 100) * 100);

/** "Se continui così": la linea dei soldi liberi fino a oggi e, tratteggiata, fino allo stipendio. */
export function ForecastCard({ free, days, period, today }: { free: FreeToSpend; days: DayPoint[]; period: Period; today: ISODate }) {
  const now = Math.max(0, days.findLastIndex((d) => !d.estimated));
  const [picked, setPicked] = useState<number | null>(null);
  const at = Math.min(picked ?? now, days.length - 1);
  const point = days[at]!;
  const salaryDay = addDays(period.calendarEnd, 1);

  const top = Math.max(1, free.capacity, ...days.map((d) => d.free ?? 0));
  const maxSpent = Math.max(1, ...days.map((d) => d.spent));
  // x = fine della giornata; la linea parte dalle stime intere
  const x = (i: number) => 4 + ((i + 1) / days.length) * (W - 8);
  const y = (v: Cents) => 142 - (Math.max(0, v) / top) * 126;
  const past = `M4 ${y(days[0]!.free! + days[0]!.spent)} ${days.slice(0, now + 1).map((d, i) => `L${x(i)} ${y(d.free!)}`).join(' ')}`;
  const f = free.forecast;
  const last = days.length - 1;

  const text = free.free <= 0 ? it.forecast.finished
    : f?.runsOutOn ? it.forecast.runsOut(formatShortDate(f.runsOutOn))
    : f ? it.forecast.lasts(parseISODate(salaryDay).d, euros(Math.max(0, f.end)))
    : today > period.calendarEnd ? it.forecast.late : it.forecast.early;
  const amount = point.free === null ? it.forecast.unknown
    : point.estimated ? it.forecast.about(euros(Math.max(0, point.free))) : formatEuro(point.free);
  const tip = it.forecast.tip(at === now && today <= period.calendarEnd ? it.forecast.today : formatShortDate(point.date), amount);

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    setPicked(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * days.length) - 1)));
  };
  const px = x(at);

  return (
    <section className="card--prugna forecast" aria-labelledby="forecast-title">
      <div className="forecast__head">
        <h2 id="forecast-title" className="forecast__label">{it.forecast.title}</h2>
        <p className="forecast__text">{text}</p>
      </div>
      <div className="forecast__chart" onPointerDown={scrub} onPointerMove={scrub}>
        <span className="forecast__tip" style={{ left: `${(px / W) * 100}%`, transform: `translateX(-${(px / W) * 100}%)` }} aria-hidden="true">{tip}</span>
        <svg viewBox={`0 0 ${W} 150`} aria-hidden="true">
          {days.map((d, i) => {
            const h = (Math.max(0, d.spent) / maxSpent) * 60;
            return h > 0 ? <rect key={d.date} x={x(i) - 3} y={BOTTOM - h} width="6" height={h} rx="3" fill="#fff" fillOpacity={i === at ? 0.9 : 0.25} /> : null;
          })}
          <path d={past} className="forecast__past" />
          {f && free.free > 0 && now < last ? <path d={`M${x(now)} ${y(free.free)} L${x(last)} ${y(f.end)}`} className="forecast__future" /> : null}
          <line x1={px} x2={px} y1="0" y2={BOTTOM} stroke="#fff" strokeOpacity=".4" />
          {point.free !== null ? <><circle cx={px} cy={y(point.free)} r="8" fill="#fff" /><circle cx={px} cy={y(point.free)} r="4" className="forecast__dot" /></> : null}
        </svg>
        {/* da tastiera e con VoiceOver; col dito si trascina il grafico */}
        <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => setPicked(Number(e.target.value))} aria-label={it.forecast.slider} aria-valuetext={tip} />
      </div>
      <div className="forecast__foot"><span>{formatShortDate(period.calendarStart)}</span><span>{it.forecast.hint}</span><span>{formatShortDate(period.calendarEnd)}</span></div>
    </section>
  );
}
