'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import EmptyState from '@/components/dashboard/EmptyState';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const FILTERS = ['All','Completed','Pending','Failed','Reversed'];
const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$' };

function fmt(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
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
    cancelled:  'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]',
    reversed:   'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[status] || 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';
}

function TransferRow({ txn, userId, onClick }) {
  const isSender  = txn.sender_user_id === userId;
  const amount    = isSender ? txn.total_debit_minor : txn.credit_amount_minor;
  const currency  = isSender ? txn.sender_currency  : txn.destination_currency;
  const typeLabel = txn.transfer_type === 'internal' ? 'SORELO Transfer' : 'International';

  return (
    <button
      onClick={() => onClick(txn)}
      className="w-full text-left flex items-center gap-4 px-5 py-4 hover:bg-[#FAFCFF] transition-colors border-b border-[#f0f3f8] last:border-0"
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
        isSender ? 'bg-red-50' : 'bg-green-50'
      }`}>
        <i className={`fa-solid text-sm ${isSender ? 'fa-arrow-up text-red-500' : 'fa-arrow-down text-green-500'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#071D36] truncate">{txn.recipient_name}</p>
            <p className="text-xs text-[#52657A]">{txn.reference} · {typeLabel}</p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className={`text-sm font-bold ${isSender ? 'text-red-600' : 'text-green-600'}`}>
              {isSender ? '-' : '+'}{fmt(amount, currency)}
            </p>
            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${statusBadge(txn.status)}`}>
              {txn.status.charAt(0).toUpperCase() + txn.status.slice(1)}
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

  const rows = [
    { label: 'Reference',          value: txn.reference },
    { label: 'Type',               value: txn.transfer_type === 'internal' ? 'SORELO Transfer' : 'International Transfer' },
    { label: 'Status',             value: txn.status.charAt(0).toUpperCase() + txn.status.slice(1) },
    { label: 'Recipient',          value: txn.recipient_name },
    ...(txn.recipient_bank_name    ? [{ label: 'Bank',       value: txn.recipient_bank_name }]    : []),
    ...(txn.recipient_account_number ? [{ label: 'Recipient Acc.', value: txn.recipient_account_number }] : []),
    ...(txn.recipient_iban         ? [{ label: 'IBAN',       value: txn.recipient_iban }]         : []),
    ...(txn.recipient_bic          ? [{ label: 'BIC/SWIFT',  value: txn.recipient_bic }]          : []),
    ...(txn.recipient_country      ? [{ label: 'Country',    value: txn.recipient_country }]      : []),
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
    const supabase = getSupabaseBrowserClient();
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    const response = await fetch(`/api/receipts/${txn.id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('Receipt could not be retrieved.');
    const blob = await response.blob();
    const file = new File([blob], `SORELO-Receipt-${txn.reference}.pdf`, { type: 'application/pdf' });

    if (mode === 'share' && navigator.share) {
      if (navigator.canShare && !navigator.canShare({ files: [file] })) throw new Error('File sharing is unavailable on this device.');
      await navigator.share({ title: `SORELO receipt ${txn.reference}`, text: `${txn.transfer_type} receipt — ${txn.status}`, files: [file] });
      return;
    }

    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    URL.revokeObjectURL(url);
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
        <div className="px-6 py-4 border-t border-[#f0f3f8] flex flex-col gap-4">
          <button
            onClick={() => handleReceipt('download')}
            className="inline-flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
          >
            <i className="fa-solid fa-file-pdf text-xs" /> Download Receipt
          </button>
          <button
            onClick={() => handleReceipt('share')}
            className="inline-flex items-center justify-center gap-2 bg-[#F0F3F8] hover:bg-[#e4e9f0] text-[#071D36] font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors"
          >
            <i className="fa-solid fa-share-nodes text-xs" /> Share Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TransactionsPage() {
  const [transfers,    setTransfers]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search,       setSearch]       = useState('');
  const [selected,     setSelected]     = useState(null);
  const [userId,       setUserId]       = useState(null);

  useEffect(() => {
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) { setLoading(false); return; }
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      setUserId(session.user.id);

      const res = await fetch('/api/transfers?limit=100', {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      setTransfers(data.transfers || []);
      setLoading(false);
    }
    load();
  }, []);

  const filtered = transfers.filter(t => {
    if (activeFilter !== 'All' && t.status.toLowerCase() !== activeFilter.toLowerCase()) return false;
    if (!search.trim()) return true;
    return (
      t.reference?.toLowerCase().includes(search.toLowerCase()) ||
      t.recipient_name?.toLowerCase().includes(search.toLowerCase())
    );
  });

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
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by reference or recipient…"
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#dce3ec] rounded-xl outline-none focus:border-[#2687B4] text-[#071D36] placeholder-[#a0aab4]"
            />
          </div>
          <div className="flex gap-1 overflow-x-auto scrollbar-hide">
            {FILTERS.map(f => (
              <button key={f} onClick={() => setActiveFilter(f)}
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
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="fa-solid fa-receipt"
            title="No transactions found"
            description={search ? 'No transactions match your search.' : 'You have not made any transfers yet.'}
            actionHref="/dashboard/transfers"
            actionLabel="Make a Transfer"
          />
        ) : (
          filtered.map(txn => (
            <TransferRow key={txn.id} txn={txn} userId={userId} onClick={setSelected} />
          ))
        )}
      </div>

      {selected && <TransferDetail txn={selected} userId={userId} onClose={() => setSelected(null)} />}
    </div>
  );
}
