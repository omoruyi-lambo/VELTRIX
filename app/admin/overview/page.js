'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const symbol = { GBP:'£', USD:'$', EUR:'€', JPY:'¥', INR:'₹', BRL:'R$' };
const formatMinor = (minor, currency) => {
  if (minor == null) return '—';
  const places = currency === 'JPY' ? 0 : 2;
  return `${symbol[currency] || `${currency} `}${(minor / (10 ** places)).toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places })}`;
};

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); setError('Authentication service unavailable.'); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    const response = await fetch('/api/admin/overview', { headers: { Authorization: `Bearer ${token}` } });
    const result = await response.json();
    if (!response.ok) setError(result.error || 'Unable to load admin overview.');
    else setData(result);
    setLoading(false);
  }, []);

  // Populate the overview from the authenticated admin metrics endpoint.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">{[...Array(8)].map((_, i) => <div key={i} className="h-28 rounded-2xl border border-[#E4E9F0] bg-white" />)}</div>;
  if (error) return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div>;

  const totals = data?.totals || {};
  const cards = [
    { label:'Registered customers', value:totals.registeredCustomers ?? 0, icon:'fa-solid fa-users', href:'/admin/accounts' },
    { label:'Active accounts', value:totals.activeAccounts ?? 0, icon:'fa-solid fa-user-check', href:'/admin/accounts' },
    { label:'Total accounts', value:totals.totalAccounts ?? 0, icon:'fa-solid fa-wallet', href:'/admin/verification' },
    { label:'Pending transfers', value:totals.pendingTransfers ?? 0, icon:'fa-solid fa-clock', href:'/admin/transfers' },
    { label:'Completed transfers', value:totals.completedTransfers ?? 0, icon:'fa-solid fa-circle-check', href:'/admin/transfers' },
    { label:'All transfers', value:totals.totalTransferActivity ?? 0, icon:'fa-solid fa-arrow-right-arrow-left', href:'/admin/transfers' },
    { label:'Pending support', value:totals.pendingSupport ?? 0, icon:'fa-solid fa-headset', href:'/admin/support' },
  ];

  return (
    <div className="space-y-6 max-w-7xl">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#3B82A0]">Operations overview</p>
        <h1 className="mt-1 text-2xl font-bold text-[#14283D]">SORELO administration</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(card => (
          <Link key={card.label} href={card.href} className="rounded-2xl border border-[#E4E9F0] bg-white p-5 transition-colors hover:border-[#B8D8EF]">
            <div className="flex items-start justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F7FA] text-[#3B82A0]"><i className={`${card.icon} text-sm`} /></div>
              <i className="fa-solid fa-arrow-right text-xs text-[#A0AAB4]" />
            </div>
            <p className="mt-5 text-2xl font-bold text-[#14283D]">{card.value}</p>
            <p className="mt-1 text-xs font-medium text-[#52657A]">{card.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E4E9F0] bg-white overflow-hidden">
          <div className="border-b border-[#EDF0F5] px-5 py-4"><h2 className="text-sm font-bold text-[#14283D]">Simulated available balances</h2><p className="mt-1 text-xs text-[#52657A]">Grouped by currency; currencies are not combined.</p></div>
          {Object.entries(totals.balancesByCurrency || {}).length === 0 ? <p className="px-5 py-8 text-sm text-[#52657A]">No balance records found.</p> : <div className="divide-y divide-[#EDF0F5]">{Object.entries(totals.balancesByCurrency).sort(([a],[b]) => a.localeCompare(b)).map(([currency, minor]) => <div key={currency} className="flex items-center justify-between px-5 py-3.5"><span className="text-sm font-semibold text-[#263B50]">{currency}</span><span className="text-sm font-bold text-[#14283D]">{formatMinor(minor, currency)}</span></div>)}</div>}
        </section>
        <section className="rounded-2xl border border-[#E4E9F0] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EDF0F5] px-5 py-4"><div><h2 className="text-sm font-bold text-[#14283D]">Recent registrations</h2><p className="mt-1 text-xs text-[#52657A]">Latest Supabase Auth users</p></div><Link href="/admin/accounts" className="text-xs font-semibold text-[#3B82A0]">Customers</Link></div>
          {!data?.recentRegistrations?.length ? <p className="px-5 py-8 text-sm text-[#52657A]">No registrations found.</p> : <div className="divide-y divide-[#EDF0F5]">{data.recentRegistrations.map(customer => <div key={customer.id} className="flex items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#14283D]">{customer.name}</p><p className="truncate text-xs text-[#52657A]">{customer.email}</p></div><time className="whitespace-nowrap text-xs text-[#52657A]">{customer.registeredAt ? new Date(customer.registeredAt).toLocaleDateString('en-GB') : '—'}</time></div>)}</div>}
        </section>
      </div>

      <div className="rounded-2xl border border-[#E4E9F0] bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EDF0F5] px-5 py-4">
          <div><h2 className="text-sm font-bold text-[#14283D]">Recent transfer activity</h2><p className="text-xs text-[#52657A]">Latest database-backed transfers</p></div>
          <Link href="/admin/transfers" className="text-xs font-semibold text-[#3B82A0]">View all</Link>
        </div>
        {!data?.recentTransfers?.length ? (
          <div className="px-5 py-12 text-center text-sm text-[#52657A]">No transfer activity found.</div>
        ) : (
          <div className="divide-y divide-[#EDF0F5]">
            {data.recentTransfers.slice(0, 8).map(transaction => (
              <div key={transaction.id} className="grid grid-cols-[1fr_auto] gap-4 px-5 py-4">
                <div className="min-w-0"><p className="truncate text-sm font-semibold text-[#14283D]">{transaction.reference}</p><p className="mt-1 text-xs capitalize text-[#52657A]">{transaction.transfer_type} · {transaction.status?.replaceAll('_', ' ')}</p></div>
                <div className="text-right"><p className="text-sm font-bold text-[#14283D]">{formatMinor(transaction.total_debit_minor, transaction.sender_currency)}</p><p className="mt-1 text-xs text-[#52657A]">{transaction.initiated_at ? new Date(transaction.initiated_at).toLocaleDateString('en-GB') : '—'}</p></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
