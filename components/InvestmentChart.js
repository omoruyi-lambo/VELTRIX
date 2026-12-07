'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * InvestmentChart — TradingView Lightweight Charts v5
 *
 * v5 API changes from v4:
 *   - chart.addLineSeries()  →  chart.addSeries(LineSeries)
 *   - CrosshairMode, ColorType, LineStyle are named exports
 *
 * Data: Alpha Vantage free tier (TIME_SERIES_DAILY, MSFT).
 * Requires NEXT_PUBLIC_ALPHAVANTAGE_KEY in .env.local / Vercel env vars.
 * Falls back to clearly-labelled illustrative data when key is absent.
 * Delayed ~15 min on free tier — disclosed in UI.
 */

const SYMBOL = 'MSFT';

const TIME_RANGES = [
  { key: '1W', label: '1W', days: 7  },
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: '1Y', label: '1Y', days: 365 },
];

// Static illustrative data — clearly NOT live prices.
const ILLUSTRATIVE_DATA = (() => {
  const start = new Date('2024-01-02');
  const data  = [];
  let price   = 375;
  for (let i = 0; i < 120; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    price += (Math.random() - 0.47) * 4;
    price  = Math.max(320, Math.min(480, price));
    data.push({ time: d.toISOString().slice(0, 10), value: parseFloat(price.toFixed(2)) });
  }
  return data;
})();

function sliceByDays(data, days) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return data.filter(d => d.time >= cutoffStr);
}

