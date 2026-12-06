'use client';

import { useState, useEffect, useCallback } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$' };
function fmt(minor, code) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[code] || code + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}
function formatDate(ts) {
  return new Date(ts).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

const STATUS_FILTERS = ['All','Pending','Posted','Rejected'];

export default function AdjustmentHistoryPage() {
  const [adjustments, setAdjustments]   = useState([]);
  const [loading,     setLoading]       = useState(true);
  const [statusFilter,setStatusFilter]  = useState('All');
  const [search,      setSearch]        = useState('');
  const [selected,    setSelected]      = useState(null);

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  useEffect(() => {
    async function load() {
      const tok = await getToken();
      if (!tok) { setLoading(false); return; }
      const r = await fetch('/api/admin/balance?action=history&limit=200', { headers: { Authorization: `Bearer ${tok}` } });
      const d = await r.json();
      setAdjustments(d.adjustments || []);
      setLoading(false);
    }
    load();
  }, [getToken]);

  const filtered = adjustments.filter(a => {
    if (statusFilter !== 'All' && a.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (!search.trim()) return true;
    return (
      a.reference?.toLowerCase().includes(search.toLowerCase()) ||
      a.financial_accounts?.account_number?.toLowerCase().includes(search.toLowerCase()) ||
      a.financial_accounts?.account_holder?.toLowerCase().includes(search.toLowerCase()) ||
      a.reason?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const totals = {
    credited: adjustments.filter(a => a.operation === 'credit' && a.status === 'posted').reduce((s, a) => s + a.amount_minor, 0),
    debited:  adjustments.filter(a => a.operation === 'debit'  && a.status === 'posted').reduce((s, a) => s + a.amount_minor, 0),
    pending:  adjustments.filter(a => a.status === 'pending').length,
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#071D36]">Adjustment History</h1>
          <p className="text-sm text-[#52657A]">All balance adjustments and their audit trail.</p>
        </div>
        <Link href="/admin/balance"
          className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors flex-shrink-0">
          <i className="fa-solid fa-plus text-xs" /> New Adjustment
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label:'Total Credited (posted)', value: fmt(totals.credited, 'GBP'), icon:'fa-solid fa-circle-plus', color:'text-green-600' },
          { label:'Total Debited (posted)',  value: fmt(totals.debited, 'GBP'),  icon:'fa-solid fa-circle-minus', color:'text-red-600' },
          { label:'Pending Approval',        value: totals.pending,              icon:'fa-solid fa-clock',         color:'text-amber-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-[#e4e9f0] p-4 flex items-center gap-3">
            <i className={`${s.icon} ${s.color} text-xl flex-shrink-0`} />
            <div>
              <p className="text-xs text-[#52657A]">{s.label}</p>
              <p className="text-lg font-bold text-[#071D36]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-5 flex-col lg:flex-row" style={{ maxHeight:'calc(100vh - 320px)' }}>
        {/* List */}
        <div className="flex-1 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#f0f3f8] space-y-2">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search reference, account, reason…"
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] text-[#071D36] placeholder-[#a0aab4]" />
            </div>
            <div className="flex gap-1">
              {STATUS_FILTERS.map(f => (
                <button key={f} onClick={() => setStatusFilter(f)}
                  className={`px-3 py-1 rounded-lg text-[10px] font-medium transition-all ${statusFilter===f ? 'bg-[#071D36] text-white' : 'text-[#52657A] hover:bg-[#F0F3F8]'}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#f0f3f8]">
            {loading ? [...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3.5 animate-pulse">
                <div className="w-8 h-8 rounded-full bg-[#F0F3F8] flex-shrink-0" />
                <div className="flex-1 space-y-1.5"><div className="h-3.5 bg-[#F0F3F8] rounded w-2/3" /><div className="h-2.5 bg-[#F0F3F8] rounded w-1/2" /></div>
              </div>
            )) : filtered.length === 0 ? (
              <div className="text-center py-10 text-xs text-[#52657A]">No adjustments found.</div>
            ) : filtered.map(a => (
              <button key={a.id} onClick={() => setSelected(a)}
                className={`w-full text-left flex items-start gap-3 px-4 py-3.5 hover:bg-[#FAFCFF] transition-colors ${selected?.id===a.id ? 'bg-[#DCECF7] border-l-2 border-l-[#2687B4]' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${a.operation==='credit' ? 'bg-green-50' : 'bg-red-50'}`}>
                  <i className={`fa-solid text-xs ${a.operation==='credit' ? 'fa-plus text-green-600' : 'fa-minus text-red-600'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <p className="text-xs font-semibold text-[#071D36] truncate">
                      {a.financial_accounts?.account_holder || 'Customer'}
                    </p>
                    <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${
                      a.status==='posted' ? 'bg-green-50 text-green-700 border-green-200' :
                      a.status==='pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]'
                    }`}>{a.status}</span>
                  </div>
                  <p className="text-[10px] text-[#52657A]">{a.reference} · {a.financial_accounts?.account_number}</p>
                  <p className={`text-xs font-bold ${a.operation==='credit' ? 'text-green-600' : 'text-red-600'}`}>
                    {a.operation==='credit' ? '+' : '-'}{fmt(a.amount_minor, a.currency_code)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-full lg:w-80 bg-white rounded-2xl border border-[#e4e9f0] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#f0f3f8]">
              <p className="font-semibold text-[#071D36] text-sm">Adjustment Detail</p>
              <button onClick={() => setSelected(null)} className="text-[#52657A] hover:text-[#071D36] text-sm">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {[
                { label:'Reference',      value: selected.reference },
                { label:'Customer',       value: selected.financial_accounts?.account_holder || '—' },
                { label:'Account No.',    value: selected.financial_accounts?.account_number || selected.financial_accounts?.account_reference || '—' },
                { label:'Operation',      value: selected.operation === 'credit' ? 'Credit (+)' : 'Debit (−)' },
                { label:'Amount',         value: fmt(selected.amount_minor, selected.currency_code) },
                { label:'Previous Balance', value: fmt(selected.metadata?.prevBalance, selected.currency_code) },
                { label:'New Balance',    value: fmt(selected.metadata?.newBalance, selected.currency_code) },
                { label:'Reason',         value: selected.reason },
                { label:'Status',         value: selected.status.charAt(0).toUpperCase() + selected.status.slice(1) },
                { label:'Requested By',   value: selected.requester?.email || '—' },
                { label:'Approved By',    value: selected.approver?.email  || '—' },
                { label:'Date',           value: formatDate(selected.created_at) },
                ...(selected.posted_at ? [{ label:'Posted At', value: formatDate(selected.posted_at) }] : []),
                ...(selected.metadata?.adminRef ? [{ label:'Admin Ref', value: selected.metadata.adminRef }] : []),
              ].map(({ label, value }) => (
                <div key={label} className="flex items-start justify-between gap-3 py-1.5 border-b border-[#f0f3f8] last:border-0">
                  <span className="text-[#52657A] flex-shrink-0">{label}</span>
                  <span className="font-semibold text-[#071D36] text-right break-all">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
