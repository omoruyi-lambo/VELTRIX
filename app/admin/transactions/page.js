'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const currencySymbol = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$', JPY:'¥', INR:'₹', BRL:'R$' };
const formatMoney = (minor, currency) => `${currencySymbol[currency] || `${currency} `}${(Number(minor || 0) / (currency === 'JPY' ? 1 : 100)).toLocaleString('en-GB', { minimumFractionDigits: currency === 'JPY' ? 0 : 2, maximumFractionDigits: currency === 'JPY' ? 0 : 2 })}`;

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    const response = await fetch('/api/admin/transactions?limit=500', { headers: { Authorization: `Bearer ${data?.session?.access_token || ''}` } });
    const result = await response.json();
    if (!response.ok) setError(result.error || 'Unable to load transaction records.');
    else setTransactions(result.transactions || []);
    setLoading(false);
  }, []);

  // Initial data load is asynchronous; updates occur only after the API response.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);
  const filtered = transactions.filter(row => {
    if (status !== 'all' && row.status !== status) return false;
    return !query.trim() || `${row.reference} ${row.customer} ${row.accountNumber || ''} ${row.description || ''}`.toLowerCase().includes(query.toLowerCase());
  });

  return (
    <div className="max-w-7xl space-y-5">
      <header><p className="text-xs font-semibold uppercase tracking-widest text-[#3B82A0]">Banking operations</p><h1 className="mt-1 text-2xl font-bold text-[#14283D]">Transactions</h1><p className="mt-1 text-sm text-[#52657A]">Transfers and posted account adjustments from the current transaction records.</p></header>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white">
        <div className="grid gap-3 border-b border-[#EDF0F5] p-4 sm:grid-cols-[1fr_180px]"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search reference, customer or account" className="w-full rounded-xl border border-[#DCE3EC] px-4 py-3 text-sm outline-none focus:border-[#3B82A0]" /><select value={status} onChange={event => setStatus(event.target.value)} className="rounded-xl border border-[#DCE3EC] px-3 py-3 text-sm"><option value="all">All statuses</option>{['completed','posted','pending','processing','failed','reversed','cancelled'].map(value => <option key={value} value={value}>{value}</option>)}</select></div>
        {loading ? <p className="p-8 text-center text-sm text-[#52657A]">Loading transaction records…</p> : filtered.length === 0 ? <p className="p-10 text-center text-sm text-[#52657A]">No matching transactions.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead className="bg-[#F5F7FA] text-[11px] uppercase text-[#52657A]"><tr><th className="px-5 py-3">Reference / Customer</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Mode</th></tr></thead><tbody className="divide-y divide-[#EDF0F5]">{filtered.map(row => <tr key={`${row.source}:${row.id}`} className="text-sm"><td className="px-5 py-4"><p className="font-semibold text-[#14283D]">{row.reference}</p><p className="mt-1 text-xs text-[#52657A]">{row.customer}{row.accountNumber ? ` · ${row.accountNumber}` : ''}</p></td><td className="px-5 py-4 capitalize text-[#263B50]">{row.type}</td><td className="px-5 py-4 font-semibold text-[#14283D]">{formatMoney(row.amountMinor,row.currency)}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-[#52657A]">{row.createdAt ? new Date(row.createdAt).toLocaleString('en-GB') : '—'}</td><td className="px-5 py-4 capitalize text-[#263B50]">{row.status}</td><td className="px-5 py-4">{row.isSimulation ? <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">Simulation</span> : <span className="text-xs text-[#52657A]">Provider</span>}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
