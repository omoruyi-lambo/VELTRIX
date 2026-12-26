'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const STATUS_FILTERS = ['All','Pending','Review Required','Processing','Completed','Failed','Cancelled','Rejected','Reversed'];
const TYPE_FILTERS   = ['All','Internal','External','International'];
const SIM_NOTICE     = 'SORELO: All transfers shown are simulated. No real funds were moved.';
const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$' };

function formatMinor(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}

function formatDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

function statusBadge(status) {
  const map = {
    completed:  'bg-green-50 text-green-700 border-green-200',
    pending:    'bg-amber-50 text-amber-700 border-amber-200',
    review_required: 'bg-orange-50 text-orange-700 border-orange-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    failed:     'bg-red-50 text-red-700 border-red-200',
    cancelled:  'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]',
    reversed:   'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[status] || 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';
}

function statusLabel(status) {
  return status === 'completed' ? 'successful' : String(status || '').replaceAll('_', ' ');
}

function maskAccount(value) {
  if (!value) return '—';
  const compact = String(value).replace(/\s/g, '');
  return compact.length <= 4 ? `••••${compact}` : `••••••${compact.slice(-4)}`;
}

export default function AdminTransfersPage() {
  const [transfers,    setTransfers]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [selected,     setSelected]     = useState(null);
  const [statusFilter, setStatusFilter] = useState(() => {
    if (typeof window === 'undefined') return 'All';
    const requestedStatus = new URLSearchParams(window.location.search).get('status');
    return requestedStatus?.toLowerCase() === 'pending' ? 'Pending' : 'All';
  });
  const [typeFilter,   setTypeFilter]   = useState('All');
  const [search,       setSearch]       = useState('');
  const [countryFilter, setCountryFilter] = useState('All');
  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [bankFilter, setBankFilter] = useState('');
  const [reversing,    setReversing]    = useState(false);
  const [reverseNote,  setReverseNote]  = useState('');
  const [adminNote,    setAdminNote]    = useState('');
  const [savingNote,   setSavingNote]   = useState(false);
  const [token,        setToken]        = useState('');
  const [controls, setControls] = useState(null);
  const [savingControls, setSavingControls] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewReason, setReviewReason] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const transferListRef = useRef(null);

  const getToken = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return '';
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || '';
  }, []);

  const loadTransfers = useCallback(async () => {
    const tok = await getToken();
    const response = await fetch('/api/admin/transfers', { headers: { Authorization: `Bearer ${tok}` } });
    const result = await response.json();
    setTransfers(response.ok ? (result.transfers || []) : []);
    setLoading(false);
  }, [getToken]);

  const loadControls = useCallback(async () => {
    const tok = await getToken();
    const response = await fetch('/api/admin/transfer-controls', { headers: { Authorization: `Bearer ${tok}` } });
    const result = await response.json();
    if (response.ok) setControls(result.controls || null);
  }, [getToken]);

  useEffect(() => {
    const initialLoad = setTimeout(() => loadTransfers(), 0);
    getToken().then(setToken);
    const controlsLoad = setTimeout(() => loadControls(), 0);
    const refresh = setInterval(() => loadTransfers(), 15000);
    return () => { clearTimeout(initialLoad); clearTimeout(controlsLoad); clearInterval(refresh); };
  }, [loadTransfers, getToken, loadControls]);

  const saveControls = async () => {
    if (!controls) return;
    setSavingControls(true);
    try {
      const currentToken = await getToken();
      const response = await fetch('/api/admin/transfer-controls', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ ...controls, customer_facing_reason: controls.customer_facing_reason || controls.customer_reason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to save controls');
      setControls(result.controls);
    } catch (error) { alert(error.message); } finally { setSavingControls(false); }
  };

  const reviewPending = async (status) => {
    if (!selected || !reviewReason.trim()) return;
    setReviewing(true);
    try {
      const currentToken = await getToken();
      const response = await fetch(`/api/admin/transfers/${selected.id}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ status, reason: reviewReason.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update pending transfer');
      setReviewReason(''); setSelected(null); await loadTransfers();
    } catch (error) { alert(error.message); } finally { setReviewing(false); }
  };

  const updateTransferStatus = async (status) => {
    if (!selected || !reviewReason.trim()) return;
    setStatusUpdating(true);
    try {
      const currentToken = await getToken();
      const response = await fetch(`/api/admin/transfers/${selected.id}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${currentToken}` },
        body: JSON.stringify({ status, reason: reviewReason.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update transfer status');
      setSelected(result.transfer || { ...selected, status });
      setReviewReason('');
      await loadTransfers();
    } catch (error) { alert(error.message); } finally { setStatusUpdating(false); }
  };

  const handleReverse = async () => {
    if (!selected || !reverseNote.trim()) return;
    setReversing(true);
    try {
      const res  = await fetch('/api/admin/transfers/reverse', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ transferId: selected.id, reason: reverseNote }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setReverseNote('');
      setSelected(null);
      await loadTransfers();
    } catch (err) {
      alert(err.message);
    } finally {
      setReversing(false);
    }
  };

  const handleSaveNote = async () => {
    if (!selected || !adminNote.trim()) return;
    setSavingNote(true);
    try {
      const response = await fetch('/api/admin/transfers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ transferId: selected.id, adminNote: adminNote.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to save note');
      setSelected(prev => ({ ...prev, admin_note: adminNote.trim() }));
      await loadTransfers();
    } catch (error) {
      alert(error.message);
    } finally {
      setSavingNote(false);
      setAdminNote('');
    }
  };

  const filtered = transfers.filter(t => {
    if (statusFilter === 'Pending' && !['pending', 'review_required'].includes(t.status.toLowerCase())) return false;
    if (statusFilter !== 'All' && statusFilter !== 'Pending' && t.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (typeFilter !== 'All' && t.transfer_type !== typeFilter.toLowerCase()) return false;
    if (countryFilter !== 'All' && (t.recipient_bank_country || t.recipient_country) !== countryFilter) return false;
    if (currencyFilter !== 'All' && t.destination_currency !== currencyFilter) return false;
    if (bankFilter.trim() && !t.recipient_bank_name?.toLowerCase().includes(bankFilter.trim().toLowerCase())) return false;
    if (!search.trim()) return true;
    return (
      t.reference?.toLowerCase().includes(search.toLowerCase()) ||
      t.recipient_name?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const totals = {
    volume: transfers.filter(t => t.status === 'completed').reduce((s, t) => s + (t.total_debit_minor || 0), 0),
    count:  transfers.filter(t => t.status === 'completed').length,
    failed: transfers.filter(t => t.status === 'failed').length,
    pending:transfers.filter(t => ['pending', 'review_required'].includes(t.status)).length,
  };

  const openPendingInbox = () => {
    setStatusFilter('Pending');
    setTypeFilter('All');
    setCountryFilter('All');
    setCurrencyFilter('All');
    setBankFilter('');
    setSearch('');
    const firstPending = transfers.find(transfer => ['pending', 'review_required'].includes(transfer.status));
    if (firstPending) {
      setSelected(firstPending);
      setAdminNote(firstPending.admin_note || '');
    }
    requestAnimationFrame(() => transferListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="space-y-5 h-full flex flex-col">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-[#071D36]">Transfer Management</h1>
        <p className="text-sm text-[#52657A]">Simulated transfers for all customers.</p>
      </div>

      {/* Sim notice */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-800">
        <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
        {SIM_NOTICE}
      </div>

      <div className="bg-white rounded-2xl border border-[#e4e9f0] p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-[#071D36]">Transfer Processing Controls</h2>
            <p className="text-xs text-[#52657A] mt-1">Pending mode affects new eligible simulated transfers only.</p>
          </div>
          {controls && <span className={`rounded-full px-3 py-1 text-xs font-bold ${controls.enabled ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}>{controls.enabled ? 'PENDING MODE ON' : 'NORMAL PROCESSING'}</span>}
        </div>
        {controls && <>
          <div className="grid gap-3 md:grid-cols-5">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#172536]"><input type="checkbox" checked={controls.enabled} onChange={e => setControls({ ...controls, enabled: e.target.checked })} /> Enable pending mode</label>
            <label className="text-xs text-[#52657A]">Duration (days)<input type="number" min="1" max="365" value={controls.pending_duration_days} onChange={e => setControls({ ...controls, pending_duration_days: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]" /></label>
            <label className="text-xs text-[#52657A]">External processing (seconds)<input type="number" min="1" max="86400" value={controls.processing_duration_seconds ?? 8} onChange={e => setControls({ ...controls, processing_duration_seconds: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]" /></label>
            <label className="text-xs text-[#52657A]">Affected transfers<select value={controls.transfer_scope} onChange={e => setControls({ ...controls, transfer_scope: e.target.value })} className="mt-1 w-full rounded-lg border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]"><option value="all">All new transfers</option><option value="international">International only</option><option value="external">External only</option><option value="internal">Internal only</option></select></label>
            <button onClick={saveControls} disabled={savingControls} className="self-end rounded-lg bg-[#071D36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingControls ? 'Saving…' : 'Save controls'}</button>
          </div>
          <label className="block text-xs text-[#52657A]">Customer-facing reason<textarea value={controls.customer_facing_reason || controls.customer_reason || ''} onChange={e => setControls({ ...controls, customer_facing_reason: e.target.value, customer_reason: e.target.value })} rows={2} maxLength={500} className="mt-1 w-full rounded-lg border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]" /></label>
        </>}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label:'Total Completed',   value: totals.count,                              icon:'fa-solid fa-circle-check',   color:'text-green-600' },
          { label:'Pending',           value: totals.pending,                            icon:'fa-solid fa-clock',           color:'text-amber-600' },
          { label:'Failed',            value: totals.failed,                             icon:'fa-solid fa-circle-xmark',    color:'text-red-600'   },
          { label:'Total Volume (sim)',value: `${(totals.volume/100).toLocaleString()}`, icon:'fa-solid fa-chart-line',      color:'text-[#2687B4]' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-[#e4e9f0] p-4 flex items-center gap-3">
            <i className={`${s.icon} ${s.color} text-lg`} />
            <div>
              <p className="text-xs text-[#52657A]">{s.label}</p>
              <p className="text-lg font-bold text-[#071D36]">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <a href="/admin/transfers?status=pending" onClick={event => { event.preventDefault(); openPendingInbox(); window.history.pushState({}, '', '/admin/transfers?status=pending'); }} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left hover:bg-amber-100">
        <span><strong className="text-sm text-amber-900">Pending Transfers Inbox</strong><span className="ml-2 text-xs text-amber-700">Review transfers awaiting admin action</span></span>
        <span className="rounded-full bg-amber-600 px-2.5 py-1 text-xs font-bold text-white">{totals.pending}</span>
      </a>

      <div ref={transferListRef} id="admin-transfer-list" className="flex gap-5 flex-1 min-h-0" style={{ maxHeight:'calc(100vh - 320px)' }}>
        {/* List */}
        <div className="w-96 flex-shrink-0 bg-white rounded-2xl border border-[#e4e9f0] flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#f0f3f8] space-y-2">
            <div className="relative">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reference or recipient…"
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] text-[#071D36] placeholder-[#a0aab4]" />
            </div>
            <div className="flex gap-1 overflow-x-auto scrollbar-hide">
              {STATUS_FILTERS.map(f => (
                <button key={f} onClick={() => setStatusFilter(f)}
                  className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-all ${statusFilter===f ? 'bg-[#071D36] text-white' : 'text-[#52657A] hover:bg-[#F0F3F8]'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <select value={countryFilter} onChange={e => setCountryFilter(e.target.value)} className="min-w-0 rounded-lg border border-[#dce3ec] px-2 py-1.5 text-[10px] text-[#52657A] outline-none">
                <option value="All">All countries</option>
                {[...new Set(transfers.map(t => t.recipient_bank_country || t.recipient_country).filter(Boolean))].sort().map(country => <option key={country} value={country}>{country}</option>)}
              </select>
              <select value={currencyFilter} onChange={e => setCurrencyFilter(e.target.value)} className="min-w-0 rounded-lg border border-[#dce3ec] px-2 py-1.5 text-[10px] text-[#52657A] outline-none">
                <option value="All">All currencies</option>
                {[...new Set(transfers.map(t => t.destination_currency).filter(Boolean))].sort().map(currency => <option key={currency} value={currency}>{currency}</option>)}
              </select>
              <input value={bankFilter} onChange={e => setBankFilter(e.target.value)} placeholder="Filter bank" className="min-w-0 rounded-lg border border-[#dce3ec] px-2 py-1.5 text-[10px] text-[#071D36] outline-none" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#f0f3f8]">
            {loading ? (
              [...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3.5 animate-pulse">
                  <div className="w-8 h-8 rounded-full bg-[#F0F3F8] flex-shrink-0" />
                  <div className="flex-1 space-y-1.5"><div className="h-3.5 bg-[#F0F3F8] rounded w-2/3" /><div className="h-2.5 bg-[#F0F3F8] rounded w-1/2" /></div>
                </div>
              ))
            ) : filtered.length === 0 ? (
              <div className="text-center py-10 text-xs text-[#52657A]">No transfers found.</div>
            ) : (
              filtered.map(t => (
                <button key={t.id} onClick={() => { setSelected(t); setAdminNote(t.admin_note || ''); }}
                  className={`w-full text-left flex items-start gap-3 px-4 py-3.5 hover:bg-[#FAFCFF] transition-colors ${selected?.id===t.id ? 'bg-[#DCECF7] border-l-2 border-l-[#2687B4]' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    t.status==='completed' ? 'bg-green-50' : t.status==='failed' ? 'bg-red-50' : 'bg-amber-50'
                  }`}>
                    <i className={`fa-solid text-xs ${
                      t.status==='completed' ? 'fa-check text-green-500' :
                      t.status==='failed'    ? 'fa-xmark text-red-500' :
                      'fa-clock text-amber-500'
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <p className="text-xs font-semibold text-[#071D36] truncate">{t.recipient_name}</p>
                      <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border flex-shrink-0 ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span>
                    </div>
                    <p className="text-[10px] text-[#52657A] truncate">{t.reference}</p>
                    <p className="text-[10px] text-[#2687B4] font-semibold">{formatMinor(t.total_debit_minor, t.sender_currency)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Detail panel */}
        <div className="flex-1 bg-white rounded-2xl border border-[#e4e9f0] overflow-y-auto">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center h-full">
              <div className="text-center space-y-2">
                <i className="fa-solid fa-arrow-right-arrow-left text-[#DCECF7] text-4xl" />
                <p className="text-sm text-[#52657A]">Select a transfer to view details</p>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-lg font-bold text-[#071D36]">{selected.reference}</p>
                  <p className="text-sm text-[#52657A]">{selected.transfer_type} · {formatDate(selected.initiated_at)}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(selected.status)}`}>{statusLabel(selected.status)}</span>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                {[
                  { label:'Recipient',          value: selected.recipient_name },
                  { label:'Bank',               value: selected.recipient_bank_name || '—' },
                  { label:'Account No.',        value: maskAccount(selected.recipient_account_number || selected.recipient_iban) },
                  { label:'Country',            value: selected.recipient_country || '—' },
                  { label:'Amount sent',        value: formatMinor(selected.debit_amount_minor, selected.sender_currency) },
                  { label:'Fee',                value: formatMinor(selected.fee_minor, selected.sender_currency) },
                  { label:'Total deducted',     value: formatMinor(selected.total_debit_minor, selected.sender_currency), bold:true },
                  { label:'Recipient received', value: formatMinor(selected.credit_amount_minor, selected.destination_currency), bold:true },
                  { label:'Rate (demo)',         value: parseFloat(selected.exchange_rate_minor).toFixed(6) },
                  { label:'Description',        value: selected.description || '—' },
                ].map(({ label, value, bold }) => (
                  <div key={label}>
                    <p className="text-xs text-[#52657A]">{label}</p>
                    <p className={`text-sm ${bold ? 'font-bold' : 'font-medium'} text-[#071D36] break-all`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Admin note */}
              {['pending', 'review_required'].includes(selected.status) && (
                <div className="border-t border-[#f0f3f8] pt-5 space-y-3">
                  <p className="text-xs font-semibold text-amber-700">Pending transfer review</p>
                  <div className="grid gap-2 text-xs text-[#52657A] sm:grid-cols-3">
                    <span>Reason: <strong className="text-[#071D36]">{selected.pending_reason || '—'}</strong></span>
                    <span>Started: <strong className="text-[#071D36]">{formatDate(selected.pending_started_at)}</strong></span>
                    <span>Review by: <strong className="text-[#071D36]">{formatDate(selected.pending_review_at)}</strong></span>
                  </div>
                  <textarea value={reviewReason} onChange={e => setReviewReason(e.target.value)} rows={2} placeholder="Reason for completing, rejecting or cancelling (required)" className="w-full rounded-xl border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]" />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => reviewPending('completed')} disabled={!reviewReason.trim() || reviewing} className="rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Complete</button>
                    <button onClick={() => reviewPending('rejected')} disabled={!reviewReason.trim() || reviewing} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Reject and refund</button>
                    <button onClick={() => reviewPending('cancelled')} disabled={!reviewReason.trim() || reviewing} className="rounded-lg border border-[#dce3ec] px-3 py-2 text-xs font-semibold text-[#52657A] disabled:opacity-40">Cancel and refund</button>
                  </div>
                </div>
              )}

              {!['completed', 'reversed', 'rejected', 'cancelled'].includes(selected.status) && (
                <div className="border-t border-[#f0f3f8] pt-5 space-y-3">
                  <p className="text-xs font-semibold text-[#263B50]">Manual status controls</p>
                  <textarea value={reviewReason} onChange={e => setReviewReason(e.target.value)} rows={2} placeholder="Required reason for this status change" className="w-full rounded-xl border border-[#dce3ec] px-3 py-2 text-sm text-[#071D36]" />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => updateTransferStatus('processing')} disabled={!reviewReason.trim() || statusUpdating || selected.status === 'processing'} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Set Processing</button>
                    <button onClick={() => updateTransferStatus('failed')} disabled={!reviewReason.trim() || statusUpdating} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Mark Failed</button>
                  </div>
                </div>
              )}

              {/* Admin note */}
              <div className="border-t border-[#f0f3f8] pt-5 space-y-2">
                <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
                  <i className="fa-solid fa-lock text-amber-500 text-[9px]" /> Internal Note (not visible to customer)
                </p>
                <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} rows={2}
                  placeholder="Add an administrative note…"
                  className="w-full text-xs border border-amber-200 bg-amber-50 rounded-xl px-3.5 py-2.5 outline-none focus:border-amber-400 resize-none text-[#071D36]" />
                <button onClick={handleSaveNote} disabled={!adminNote.trim() || savingNote}
                  className="flex items-center gap-1.5 bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 text-xs font-semibold px-4 py-2 rounded-lg border border-amber-200 transition-colors">
                  {savingNote ? <><i className="fa-solid fa-spinner fa-spin" /> Saving…</> : <><i className="fa-solid fa-floppy-disk" /> Save Note</>}
                </button>
              </div>

              {/* Reversal */}
              {selected.status === 'completed' && (
                <div className="border-t border-[#f0f3f8] pt-5 space-y-2">
                  <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
                    <i className="fa-solid fa-rotate-left text-red-500 text-[9px]" /> Reverse Transfer (simulation)
                  </p>
                  <input type="text" value={reverseNote} onChange={e => setReverseNote(e.target.value)} placeholder="Reason for reversal (required)"
                    className="w-full text-xs border border-red-200 bg-red-50 rounded-xl px-3.5 py-2.5 outline-none focus:border-red-400 text-[#071D36] placeholder-[#a0aab4]" />
                  <button onClick={handleReverse} disabled={!reverseNote.trim() || reversing}
                    className="flex items-center gap-1.5 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-red-700 text-xs font-semibold px-4 py-2 rounded-lg border border-red-200 transition-colors">
                    {reversing ? <><i className="fa-solid fa-spinner fa-spin" /> Reversing…</> : <><i className="fa-solid fa-rotate-left" /> Confirm Reversal</>}
                  </button>
                </div>
              )}

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
                <strong>SIMULATION:</strong> {SIM_NOTICE}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