export default function InvestmentChart() {
  const containerRef = useRef(null);
  const chartRef     = useRef(null);
  const seriesRef    = useRef(null);
  const allDataRef   = useRef(null);

  const [range,      setRange]      = useState('3M');
  const [status,     setStatus]     = useState('loading');
  const [lastPrice,  setLastPrice]  = useState(null);
  const [lastUpdate, setLastUpdate] = useState('');

  // ── Initialise chart (runs once on mount) ────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    let chart;
    let cleanedUp = false;

    import('lightweight-charts').then((lc) => {
      if (cleanedUp || !containerRef.current) return;

      const { createChart, LineSeries, ColorType, LineStyle } = lc;

      chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: 'transparent' },
          textColor:  'rgba(255,255,255,0.45)',
        },
        grid: {
          vertLines: { color: 'rgba(255,255,255,0.05)' },
          horzLines: { color: 'rgba(255,255,255,0.05)' },
        },
        rightPriceScale: {
          borderColor: 'rgba(255,255,255,0.1)',
        },
        timeScale: {
          borderColor:    'rgba(255,255,255,0.1)',
          timeVisible:    true,
          secondsVisible: false,
        },
        crosshair: {
          vertLine: { color: '#2687B4', labelBackgroundColor: '#2687B4' },
          horzLine: { color: '#2687B4', labelBackgroundColor: '#2687B4' },
        },
        width:  containerRef.current.clientWidth || 400,
        height: 220,
        handleScroll: false,
        handleScale:  false,
      });

      // v5 API: addSeries(SeriesConstructor, options)
      const lineSeries = chart.addSeries(LineSeries, {
        color:                        '#2687B4',
        lineWidth:                    2,
        crosshairMarkerVisible:       true,
        crosshairMarkerRadius:        5,
        crosshairMarkerBorderColor:   '#2687B4',
        crosshairMarkerBackgroundColor: '#fff',
        lastValueVisible:             true,
        priceLineVisible:             true,
        priceLineStyle:               LineStyle.Dashed,
        priceLineColor:               'rgba(38,135,180,0.4)',
      });

      chartRef.current  = chart;
      seriesRef.current = lineSeries;

      // Resize observer
      const ro = new ResizeObserver(() => {
        if (containerRef.current && chartRef.current) {
          chartRef.current.resize(containerRef.current.clientWidth, 220);
        }
      });
      ro.observe(containerRef.current);

      // Load market data
      loadData(lineSeries);

      return () => {
        cleanedUp = true;
        ro.disconnect();
        chart.remove();
        chartRef.current  = null;
        seriesRef.current = null;
      };
    }).catch(err => {
      console.error('[VELTRIX] Chart library error:', err);
      setStatus('error');
    });

    return () => {
      cleanedUp = true;
      if (chart) { chart.remove(); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Re-slice when range changes ──────────────────────────────────────────
  useEffect(() => {
    if (!seriesRef.current || !allDataRef.current) return;
    const days = TIME_RANGES.find(r => r.key === range)?.days || 90;
    const sliced = sliceByDays(allDataRef.current, days);
    if (sliced.length > 0) seriesRef.current.setData(sliced);
  }, [range]);

  // ── Fetch data from Alpha Vantage or fall back to illustrative ───────────
  async function loadData(lineSeries) {
    const apiKey = process.env.NEXT_PUBLIC_ALPHAVANTAGE_KEY;

    if (!apiKey) {
      applyData(lineSeries, ILLUSTRATIVE_DATA);
      setStatus('illustrative');
      setLastUpdate('Illustrative data — not live prices');
      return;
    }

    try {
      setStatus('loading');
      const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${SYMBOL}&outputsize=full&apikey=${apiKey}`;
      const res = await fetch(url);
      const raw = await res.json();

      if (raw['Note'] || raw['Information']) {
        // Rate limited
        console.warn('[VELTRIX] Alpha Vantage:', raw['Note'] || raw['Information']);
        applyData(lineSeries, ILLUSTRATIVE_DATA);
        setStatus('illustrative');
        setLastUpdate('Rate limit reached — showing illustrative data');
        return;
      }

      const timeSeries = raw['Time Series (Daily)'];
      if (!timeSeries) {
        applyData(lineSeries, ILLUSTRATIVE_DATA);
        setStatus('illustrative');
        setLastUpdate('Data unavailable — showing illustrative data');
        return;
      }

      const parsed = Object.entries(timeSeries)
        .map(([date, v]) => ({ time: date, value: parseFloat(v['4. close']) }))
        .sort((a, b) => a.time.localeCompare(b.time));

      applyData(lineSeries, parsed);
      const last = parsed[parsed.length - 1];
      setLastPrice(last?.value);
      setLastUpdate(`${last?.time} · ~15 min delay`);
      setStatus('delayed');
    } catch (err) {
      console.error('[VELTRIX] Chart data error:', err.message);
      applyData(lineSeries, ILLUSTRATIVE_DATA);
      setStatus('illustrative');
      setLastUpdate('Live data unavailable — showing illustrative data');
    }
  }

  function applyData(series, data) {
    allDataRef.current = data;
    const days    = TIME_RANGES.find(r => r.key === range)?.days || 90;
    const sliced  = sliceByDays(data, days);
    const toShow  = sliced.length > 0 ? sliced : data.slice(-30);
    series.setData(toShow);
    const last = toShow[toShow.length - 1];
    if (last) setLastPrice(last.value);
    setStatus(prev => prev === 'loading' ? 'illustrative' : prev);
  }

  return (
    <div className="w-full">
      {/* Chart header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-white font-bold text-sm">{SYMBOL}</span>
            <span className="text-white/40 text-xs">· NASDAQ</span>
            {status === 'delayed'      && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded-full font-medium">Delayed</span>}
            {status === 'illustrative' && <span className="text-[10px] bg-white/10 text-white/50 px-1.5 py-0.5 rounded-full font-medium">Illustrative</span>}
            {status === 'loading'      && <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-xs" />}
            {status === 'error'        && <span className="text-[10px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded-full font-medium">Unavailable</span>}
          </div>
          {lastPrice !== null && (
            <p className="text-white text-xl font-bold mt-0.5">
              ${lastPrice.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}
            </p>
          )}
          {lastUpdate && (
            <p className="text-white/30 text-[10px] mt-0.5">{lastUpdate}</p>
          )}
        </div>

        {/* Range buttons */}
        <div className="flex gap-1 flex-shrink-0">
          {TIME_RANGES.map(r => (
            <button key={r.key} onClick={() => setRange(r.key)}
              className={`text-[10px] font-semibold px-2 py-1 rounded-lg transition-colors ${
                range === r.key ? 'bg-[#2687B4] text-white' : 'text-white/40 hover:text-white hover:bg-white/8'
              }`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart container */}
      <div
        ref={containerRef}
        className="w-full rounded-xl overflow-hidden"
        style={{ minHeight: 220, background: 'transparent' }}
      >
        {status === 'loading' && (
          <div className="flex items-center justify-center h-[220px]">
            <div className="text-center space-y-2">
              <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-xl" />
              <p className="text-white/40 text-xs">Loading chart…</p>
            </div>
          </div>
        )}
        {status === 'error' && (
          <div className="flex items-center justify-center h-[220px]">
            <p className="text-white/40 text-xs">Chart unavailable</p>
          </div>
        )}
      </div>

      {/* Disclosure */}
      {status === 'illustrative' && (
        <p className="text-white/25 text-[9px] mt-1.5 text-center">
          Illustrative only — not real market data · Add NEXT_PUBLIC_ALPHAVANTAGE_KEY for live prices
        </p>
      )}
      {status === 'delayed' && (
        <p className="text-white/25 text-[9px] mt-1.5 text-center">
          Provided by Alpha Vantage · Delayed ~15 min · Not investment advice
        </p>
      )}
    </div>
  );
}
