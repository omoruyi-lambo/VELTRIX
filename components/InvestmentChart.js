'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * InvestmentChart — TradingView Lightweight Charts
 *
 * Data source: Alpha Vantage free tier (TIME_SERIES_DAILY, MSFT as default).
 * Requires: NEXT_PUBLIC_ALPHAVANTAGE_KEY in .env.local
 *
 * If no key is configured, renders a clearly-labelled illustrative chart
 * using static historical-style data. Never presents fabricated data as live.
 *
 * Data is delayed 15–20 minutes on the free tier — clearly disclosed.
 */

const SYMBOL    = 'MSFT';
const AV_SYMBOL = 'MSFT';

const TIME_RANGES = [
  { key: '1W', label: '1W', days: 7 },
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: '1Y', label: '1Y', days: 365 },
];

// Static illustrative data — clearly NOT live prices.
// Used only when no API key is configured.
const ILLUSTRATIVE_DATA = (() => {
  const base  = 380;
  const start = new Date('2024-01-02');
  const data  = [];
  let price   = base;
  for (let i = 0; i < 90; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue; // skip weekends
    price += (Math.random() - 0.47) * 4;
    price  = Math.max(320, Math.min(480, price));
    data.push({ time: d.toISOString().slice(0, 10), value: parseFloat(price.toFixed(2)) });
  }
  return data;
})();

