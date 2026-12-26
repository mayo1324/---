import { CandlestickSeries, createChart, createSeriesMarkers, CrosshairMode, HistogramSeries, LineSeries, LineStyle, type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time } from 'lightweight-charts';
import { useEffect, useRef, useState } from 'preact/hooks';
import { candleFor, sma, weekly } from '../lib/market.ts';
import { compact, day, usd } from '../lib/format.ts';
import type { Bar } from '../lib/types.ts';
import { app, liveBars, positionOf, trades } from '../store.ts';
import { errorText, Icon, N } from './bits.tsx';

interface Parts { chart: IChartApi; candles: ISeriesApi<'Candlestick'>; volume: ISeriesApi<'Histogram'>; ma: ISeriesApi<'Line'>; marks: ISeriesMarkersPluginApi<Time>; avg: IPriceLine | null }

export function Chart({ ticker }: { ticker: string }) {
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<Parts | null>(null);
  const [week, setWeek] = useState(false);
  const [full, setFull] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const daily = liveBars(ticker);
  const rows = week ? weekly(daily) : daily;
  // The 150 day average stays the same line in both views: weeks show its value at their last day.
  const average = sma(daily, 150);
  const line = week
    ? rows.flatMap((r, i) => { const end = rows[i + 1]?.[0] ?? '9999'; const p = average.findLast((a) => a.date >= r[0] && a.date < end); return p ? [{ date: r[0], value: p.value }] : []; })
    : average;

  useEffect(() => {
    const chart = createChart(box.current!, {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: '#aab6d8', fontFamily: '"IBM Plex Sans Variable", "IBM Plex Sans Hebrew", sans-serif', fontSize: 12 },
      grid: { vertLines: { visible: false }, horzLines: { color: 'rgba(150,175,255,.07)' } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.2 } },
      timeScale: { borderVisible: false, rightOffset: 4, minBarSpacing: 1.5 },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: 'rgba(200,215,255,.4)', labelBackgroundColor: '#24345f' }, horzLine: { color: 'rgba(200,215,255,.4)', labelBackgroundColor: '#24345f' } },
      localization: { locale: 'he-IL', timeFormatter: (t: Time) => day(String(t)) },
      // A finger moving up or down scrolls the page, not the price axis.
      handleScroll: { vertTouchDrag: false },
    });
    const volume = chart.addSeries(HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    const ma = chart.addSeries(LineSeries, { color: '#8fb4ff', lineWidth: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
    const candles = chart.addSeries(CandlestickSeries, { upColor: '#3dffa0', downColor: '#ff5a70', wickUpColor: '#3dffa0', wickDownColor: '#ff5a70', borderVisible: false, priceLineStyle: LineStyle.Dotted });
    parts.current = { chart, candles, volume, ma, marks: createSeriesMarkers(candles, []), avg: null };
    chart.subscribeCrosshairMove((p) => setHover(p.time ? String(p.time) : null));
    return () => { chart.remove(); parts.current = null; };
  }, []);

  const own = trades(ticker), position = positionOf(ticker);
  const last = rows.at(-1);
  const key = `${ticker}|${week}|${rows.length}|${last?.join()}|${own.map((t) => t.id + t.updatedAt).join()}`;
  useEffect(() => {
    const p = parts.current!;
    p.candles.setData(rows.map((r) => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] })));
    p.volume.setData(rows.filter((r) => r[5] != null).map((r) => ({ time: r[0], value: r[5]!, color: r[4] >= r[1] ? 'rgba(61,255,160,.3)' : 'rgba(255,90,112,.3)' })));
    p.ma.setData(line.map((x) => ({ time: x.date, value: x.value })));
    const marks = own.flatMap((t): SeriesMarker<Time>[] => {
      const time = candleFor(rows, t.data.date);
      return time ? [t.data.side === 'buy'
        ? { time, position: 'belowBar', shape: 'arrowUp', color: '#ffffff', text: 'כניסה' }
        : { time, position: 'aboveBar', shape: 'arrowDown', color: '#ffd37a', text: 'מכירה' }] : [];
    }).sort((a, b) => String(a.time).localeCompare(String(b.time)));
    p.marks.setMarkers(marks);
    if (p.avg) { p.candles.removePriceLine(p.avg); p.avg = null; }
    if (position?.qty) p.avg = p.candles.createPriceLine({ price: position.avg, color: '#ffffff', lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, axisLabelColor: '#e8edff', axisLabelTextColor: '#0a1024', title: '' });
  }, [key]);

  const ready = rows.length > 0;
  useEffect(() => {
    if (!ready) return;
    const n = rows.length;
    parts.current!.chart.timeScale().setVisibleLogicalRange({ from: n - (week ? 78 : 105), to: n + 3 });
  }, [ticker, week, ready]);

  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    addEventListener('keydown', esc);
    document.documentElement.classList.add('locked');
    return () => { removeEventListener('keydown', esc); document.documentElement.classList.remove('locked'); };
  }, [full]);

  const shown: Bar | undefined = (hover && rows.find((r) => r[0] === hover)) || last;
  const shownMa = shown && line.find((x) => x.date === shown[0])?.value;
  return (
    <section class={'chart glass' + (full ? ' full' : '')} aria-label="גרף">
      <div class="chart-bar">
        <div class="seg" role="group" aria-label="סוג הנרות">
          <button aria-pressed={!week} onClick={() => setWeek(false)}>יומי</button><button aria-pressed={week} onClick={() => setWeek(true)}>שבועי</button>
        </div>
        {shown && <p class="read"><span>סגירה <N>{usd(shown[4])}</N></span><span class="ma">ממוצע <N>150</N> <N>{shownMa ? usd(shownMa) : '—'}</N></span><span>מחזור <N>{shown[5] == null ? '—' : compact(shown[5])}</N></span></p>}
        <button class="round" onClick={() => setFull(!full)} aria-label={full ? 'יציאה ממסך מלא' : 'גרף במסך מלא'}><Icon name={full ? 'close' : 'expand'} /></button>
      </div>
      <div class="chart-box" dir="ltr" ref={box} />
      {!ready && <p class="chart-none">{app.barErrors[ticker] ? errorText(app.barErrors[ticker]) : 'הגרף נטען'}</p>}
      {app.bars[ticker]?.stale && <p class="warn">היסטוריה ישנה, מ-<N>{day(app.bars[ticker].fetchedAt)}</N>. לא הצלחתי לרענן אותה.</p>}
    </section>
  );
}
