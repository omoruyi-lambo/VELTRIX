'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import { SUPPORTED_CURRENCIES, CURRENCY_CONFIG } from '@/lib/currencies';

function formatAmount(value, currency) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(Number(value || 0));
}

export default function ExchangeRatesPage() {
  const [from, setFrom] = useState('GBP');
  const [to, setTo] = useState('USD');
  const [amount, setAmount] = useState('100');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const parsed = Number(amount);
    const timer = setTimeout(async () => {
      if (!Number.isFinite(parsed) || parsed <= 0) { setQuote(null); return; }
      setLoading(true); setError('');
      try {
        const response = await fetch(`/api/transfers/fx?from=${from}&to=${to}&amount=${Math.round(parsed * 100)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Rate unavailable.');
        setQuote(data);
      } catch (quoteError) { setQuote(null); setError(quoteError.message); }
      finally { setLoading(false); }
    }, 350);
    return () => clearTimeout(timer);
  }, [amount, from, to]);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader icon="fa-solid fa-arrow-right-arrow-left" title="Exchange rates" subtitle="Reference rates from Frankfurter. These are not guaranteed bank execution rates." breadcrumb={[{ label: 'Exchange rates' }]} />
      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="text-sm font-medium text-[#172536]">Amount<input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" className="mt-1.5 w-full rounded-xl border border-[#dce3ec] px-4 py-3" /></label>
          <label className="text-sm font-medium text-[#172536]">From<select value={from} onChange={e => setFrom(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[#dce3ec] px-4 py-3">{SUPPORTED_CURRENCIES.map(code => <option key={code} value={code}>{code} — {CURRENCY_CONFIG[code].name}</option>)}</select></label>
          <label className="text-sm font-medium text-[#172536]">To<select value={to} onChange={e => setTo(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[#dce3ec] px-4 py-3">{SUPPORTED_CURRENCIES.map(code => <option key={code} value={code}>{code} — {CURRENCY_CONFIG[code].name}</option>)}</select></label>
        </div>
        {loading && <p className="text-sm text-[#52657A]">Retrieving the latest reference rate…</p>}
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {quote && !loading && <div className="rounded-2xl bg-[#F5F7FA] p-5 space-y-3">
          <div className="flex items-end justify-between gap-4"><div><p className="text-xs text-[#52657A]">Estimated converted amount</p><p className="text-3xl font-bold text-[#14283D]">{formatAmount(quote.creditMinor / 100, to)}</p></div><p className="text-sm text-[#52657A]">{quote.rate} {to} per {from}</p></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#52657A]"><p>Source: <strong className="text-[#172536]">{quote.provider}</strong></p><p>Published: <strong className="text-[#172536]">{quote.publicationDate || 'Same currency'}</strong></p><p>Retrieved: <strong className="text-[#172536]">{new Date(quote.retrievedAt).toLocaleString('en-GB')}</strong></p></div>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">Reference rate only. The final rate and fee are captured at transfer confirmation and do not represent a guaranteed bank settlement rate.</p>
        </div>}
      </div>
    </div>
  );
}
