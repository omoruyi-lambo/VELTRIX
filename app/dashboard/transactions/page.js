'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import { maskAccountIdentifier } from '@/lib/internationalTransfers';
import Link from 'next/link';

const FILTERS = ['All','Posted','Successful','Pending','Processing','Failed','Rejected','Cancelled','Reversed'];
const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$', JPY:'¥', INR:'₹', BRL:'R$' };

function fmt(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  const places = currency === 'JPY' ? 0 : 2;
  return `${sym}${(minor / (10 ** places)).toLocaleString('en-GB', { minimumFractionDigits:places, maximumFractionDigits:places })}`;
}

function formatDate(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString('en-GB', {
    day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit',
  });
}

function statusBadge(status) {
  const map = {
    completed:  'bg-green-50 text-green-700 border-green-200',
    pending:    'bg-amber-50 text-amber-700 border-amber-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    failed:     'bg-red-50 text-red-700 border-red-200',
    posted:     'bg-green-50 text-green-700 border-green-200',
    cancelled:  'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]',
    reversed:   'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[status] || 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';
}

function statusLabel(status) {
  const labels = {
    completed: 'Successful',
    processing: 'Processing',
    sent_to_intermediary: 'Processing',
    received_by_destination: 'Processing',
    compliance_review: 'Processing',
    review_required: 'Pending',
  };
  return labels[status] || String(status || '').replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
}

function TransferRow({ txn, userId, onClick }) {
  const isSender  = txn.sender_user_id === userId;
  const isAdjustment = txn.transfer_type === 'adjustment';
  const isCredit = isAdjustment && txn.adjustment_operation === 'credit';
  const amount    = isAdjustment ? txn.adjustment_amount_minor : (isSender ? txn.total_debit_minor : txn.credit_amount_minor);
  const currency  = isSender ? txn.sender_currency  : txn.destination_currency;
  const typeLabel = isAdjustment ? `Account ${txn.adjustment_operation}` : txn.transfer_type === 'internal' ? 'SORELO Transfer' : 'International';

  return (
    <button
      onClick={() => onClick(txn)}
      className="w-full text-left flex items-center gap-4 px-5 py-4 hover:bg-[#FAFCFF] transition-colors border-b border-[#f0f3f8] last:border-0"
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
        isAdjustment ? (isCredit ? 'bg-green-50' : 'bg-red-50') : isSender ? 'bg-red-50' : 'bg-green-50'
      }`}>
        <i className={`fa-solid text-sm ${isAdjustment ? (isCredit ? 'fa-plus text-green-600' : 'fa-minus text-red-600') : isSender ? 'fa-arrow-up text-red-500' : 'fa-arrow-down text-green-500'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#071D36] truncate">{isAdjustment ? txn.description : txn.recipient_name}</p>
            <p className="text-xs text-[#52657A]">{txn.reference} · {typeLabel}</p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className={`text-sm font-bold ${isAdjustment ? (isCredit ? 'text-green-600' : 'text-red-600') : isSender ? 'text-red-600' : 'text-green-600'}`}>
              {isAdjustment ? (isCredit ? '+' : '-') : isSender ? '-' : '+'}{fmt(amount, currency)}
            </p>
            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${statusBadge(txn.status)}`}>
              {statusLabel(txn.status)}
            </span>
          </div>
        </div>
        <p className="text-[10px] text-[#a0aab4] mt-0.5">{formatDate(txn.initiated_at)}</p>
      </div>
    </button>
  );
}

function TransferDetail({ txn, userId, onClose }) {
  const isSender = txn.sender_user_id === userId;
  const isAdjustment = txn.transfer_type === 'adjustment';
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const snap = txn.beneficiary_snapshot || {};
  const recipientName = snap.beneficiary_name || txn.recipient_name;
  const recipientBank = snap.bank_name || txn.recipient_bank_name;
  const recipientIban = snap.iban || txn.recipient_iban;
  const recipientBic = snap.bic_swift || txn.recipient_bic;
  const bankAddress = snap.bank_address || txn.recipient_bank_address;
  const city = snap.city || txn.recipient_city;
  const postalCode = snap.postal_code || txn.recipient_postal_code;
  const countryCode = snap.country_code || txn.recipient_country_code;
  const beneficiaryRecord = snap.verification_status === 'verified'
    ? 'Saved beneficiary (verified)'
    : snap.source === 'manual_unverified' ? 'Manual entry (unverified)' : null;

  const rows = isAdjustment ? [
    { label: 'Reference', value: txn.reference },
    { label: 'Type', value: `Account ${txn.adjustment_operation}` },
    { label: 'Status', value: 'Posted' },
    { label: 'Amount', value: fmt(txn.adjustment_amount_minor, txn.sender_currency) },
    { label: 'Reason', value: txn.description?.replace(/^Account (credit|debit): /, '') },
    { label: 'Date', value: formatDate(txn.initiated_at) },
  ] : [
    { label: 'Reference',          value: txn.reference },
    { label: 'Type',               value: txn.transfer_type === 'internal' ? 'SORELO Transfer' : 'International Transfer' },
    { label: 'Status',             value: statusLabel(txn.status) },
    { label: 'Recipient',          value: recipientName },
    ...(recipientBank              ? [{ label: 'Bank',       value: recipientBank }]              : []),
    ...(txn.recipient_account_number ? [{ label: 'Recipient Acc.', value: txn.recipient_account_number }] : []),
    ...(recipientIban              ? [{ label: 'IBAN',       value: maskAccountIdentifier(recipientIban) }] : []),
    ...(recipientBic               ? [{ label: 'BIC/SWIFT',  value: recipientBic }]               : []),
    ...(bankAddress                ? [{ label: 'Bank address', value: bankAddress }]              : []),
    ...[city || postalCode ? [{ label: 'City / postal code', value: [city, postalCode].filter(Boolean).join(', ') }] : []],
    ...(txn.recipient_country || snap.country ? [{ label: 'Country', value: `${snap.country || txn.recipient_country}${countryCode ? ` (${countryCode})` : ''}` }] : []),
    ...(beneficiaryRecord ? [{ label: 'Beneficiary record', value: beneficiaryRecord }] : []),
    { label: 'Amount sent',        value: fmt(txn.debit_amount_minor, txn.sender_currency) },
    { label: 'Transfer fee',       value: fmt(txn.fee_minor, txn.sender_currency) },
    { label: 'Total charged',      value: fmt(txn.total_debit_minor, txn.sender_currency) },
    { label: 'Recipient received', value: fmt(txn.credit_amount_minor, txn.destination_currency) },
    ...(txn.sender_currency !== txn.destination_currency
      ? [{ label: 'Exchange rate', value: `${parseFloat(txn.exchange_rate_minor).toFixed(6)}` }]
      : []),
    ...(txn.description ? [{ label: 'Description', value: txn.description }] : []),
    ...(txn.transfer_reference ? [{ label: 'Your reference', value: txn.transfer_reference }] : []),
    { label: 'Date',               value: formatDate(txn.initiated_at) },
  ];

  const handleReceipt = async (mode = 'download') => {
    setReceiptBusy(true); setReceiptError('');
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const response = await fetch(`/api/receipts/${txn.id}`, { headers: { Authorization: `Bearer ${sessionData?.session?.access_token}` } });
      if (!response.ok) throw new Error('Receipt could not be retrieved.');
      const file = new File([await response.blob()], `SORELO-Receipt-${txn.reference}.pdf`, { type: 'application/pdf' });
      if (mode === 'share' && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ title: `SORELO receipt ${txn.reference}`, text: `${txn.transfer_type} receipt — ${txn.status}`, files: [file] });
        return;
      }
      if (mode === 'share') {
        const text = encodeURIComponent(`SORELO receipt ${txn.reference} — ${txn.status}. The PDF will be downloaded on this device.`);
        window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
        setReceiptError('WhatsApp opened. File sharing is unavailable here, so the PDF was downloaded instead.');
      }
      const url = URL.createObjectURL(file); const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (error?.name !== 'AbortError') setReceiptError(error.message || 'Receipt action failed.');
    } finally { setReceiptBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#e4e9f0] w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f3f8] sticky top-0 bg-white z-10">
          <h3 className="font-bold text-[#071D36]">Transaction Details</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[#52657A] hover:bg-[#F0F3F8] transition-colors">
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-3">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-4 py-2 border-b border-[#f0f3f8] last:border-0">
              <span className="text-xs text-[#52657A] flex-shrink-0">{label}</span>
              <span className="text-xs font-semibold text-[#071D36] text-right break-all">{value}</span>
            </div>
          ))}
        </div>

        {/* Receipt download / share */}
        {txn.transfer_type !== 'adjustment' && <div className="px-6 py-4 border-t border-[#f0f3f8] flex flex-col gap-4">
          {receiptError && <p className="rounded-lg bg-[#f4fbfd] p-3 text-xs text-[#263B50]">{receiptError}</p>}
          <button
            disabled={receiptBusy}
            onClick={() => handleReceipt('download')}
            className="inline-flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
          >
            <i className="fa-solid fa-file-pdf text-xs" /> Download Receipt
          </button>
          <button disabled={receiptBusy}
            onClick={() => handleReceipt('share')}
            className="inline-flex items-center justify-center gap-2 bg-[#F0F3F8] hover:bg-[#e4e9f0] text-[#071D36] font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
          >
            <i className="fa-solid fa-share-nodes text-xs" /> Share Receipt
          </button>
        </div>}
      </div>
    </div>
  );
}

export default function TransactionsPage() {
  const [transfers,    setTransfers]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [activeFilter, setActiveFilter] = useState(() => {
    if (typeof window === 'undefined') return 'All';
    const requestedStatus = new URLSearchParams(window.location.search).get('status');
    return FILTERS.find(filter => filter.toLowerCase() === requestedStatus?.toLowerCase()) || 'All';
  });
  const [search,       setSearch]       = useState('');
  const [selected,     setSelected]     = useState(null);
  const [userId,       setUserId]       = useState(null);
  const [page,         setPage]         = useState(0);
  const [hasMore,      setHasMore]      = useState(false);
  const [loadError,    setLoadError]    = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) { if (active) { setLoading(false); setLoadError('Authentication service is unavailable.'); } return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (active) setLoading(false); return; }
      if (active) { setLoading(true); setLoadError(''); setUserId(session.user.id); }

      try {
        const params = new URLSearchParams({ limit: '50', offset: String(page * 50) });
        if (search.trim()) params.set('search', search.trim());
        if (activeFilter !== 'All') params.set('status', activeFilter === 'Successful' ? 'completed' : activeFilter.toLowerCase());
        const response = await fetch(`/api/transfers?${params}`, { headers: { Authorization: `Bearer ${session.access_token}` } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load transaction history.');
        if (active) { setTransfers(data.transfers || []); setHasMore(Boolean(data.hasMore)); }
      } catch (error) {
        if (active) { setTransfers([]); setHasMore(false); setLoadError(error.message); }
      } finally {
        if (active) setLoading(false);
      }
    }, search ? 250 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [page, search, activeFilter]);

  const filtered = transfers;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        icon="fa-solid fa-list-ul"
        title="Transaction History"
        subtitle="Your complete transfer history."
        breadcrumb={[{ label:'Transactions' }]}
        actions={
          <Link href="/dashboard/transfers"
            className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors">
            <i className="fa-solid fa-arrow-right-arrow-left text-xs" /> New Transfer
          </Link>
        }
      />

      <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
        {/* Search + filters */}
        <div className="px-5 pt-4 pb-3 border-b border-[#f0f3f8] space-y-3">
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] text-xs" />
            <input
              type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Search by reference or recipient…"
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] text-[#071D36] placeholder-[#a0aab4]"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto scrollbar-hide">
            {FILTERS.map(f => (
              <button key={f} onClick={() => { setActiveFilter(f); setPage(0); }}
                className={`flex-shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  activeFilter === f ? 'bg-[#071D36] text-white' : 'text-[#52657A] hover:bg-[#F0F3F8] hover:text-[#071D36]'
                }`}
              >{f}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-[#f0f3f8]">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-[#F0F3F8] flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-[#F0F3F8] rounded w-1/3" />
                  <div className="h-3 bg-[#F0F3F8] rounded w-1/2" />
                </div>
                <div className="h-5 bg-[#F0F3F8] rounded w-20" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div role="alert" className="p-6 text-sm text-red-700">{loadError}</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="fa-solid fa-receipt"
            title="No transactions found"
            description={search ? 'No transactions match your search.' : 'You have not made any transfers or account adjustments yet.'}
            actionHref="/dashboard/transfers"
            actionLabel="Make a Transfer"
          />
        ) : (
          filtered.map(txn => (
            <TransferRow key={txn.id} txn={txn} userId={userId} onClick={setSelected} />
          ))
        )}
        {!loading && !loadError && (page > 0 || hasMore) && (
          <div className="flex items-center justify-between border-t border-[#EDF0F5] px-5 py-3">
            <button type="button" disabled={page === 0} onClick={() => setPage(current => Math.max(0, current - 1))} className="rounded-lg border border-[#DCE3EC] px-3 py-2 text-xs font-semibold text-[#263B50] disabled:opacity-40">Previous</button>
            <span className="text-xs text-[#52657A]">Page {page + 1}</span>
            <button type="button" disabled={!hasMore} onClick={() => setPage(current => current + 1)} className="rounded-lg border border-[#DCE3EC] px-3 py-2 text-xs font-semibold text-[#263B50] disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      {selected && <TransferDetail txn={selected} userId={userId} onClose={() => setSelected(null)} />}
    </div>
  );
}
