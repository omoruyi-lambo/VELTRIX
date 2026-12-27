'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$', JPY:'¥', INR:'₹', BRL:'R$' };

function fmt(minor, currency) {
  if (minor === null || minor === undefined) return 'Unavailable';
  const places = currency === 'JPY' ? 0 : 2;
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  return `${symbol}${(Number(minor) / (10 ** places)).toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places })}`;
}

function accountLabel(account) {
  return account.account_number || account.account_reference || 'Account number pending';
}

export default function CustomerTransactionHistoryPage() {
  const [query, setQuery] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [success, setSuccess] = useState('');
  const [clearError, setClearError] = useState('');

  const getToken = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  const load = useCallback(async (searchTerm) => {
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      if (!token) { setError('Your session has expired. Sign in again.'); return; }
      const params = new URLSearchParams();
      if (searchTerm) params.set('q', searchTerm);
      const response = await fetch(`/api/admin/customer-transactions?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to load customers.');
      setCustomers(body.customers || []);
    } catch (loadError) {
      setCustomers([]);
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    const timer = setTimeout(() => { load(query.trim()); }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [query, load]);

  const selected = customers.find(customer => customer.id === selectedId) || null;
  const selectedAccountNumber = selected?.accounts?.[0] ? accountLabel(selected.accounts[0]) : 'No account number';

  const openConfirm = () => {
    setClearError('');
    setSuccess('');
    setConfirmOpen(true);
  };

  const clearHistory = async () => {
    if (!selected) return;
    setClearing(true);
    setClearError('');
    try {
      const token = await getToken();
      if (!token) throw new Error('Your session has expired. Sign in again.');
      const response = await fetch('/api/admin/customer-transactions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: selected.id }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to clear transaction history.');
      const hidden = body.result?.newlyHidden ?? 0;
      setConfirmOpen(false);
      setSuccess(`Transaction history cleared for ${selected.name}. ${hidden} record${hidden === 1 ? '' : 's'} removed from the customer's visible history. Account balances are unchanged.`);
      await load(query.trim());
    } catch (clearFailure) {
      setClearError(clearFailure.message);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-6xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#3B82A0]">Customers</p>
        <h1 className="mt-1 text-2xl font-bold text-[#14283D]">Transaction History Management</h1>
        <p className="mt-1 text-sm text-[#52657A]">Find a customer, review their accounts and clear their visible transaction history. Balances and financial records stay unchanged.</p>
      </header>

      {success && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{success}</div>}
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      <section className="rounded-2xl border border-[#E4E9F0] bg-white p-4 sm:p-5">
        <label htmlFor="customer-search" className="text-xs font-semibold uppercase tracking-wider text-[#52657A]">Search customer</label>
        <div className="relative mt-2">
          <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-xs text-[#A0AAB4]" />
          <input
            id="customer-search"
            type="search"
            value={query}
            onChange={event => { setQuery(event.target.value); setSelectedId(null); }}
            placeholder="Full name, email address or account number"
            className="w-full rounded-xl border border-[#DCE3EC] py-3 pl-10 pr-4 text-sm text-[#071D36] outline-none placeholder-[#A0AAB4] focus:border-[#2687B4]"
          />
        </div>
        <p className="mt-2 text-xs text-[#52657A]">Type at least part of a name, email or account number. The most recent matches appear first.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="overflow-hidden rounded-2xl border border-[#E4E9F0] bg-white" aria-label="Matching customers">
          <div className="flex items-center justify-between border-b border-[#EDF0F5] px-5 py-4">
            <h2 className="text-sm font-bold text-[#14283D]">Matching customers</h2>
            <span className="text-xs text-[#52657A]">{customers.length} found</span>
          </div>
          {loading ? (
            <div className="divide-y divide-[#F0F3F8]">
              {[...Array(4)].map((_, index) => (
                <div key={index} className="animate-pulse px-5 py-4">
                  <div className="h-3.5 w-2/3 rounded bg-[#F0F3F8]" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-[#F0F3F8]" />
                </div>
              ))}
            </div>
          ) : customers.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[#52657A]">No customers match this search.</p>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-[#F0F3F8] overflow-y-auto">
              {customers.map(customer => {
                const active = customer.id === selectedId;
                return (
                  <li key={customer.id}>
                    <button
                      type="button"
                      onClick={() => { setSelectedId(customer.id); setSuccess(''); setClearError(''); }}
                      aria-pressed={active}
                      className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors ${active ? 'border-l-2 border-l-[#2687B4] bg-[#DCECF7]' : 'hover:bg-[#FAFCFF]'}`}
                    >
                      <div className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#F0F3F8] text-xs font-bold text-[#14283D]">
                        {customer.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#14283D]">{customer.name}</p>
                        <p className="truncate text-xs text-[#52657A]">{customer.email || 'No email address'}</p>
                        <p className="mt-1 text-[11px] text-[#52657A]">
                          {customer.accounts.length ? customer.accounts.map(account => accountLabel(account)).join(' · ') : 'No account provisioned'}
                        </p>
                      </div>
                      <span className="flex-shrink-0 rounded-full border border-[#E4E9F0] bg-[#F5F7FA] px-2 py-0.5 text-[10px] font-semibold text-[#52657A]">
                        {customer.transactionCount} txn
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[#E4E9F0] bg-white" aria-label="Selected customer">
          {!selected ? (
            <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F0F3F8]">
                <i className="fa-solid fa-user-magnifying-glass text-[#2687B4]" />
              </div>
              <p className="text-sm font-semibold text-[#14283D]">Select a customer</p>
              <p className="max-w-xs text-xs text-[#52657A]">Search and pick a customer to see their accounts, balances and transaction history actions.</p>
            </div>
          ) : (
            <div>
              <div className="border-b border-[#EDF0F5] bg-[#071D36] px-5 py-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#7CC0E0]">Selected customer</p>
                <h2 className="mt-1 truncate text-xl font-bold text-white">{selected.name}</h2>
                <p className="truncate text-sm text-white/60">{selected.email || 'No email address'}</p>
                <p className="mt-2 font-mono text-sm tracking-wider text-white/80">{selectedAccountNumber}</p>
              </div>

              <div className="grid grid-cols-3 gap-3 border-b border-[#EDF0F5] px-5 py-4">
                {[
                  { label: 'Transactions', value: selected.transactionCount },
                  { label: 'Visible now', value: selected.visibleCount },
                  { label: 'Already cleared', value: selected.hiddenCount },
                ].map(stat => (
                  <div key={stat.label} className="rounded-xl bg-[#F5F7FA] px-3 py-2.5 text-center">
                    <p className="text-lg font-bold text-[#14283D]">{stat.value}</p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-[#52657A]">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="px-5 py-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#52657A]">Accounts and balances</h3>
                {selected.accounts.length === 0 ? (
                  <p className="mt-3 text-sm text-[#52657A]">This customer has no accounts yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {selected.accounts.map(account => (
                      <li key={account.id} className="rounded-xl border border-[#E4E9F0] px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#14283D]">{account.display_name || account.account_type || 'Account'} · {account.currency_code}</p>
                            <p className="truncate font-mono text-xs text-[#52657A]">{accountLabel(account)}</p>
                          </div>
                          <p className="text-sm font-bold text-[#14283D]">{fmt(account.balanceMinor, account.balanceCurrency || account.currency_code)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-[#52657A]">Balances shown here are not changed by clearing transaction history.</p>
              </div>

              {clearError && <div role="alert" className="mx-5 mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{clearError}</div>}

              <div className="border-t border-[#EDF0F5] px-5 py-4">
                <button
                  type="button"
                  onClick={openConfirm}
                  disabled={selected.transactionCount === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#071D36] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#102B48] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <i className="fa-solid fa-eraser text-xs" />
                  Clear transaction history
                </button>
                {selected.transactionCount === 0 && <p className="mt-2 text-xs text-[#52657A]">This customer has no transaction history to clear.</p>}
              </div>
            </div>
          )}
        </section>
      </div>

      {confirmOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E9F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-amber-50">
                <i className="fa-solid fa-triangle-exclamation text-amber-600" />
              </div>
              <div className="min-w-0">
                <h2 id="confirm-title" className="text-base font-bold text-[#14283D]">Clear transaction history for this customer?</h2>
                <p className="mt-2 text-sm text-[#52657A]">All selected transactions will be removed from the customer&apos;s visible transaction history. Their existing account balances will remain unchanged.</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-[#F5F7FA] px-4 py-3">
              <p className="text-xs text-[#52657A]">Customer</p>
              <p className="text-sm font-semibold text-[#14283D]">{selected.name}</p>
              <p className="mt-2 text-xs text-[#52657A]">Account number</p>
              <p className="font-mono text-sm font-semibold text-[#14283D]">{selectedAccountNumber}</p>
            </div>

            {clearError && <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{clearError}</div>}

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={clearing}
                className="rounded-xl border border-[#DCE3EC] px-4 py-2.5 text-sm font-semibold text-[#263B50] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={clearHistory}
                disabled={clearing}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#071D36] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#102B48] disabled:opacity-50"
              >
                {clearing ? <><i className="fa-solid fa-spinner fa-spin text-xs" /> Clearing…</> : 'Confirm clear history'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