export default function InvestmentChart() {
  const containerRef = useRef(null);
  const chartRef     = useRef(null);
  const seriesRef    = useRef(null);
  const [range,      setRange]      = useState('3M');
  const [status,     setStatus]     = useState('loading'); // loading | live | delayed | illustrative | error
  const [lastPrice,  setLastPrice]  = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [errorMsg,   setErrorMsg]   = useState('');

  // Load chart library dynamically (client-side only)
  useEffect(() => {
    if (!containerRef.current) return;

    import('lightweight-charts').then(({ createChart, ColorType, LineStyle }) => {
      if (!containerRef.current) return;

      const chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: 'transparent' },
          textColor:  'rgba(255,255,255,0.5)',
        },
        grid: {
          vertLines: { color: 'rgba(255,255,255,0.05)' },
          horzLines: { color: 'rgba(255,255,255,0.05)' },
        },
        rightPriceScale: {
          borderColor: 'rgba(255,255,255,0.1)',
        },
        timeScale: {
          borderColor:      'rgba(255,255,255,0.1)',
          timeVisible:      true,
          secondsVisible:   false,
        },
        crosshair: {
          vertLine: { color: '#2687B4', labelBackgroundColor: '#2687B4' },
          horzLine: { color: '#2687B4', labelBackgroundColor: '#2687B4' },
        },
        width:  containerRef.current.clientWidth,
        height: 220,
      });

      const lineSeries = chart.addLineSeries({
        color:       '#2687B4',
        lineWidth:   2,
        crosshairMarkerVisible: true,
        crosshairMarkerRadius:  5,
        crosshairMarkerBorderColor: '#2687B4',
        crosshairMarkerBackgroundColor: '#fff',
        lastValueVisible: true,
        priceLineVisible: true,
        priceLineStyle: LineStyle.Dashed,
        priceLineColor: 'rgba(38,135,180,0.4)',
      });

      chartRef.current  = chart;
      seriesRef.current = lineSeries;

      // Resize observer
      const ro = new ResizeObserver(() => {
        if (containerRef.current) chart.resize(containerRef.current.clientWidth, 220);
      });
      ro.observe(containerRef.current);

      // Load data
      fetchData(lineSeries);

      return () => {
        ro.disconnect();
        chart.remove();
      };
    }).catch(err => {
      console.error('[VELTRIX] Chart library error:', err);
      setStatus('error');
      setErrorMsg('Chart library failed to load.');
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-filter data when range changes
  useEffect(() => {
    if (!seriesRef.current) return;
    // Trigger re-fetch or re-filter
    // For now we just re-slice the cached data
    const cached = window.__veltrixChartData;
    if (cached) applyRange(seriesRef.current, cached, range);
  }, [range]);

  async function fetchData(lineSeries) {
    const apiKey = process.env.NEXT_PUBLIC_ALPHAVANTAGE_KEY;

    if (!apiKey) {
      // No key — use illustrative data with clear label
      applyRange(lineSeries, ILLUSTRATIVE_DATA, range);
      const last = ILLUSTRATIVE_DATA[ILLUSTRATIVE_DATA.length - 1];
      setLastPrice(last?.value);
      setLastUpdate('Illustrative data — not live prices');
      setStatus('illustrative');
      return;
    }

    try {
      setStatus('loading');
      const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${AV_SYMBOL}&outputsize=full&apikey=${apiKey}`;
      const res = await fetch(url);
      const raw = await res.json();

      if (raw['Note'] || raw['Information']) {
        // Rate limit hit
        console.warn('[VELTRIX] Alpha Vantage rate limit or info message:', raw['Note'] || raw['Information']);
        applyRange(lineSeries, ILLUSTRATIVE_DATA, range);
        setLastPrice(ILLUSTRATIVE_DATA[ILLUSTRATIVE_DATA.length - 1]?.value);
        setLastUpdate('Data unavailable — rate limit reached. Showing illustrative data.');
        setStatus('illustrative');
        return;
      }

      const timeSeries = raw['Time Series (Daily)'];
      if (!timeSeries) {
        applyRange(lineSeries, ILLUSTRATIVE_DATA, range);
        setStatus('illustrative');
        setLastUpdate('Market data unavailable. Showing illustrative data.');
        return;
      }

      const parsed = Object.entries(timeSeries)
        .map(([date, v]) => ({ time: date, value: parseFloat(v['4. close']) }))
        .sort((a, b) => a.time.localeCompare(b.time));

      window.__veltrixChartData = parsed;
      applyRange(lineSeries, parsed, range);

      const last = parsed[parsed.length - 1];
      setLastPrice(last?.value);
      setLastUpdate(`${last?.time} · Delayed ~15 min`);
      setStatus('delayed');
    } catch (err) {
      console.error('[VELTRIX] Chart data fetch error:', err);
      applyRange(lineSeries, ILLUSTRATIVE_DATA, range);
      setLastPrice(ILLUSTRATIVE_DATA[ILLUSTRATIVE_DATA.length - 1]?.value);
      setLastUpdate('Live data unavailable. Showing illustrative data.');
      setStatus('illustrative');
    }
  }

  function applyRange(series, data, rangeKey) {
    const days  = TIME_RANGES.find(r => r.key === rangeKey)?.days || 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const filtered  = data.filter(d => d.time >= cutoffStr);
    if (filtered.length > 0) series.setData(filtered);
  }

  const priceColor = lastPrice ? '#2687B4' : 'rgba(255,255,255,0.4)';

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-white font-bold text-sm">{SYMBOL}</span>
            <span className="text-white/40 text-xs">· NASDAQ</span>
            {status === 'delayed'      && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded-full font-medium">Delayed</span>}
            {status === 'illustrative' && <span className="text-[10px] bg-white/10 text-white/50 px-1.5 py-0.5 rounded-full font-medium">Illustrative</span>}
            {status === 'loading'      && <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-[10px]" />}
          </div>
          {lastPrice && (
            <p className="text-white text-xl font-bold mt-0.5">
              ${lastPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          )}
          {lastUpdate && (
            <p className="text-white/30 text-[10px] mt-0.5">{lastUpdate}</p>
          )}
        </div>

        {/* Range selector */}
        <div className="flex gap-1">
          {TIME_RANGES.map(r => (
            <button key={r.key} onClick={() => setRange(r.key)}
              className={`text-[10px] font-semibold px-2 py-1 rounded-lg transition-colors ${
                range === r.key
                  ? 'bg-[#2687B4] text-white'
                  : 'text-white/40 hover:text-white hover:bg-white/8'
              }`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart container */}
      <div ref={containerRef} className="w-full rounded-xl overflow-hidden" style={{ minHeight: 220 }}>
        {status === 'loading' && (
          <div className="flex items-center justify-center h-[220px] bg-white/5 rounded-xl">
            <div className="text-center space-y-2">
              <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-xl" />
              <p className="text-white/40 text-xs">Loading chart…</p>
            </div>
          </div>
        )}
      </div>

      {status === 'illustrative' && (
        <p className="text-white/25 text-[9px] mt-2 text-center">
          Illustrative chart — not real market data. Add NEXT_PUBLIC_ALPHAVANTAGE_KEY for live prices.
        </p>
      )}
      {status === 'delayed' && (
        <p className="text-white/25 text-[9px] mt-2 text-center">
          Market data provided by Alpha Vantage · Delayed ~15 min · Not investment advice
        </p>
      )}
    </div>
  );
}
