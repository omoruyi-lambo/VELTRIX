'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

function mask(value) {
  if (!value) return '—';
  const compact = String(value).replace(/\s/g, '');
  return `•••• ${compact.slice(-4)}`;
}

export default function AdminBeneficiariesPage() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async (q = '') => {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase.auth.getSession();
    const response = await fetch(`/api/admin/beneficiaries?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${data?.session?.access_token || ''}` } });
    const result = await response.json();
    if (!response.ok) setError(result.error || 'Unable to load beneficiary records.');
    else setRows(result.beneficiaries || []);
    setLoading(false);
  }, []);
  // Initial data load is asynchronous; updates occur only after the API response.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-7xl space-y-5">
      <header><p className="text-xs font-semibold uppercase tracking-widest text-[#3B82A0]">Banking operations</p><h1 className="mt-1 text-2xl font-bold text-[#14283D]">Beneficiaries</h1><p className="mt-1 text-sm text-[#52657A]">Customer-saved recipient records. Account identifiers are masked.</p></header>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white">
        <div className="border-b border-[#EDF0F5] p-4"><input value={query} onChange={event => { setQuery(event.target.value); load(event.target.value); }} placeholder="Search recipient, bank or customer email" className="w-full rounded-xl border border-[#DCE3EC] px-4 py-3 text-sm outline-none focus:border-[#3B82A0]" /></div>
        {loading ? <p className="p-8 text-center text-sm text-[#52657A]">Loading beneficiary records…</p> : rows.length === 0 ? <p className="p-10 text-center text-sm text-[#52657A]">No beneficiaries found.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left"><thead className="bg-[#F5F7FA] text-[11px] uppercase text-[#52657A]"><tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Recipient</th><th className="px-5 py-3">Bank</th><th className="px-5 py-3">Account reference</th><th className="px-5 py-3">Destination</th><th className="px-5 py-3">Status</th></tr></thead><tbody className="divide-y divide-[#EDF0F5]">{rows.map(item => <tr key={item.id} className="text-sm"><td className="px-5 py-4 text-[#263B50]">{item.customerEmail || item.user_id}</td><td className="px-5 py-4"><p className="font-semibold text-[#14283D]">{item.nickname}</p><p className="text-xs text-[#52657A]">{item.recipient_name}</p></td><td className="px-5 py-4 text-[#263B50]">{item.bank_name || '—'}</td><td className="px-5 py-4 font-mono text-xs text-[#52657A]">{mask(item.iban || item.account_number)}</td><td className="px-5 py-4 text-[#263B50]">{item.country_code || '—'} · {item.currency_code}</td><td className="px-5 py-4"><span className="rounded-full border border-[#DCE3EC] bg-[#F5F7FA] px-2.5 py-1 text-xs capitalize text-[#263B50]">{item.is_active ? 'Active' : 'Removed'}</span></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
