'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import EmptyState from '@/components/dashboard/EmptyState';
import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, sortAccountsByCurrency } from '@/lib/currencies';

const QUICK_ACTIONS = [
  { label: 'Transfer Money', href: '/dashboard/transfers', icon: 'fa-solid fa-arrow-right-arrow-left', color: 'bg-[#14283D]', text: 'text-white' },
  { label: 'Add Beneficiary', href: '/dashboard/beneficiaries', icon: 'fa-solid fa-address-book', color: 'bg-[#F5F7FA]', text: 'text-[#3B82A0]' },
  { label: 'Transactions', href: '/dashboard/transactions', icon: 'fa-solid fa-list-ul', color: 'bg-[#F5F7FA]', text: 'text-[#3B82A0]' },
  { label: 'My Accounts', href: '/dashboard/accounts', icon: 'fa-solid fa-wallet', color: 'bg-[#F5F7FA]', text: 'text-[#3B82A0]' },
  { label: 'Contact Support', href: '/dashboard/support', icon: 'fa-solid fa-headset', color: 'bg-[#F5F7FA]', text: 'text-[#3B82A0]' },
];

const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$', JPY:'¥', INR:'₹', BRL:'R$' };

function formatMinor(minor, currency) {
  if (minor === null || minor === undefined) return null;
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  const places = currency === 'JPY' ? 0 : 2;
  return `${sym}${(minor / (10 ** places)).toLocaleString('en-GB', { minimumFractionDigits:places, maximumFractionDigits:places })}`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate() {
  return new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function statusBadge(status) {
  const map = {
    completed: 'bg-green-50 text-green-700 border-green-200',
    pending:   'bg-amber-50 text-amber-700 border-amber-200',
    review_required: 'bg-amber-50 text-amber-700 border-amber-200',
    compliance_review: 'bg-blue-50 text-blue-700 border-blue-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    sent_to_intermediary: 'bg-blue-50 text-blue-700 border-blue-200',
    received_by_destination: 'bg-blue-50 text-blue-700 border-blue-200',
    failed:    'bg-red-50 text-red-700 border-red-200',
    reversed:  'bg-purple-50 text-purple-700 border-purple-200',
  };
  return map[status] || 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';
}

const PENDING_STATUSES = ['pending', 'review_required'];
const PROCESSING_STATUSES = ['processing', 'compliance_review', 'sent_to_intermediary', 'received_by_destination'];

function formatTransferStatus(status) {
  return String(status || 'unknown').replaceAll('_', ' ');
}

export default function DashboardPage() {
  const [user,          setUser]          = useState(null);
  const [profile,       setProfile]       = useState(null);
  const [accounts,      setAccounts]      = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [transfers,     setTransfers]     = useState([]);
  const [simBalances,   setSimBalances]   = useState({});
  const [loading,       setLoading]       = useState(true);
  const [dataError,     setDataError]     = useState('');
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [copiedAccount, setCopiedAccount] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState(DEFAULT_CURRENCY);
  const [convertedBalances, setConvertedBalances] = useState({});
  const [conversionLoading, setConversionLoading] = useState(false);
  const [conversionError, setConversionError] = useState('');

  // Load the authenticated customer's profile, accounts, balances, and activity.
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }
      setUser(session.user);

      const [profileResult, accountsResult, notificationsResult, transfersRes, pendingTransfersRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', session.user.id).single(),
        supabase.from('financial_accounts')
          .select('id, account_number, account_reference, account_type, currency_code, status, display_name')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false }),
        supabase.from('notifications')
          .select('*')
          .eq('user_id', session.user.id)
          .eq('read', false)
          .order('created_at', { ascending: false })
          .limit(5),
        fetch('/api/transfers?limit=20', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }),
        fetch('/api/transfers?status=pending&limit=100', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }),
      ]);

      const prof = profileResult.data;
      const accts = accountsResult.data;
      const notifs = notificationsResult.data;
      const loadIssues = [accountsResult.error, notificationsResult.error].filter(Boolean).map(item => item.message);
      if (profileResult.error && profileResult.error.code !== 'PGRST116') loadIssues.push(profileResult.error.message);
      if (!transfersRes.ok) loadIssues.push('Recent transaction activity could not be loaded.');
      if (!pendingTransfersRes.ok) loadIssues.push('Pending transfer activity could not be loaded.');
      if (loadIssues.length) setDataError(loadIssues.join(' '));

      setProfile(prof || {});
      setAccounts(sortAccountsByCurrency(accts || []));
      setNotifications(notifs || []);

      const txData = await transfersRes.json().catch(() => ({ transfers: [] }));
      const pendingData = await pendingTransfersRes.json().catch(() => ({ transfers: [] }));
      const transferMap = new Map([...(txData.transfers || []), ...(pendingData.transfers || [])].map(transfer => [transfer.id, transfer]));
      setTransfers([...transferMap.values()].sort((a, b) => new Date(b.initiated_at || 0) - new Date(a.initiated_at || 0)));

      // Load account balances separately by currency
      const balPromises = (accts || []).map(async (acc) => {
        const res = await fetch(`/api/transfers/balance?accountId=${acc.id}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) return [acc.id, null, d.error || 'One or more account balances could not be loaded.'];
        return [acc.id, d.balance ?? null, null];
      });
      const balResults = await Promise.all(balPromises);
      const balMap = {};
      balResults.forEach(([id, bal, error]) => { balMap[id] = bal; if (error) setDataError(current => current ? `${current} ${error}` : error); });
      setSimBalances(balMap);

      setLoading(false);
    }

    load();
  }, []);

  // Convert the separately held account balances for dashboard valuation only.
  // Native balances remain authoritative and are never overwritten by this view.
  useEffect(() => {
    const payableAccounts = accounts.filter(account => Number.isSafeInteger(Number(simBalances[account.id])) && Number(simBalances[account.id]) > 0);
    const zeroBalances = Object.fromEntries(accounts.filter(account => Number(simBalances[account.id]) === 0).map(account => [account.id, { minor: 0, rate: 1, provider: 'same currency', publicationDate: null }]));
    if (!payableAccounts.length) { setConvertedBalances(zeroBalances); return; }
    let cancelled = false;
    async function convertBalances() {
      setConversionLoading(true);
      setConversionError('');
      const results = await Promise.all(payableAccounts.map(async account => {
        const amount = Number(simBalances[account.id]);
        const response = await fetch(`/api/transfers/fx?from=${account.currency_code}&to=${displayCurrency}&amount=${Math.trunc(amount)}`);
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || `Unable to value the ${account.currency_code} account.`);
        return [account.id, { minor: body.creditMinor, rate: body.rate, provider: body.provider, publicationDate: body.publicationDate }];
      }));
      if (!cancelled) setConvertedBalances({ ...zeroBalances, ...Object.fromEntries(results) });
      setConversionLoading(false);
    }
    convertBalances().catch(error => {
      if (!cancelled) { setConvertedBalances({}); setConversionError(error.message); }
      setConversionLoading(false);
    });
    return () => { cancelled = true; };
  }, [accounts, simBalances, displayCurrency]);

  const firstName = profile?.first_name || user?.user_metadata?.first_name || 'there';
  const balancesByCurrency = accounts.reduce((totals, account) => {
    const balance = simBalances[account.id];
    if (balance !== null && balance !== undefined) {
      totals[account.currency_code] = (totals[account.currency_code] || 0) + Number(balance);
    }
    return totals;
  }, {});
  const convertedTotalMinor = Object.values(convertedBalances).reduce((total, item) => total + Number(item.minor || 0), 0);
  const pendingTransfers = transfers.filter(transfer => PENDING_STATUSES.includes(transfer.status));
  const processingTransfers = transfers.filter(transfer => PROCESSING_STATUSES.includes(transfer.status));
  const completedTransfers = transfers.filter(transfer => transfer.status === 'completed');

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-white rounded-2xl border border-[#e4e9f0]" />
        <div className="grid grid-cols-5 gap-3">
          {[...Array(5)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl border border-[#e4e9f0]" />)}
        </div>
        <div className="h-48 bg-white rounded-2xl border border-[#e4e9f0]" />
      </div>
    );
  }

  return (
    <div className="space-y-7 max-w-6xl">

      {/* ── Welcome banner ── */}
      <div className="bg-[#14283D] rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[#2687B4] text-xs font-semibold uppercase tracking-widest mb-1">{formatDate()}</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1">
              {getGreeting()}, {firstName}
            </h1>
            <p className="text-white/50 text-sm">Welcome to your SORELO dashboard.</p>
          </div>
          <Link
            href="/dashboard/profile"
            className="flex-shrink-0 inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <i className="fa-solid fa-user-circle text-sm" />
            My Profile
          </Link>
        </div>
      </div>

      {dataError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Some dashboard data is unavailable: {dataError}</div>}

      <section className="rounded-2xl border border-[#E4E9F0] bg-white p-5 sm:p-6" aria-label="Available balances by currency">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-sm font-bold text-[#172536]">Account balances</h2><p className="mt-1 text-xs text-[#52657A]">Native balances remain separate by currency.</p></div>
          <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs font-semibold text-[#263B50]">Display value in<select value={displayCurrency} onChange={event => setDisplayCurrency(event.target.value)} className="rounded-lg border border-[#DCE3EC] px-2 py-2 text-xs font-semibold"><option value="">Select</option>{SUPPORTED_CURRENCIES.map(currency => <option key={currency} value={currency}>{currency}</option>)}</select></label><button type="button" onClick={() => setBalanceVisible(visible => !visible)} aria-pressed={!balanceVisible} className="inline-flex items-center gap-2 rounded-lg border border-[#DCE3EC] px-3 py-2 text-xs font-semibold text-[#263B50]"><i className={`fa-solid ${balanceVisible ? 'fa-eye-slash' : 'fa-eye'}`} />{balanceVisible ? 'Hide balances' : 'Show balances'}</button></div>
        </div>
        <div className="mt-4 rounded-xl border border-[#DCECF7] bg-[#F4FBFD] px-4 py-3"><p className="text-xs font-semibold uppercase tracking-wider text-[#52657A]">Estimated total in {displayCurrency}</p><p className="mt-1 text-2xl font-bold text-[#14283D]">{conversionLoading ? 'Calculating…' : convertedBalances && Object.keys(convertedBalances).length ? (balanceVisible ? formatMinor(convertedTotalMinor, displayCurrency) : '••••••') : 'Unavailable'}</p><p className="mt-1 text-xs text-[#52657A]">Estimated using current reference rates.</p></div>
        {conversionError && <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{conversionError} Native account balances remain available below.</div>}
        {Object.keys(balancesByCurrency).length === 0 ? <p className="mt-4 text-sm text-[#52657A]">Balance information is currently unavailable.</p> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(balancesByCurrency).sort(([a],[b]) => a.localeCompare(b)).map(([currency, total]) => (
              <div key={currency} className="rounded-xl bg-[#F5F7FA] px-4 py-3"><p className="text-xs font-semibold text-[#52657A]">{currency}</p><p className="mt-1 text-lg font-bold text-[#14283D]">{balanceVisible ? formatMinor(total, currency) : '••••••'}</p></div>
            ))}
          </div>
        )}
      </section>

      {/* ── Quick actions ── */}
      <div>
        <h2 className="text-sm font-semibold text-[#52657A] uppercase tracking-wider mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {QUICK_ACTIONS.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="group bg-white hover:shadow-md border border-[#e4e9f0] rounded-2xl p-4 flex flex-col items-center gap-3 text-center transition-all hover:border-[#DCECF7]"
            >
              <div className={`w-12 h-12 rounded-xl ${a.color} flex items-center justify-center group-hover:scale-105 transition-transform`}>
                <i className={`${a.icon} ${a.text} text-lg`} />
              </div>
              <span className="text-xs font-semibold text-[#071D36] leading-tight">{a.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Account summary ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#52657A] uppercase tracking-wider">My Accounts</h2>
          <Link href="/dashboard/accounts" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
            View all <i className="fa-solid fa-arrow-right text-[9px]" />
          </Link>
        </div>
        {accounts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#e4e9f0] border-dashed">
            <EmptyState
              icon="fa-solid fa-wallet"
              title="No accounts yet"
              description="Your accounts will appear here once your SORELO account has been fully set up."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {accounts.map((acc) => {
              const bal = simBalances[acc.id];
              return (
                <div key={acc.id} className="bg-white rounded-2xl border border-[#e4e9f0] p-5 hover:shadow-md transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-xs text-[#52657A] font-medium uppercase tracking-wider">{acc.display_name || acc.currency_code}</p>
                      <p className="text-sm font-semibold text-[#071D36] mt-0.5">{acc.account_type || 'Account'} · {acc.currency_code}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      acc.status === 'active'  ? 'bg-green-50 text-green-700 border-green-200' :
                      acc.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]'
                    }`}>
                      {acc.status.charAt(0).toUpperCase() + acc.status.slice(1)}
                    </span>
                  </div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-mono tracking-widest text-[#52657A]">
                      {acc.account_number || acc.account_reference || 'Account pending'}
                    </p>
                    {acc.account_number && (
                      <button type="button" aria-label="Copy account number" onClick={async () => {
                        await navigator.clipboard?.writeText(acc.account_number);
                        setCopiedAccount(acc.id);
                        setTimeout(() => setCopiedAccount(''), 1500);
                      }} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#F5F7FA] text-[#52657A] hover:text-[#14283D]">
                        <i className={`fa-solid ${copiedAccount === acc.id ? 'fa-check text-green-600' : 'fa-copy'} text-xs`} />
                      </button>
                    )}
                  </div>
                  {bal !== null && bal !== undefined ? (
                    <div className="bg-[#F0F3F8] rounded-xl px-3 py-2 mb-3">
                      <p className="text-[10px] text-[#52657A] uppercase tracking-wider">Balance</p>
                      <p className="text-sm font-bold text-[#071D36]">{balanceVisible ? formatMinor(bal, acc.currency_code) : '••••••'}</p>
                      {convertedBalances[acc.id] && acc.currency_code !== displayCurrency && <p className="mt-1 text-[10px] text-[#52657A]">≈ {balanceVisible ? formatMinor(convertedBalances[acc.id].minor, displayCurrency) : '••••••'} at reference rate</p>}
                    </div>
                  ) : null}
                  <Link href="/dashboard/accounts" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
                    View details <i className="fa-solid fa-arrow-right text-[9px]" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <section aria-label="Transfer status overview">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#52657A] uppercase tracking-wider">Transfer status</h2>
          <Link href="/dashboard/transactions" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a]">View complete history</Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Pending review', count: pendingTransfers.length, icon: 'fa-clock', tone: 'amber', href: '/dashboard/transactions?status=pending' },
            { label: 'Processing', count: processingTransfers.length, icon: 'fa-spinner', tone: 'blue', href: '/dashboard/transactions?status=processing' },
            { label: 'Completed', count: completedTransfers.length, icon: 'fa-circle-check', tone: 'green', href: '/dashboard/transactions?status=completed' },
          ].map(item => (
            <Link key={item.label} href={item.href} className="bg-white rounded-2xl border border-[#e4e9f0] p-4 flex items-center gap-3 hover:shadow-md hover:border-[#DCECF7] transition-all">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone === 'amber' ? 'bg-amber-50 text-amber-600' : item.tone === 'blue' ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                <i className={`fa-solid ${item.icon} text-sm`} />
              </div>
              <div><p className="text-xl font-bold text-[#071D36]">{item.count}</p><p className="text-xs font-medium text-[#52657A]">{item.label}</p></div>
            </Link>
          ))}
        </div>
      </section>

      {pendingTransfers.length > 0 && (
        <section className="bg-amber-50 rounded-2xl border border-amber-200 overflow-hidden" aria-label="Pending transfers">
          <div className="flex items-center justify-between px-5 py-4 border-b border-amber-200">
            <div><h2 className="font-semibold text-amber-950 text-sm">Transfers needing attention</h2><p className="mt-1 text-xs text-amber-800">These transfers are still pending review.</p></div>
            <Link href="/dashboard/transactions?status=pending" className="text-xs font-semibold text-amber-800 hover:text-amber-950">View all</Link>
          </div>
          <ul className="divide-y divide-amber-200">
            {pendingTransfers.slice(0, 5).map(transfer => {
              const isSender = transfer.sender_user_id === user?.id;
              const amount = isSender ? transfer.total_debit_minor : transfer.credit_amount_minor;
              const currency = isSender ? transfer.sender_currency : transfer.destination_currency;
              return (
                <li key={transfer.id}>
                  <Link href={`/dashboard/transfers/${transfer.id}`} className="px-5 py-3 flex items-center gap-3 hover:bg-amber-100/60 transition-colors">
                    <i className="fa-solid fa-clock text-amber-700 text-sm" />
                    <div className="flex-1 min-w-0"><p className="text-sm font-medium text-amber-950 truncate">{transfer.recipient_name || 'Transfer'}</p><p className="text-xs text-amber-800">{transfer.reference} · {transfer.pending_reason || 'Awaiting review'}</p></div>
                    <div className="text-right"><p className="text-sm font-bold text-amber-950">{formatMinor(amount, currency)}</p><span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${statusBadge(transfer.status)}`}>{formatTransferStatus(transfer.status)}</span></div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ── Recent activity ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* Recent transfers */}
        <div className="bg-white rounded-2xl border border-[#e4e9f0]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f3f8]">
            <h2 className="font-semibold text-[#071D36] text-sm">Recent Transfers</h2>
            <Link href="/dashboard/transactions" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
              View all <i className="fa-solid fa-arrow-right text-[9px]" />
            </Link>
          </div>
          {transfers.length === 0 ? (
            <EmptyState
              icon="fa-solid fa-receipt"
              title="No transfers yet"
              description="Your transfer history will appear here."
              actionHref="/dashboard/transfers"
              actionLabel="Make a Transfer"
            />
          ) : (
            <ul className="divide-y divide-[#f0f3f8]">
              {transfers.map((t) => {
                const isSender = t.sender_user_id === user?.id;
                const isAdjustment = t.transfer_type === 'adjustment';
                const isCredit = isAdjustment && t.adjustment_operation === 'credit';
                const amount   = isAdjustment ? t.adjustment_amount_minor : (isSender ? t.total_debit_minor : t.credit_amount_minor);
                const currency = isSender ? t.sender_currency  : t.destination_currency;
                return (
                  <li key={t.id}>
                    <Link href={`/dashboard/transfers/${t.id}`} className="px-5 py-3.5 flex items-center gap-3 hover:bg-[#F8FAFC] transition-colors">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      isAdjustment ? (isCredit ? 'bg-green-50' : 'bg-red-50') : isSender ? 'bg-red-50' : 'bg-green-50'
                    }`}>
                      <i className={`fa-solid text-xs ${isAdjustment ? (isCredit ? 'fa-plus text-green-600' : 'fa-minus text-red-600') : isSender ? 'fa-arrow-up text-red-500' : 'fa-arrow-down text-green-500'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#071D36] truncate">{isAdjustment ? t.description : t.recipient_name}</p>
                      <p className="text-xs text-[#52657A]">{t.reference}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${isAdjustment ? (isCredit ? 'text-green-600' : 'text-red-600') : isSender ? 'text-red-600' : 'text-green-600'}`}>
                        {isAdjustment ? (isCredit ? '+' : '-') : isSender ? '-' : '+'}{formatMinor(amount, currency)}
                      </p>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${statusBadge(t.status)}`}>
                        {formatTransferStatus(t.status)}
                      </span>
                    </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-[#e4e9f0]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#f0f3f8]">
            <h2 className="font-semibold text-[#071D36] text-sm">Notifications</h2>
            <Link href="/dashboard/notifications" className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
              View all <i className="fa-solid fa-arrow-right text-[9px]" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <EmptyState icon="fa-solid fa-bell" title="All caught up" description="You have no new notifications." />
          ) : (
            <ul className="divide-y divide-[#f0f3f8]">
              {notifications.map((n) => (
                <li key={n.id} className="px-6 py-4 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#DCECF7] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className="fa-solid fa-bell text-[#2687B4] text-xs" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#071D36] truncate">{n.title}</p>
                    <p className="text-xs text-[#52657A] mt-0.5 line-clamp-2">{n.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

    </div>
  );
}
