'use client';

import { useState, useCallback, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$' };

function fmt(minor, code) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[code] || code + ' ';
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
}

function statusBadge(s) {
  return { active:'bg-green-50 text-green-700 border-green-200', pending:'bg-amber-50 text-amber-700 border-amber-200', suspended:'bg-red-50 text-red-700 border-red-200' }[s] || 'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]';
}

const STEPS = { search:'search', account:'account', form:'form', confirm:'confirm', result:'result' };
const THRESHOLD = 100000; // £1,000.00

export default function AdminBalancePage() {
  const [step,            setStep]            = useState(STEPS.search);
  const [searchQuery,     setSearchQuery]     = useState('');
  const [searchResults,   setSearchResults]   = useState([]);
  const [searching,       setSearching]       = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [accountDetail,   setAccountDetail]   = useState(null);
  const [loadingAccount,  setLoadingAccount]  = useState(false);
  const [operation,       setOperation]       = useState('credit');
  const [amountDisplay,   setAmountDisplay]   = useState('');
  const [reason,          setReason]          = useState('');
  const [adminRef,        setAdminRef]        = useState('');
  const [submitting,      setSubmitting]      = useState(false);
  const [pendingAdj,      setPendingAdj]      = useState(null); // { adjustmentId, reference, requiresApproval }
  const [approveNote,     setApproveNote]     = useState('');
  const [approving,       setApproving]       = useState(false);
  const [result,          setResult]          = useState(null);
  const [error,           setError]           = useState('');
  const [idempotencyKey,  setIdempotencyKey]  = useState('');
  const searchTimer = useRef(null);

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  const handleSearch = useCallback(async (q) => {
    setSearchQuery(q);
    if (!q.trim()) { setSearchResults([]); return; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const tok = await getToken();
        const r   = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${tok}` } });
        const d = await r.json();
        const accounts = (d.customers || []).flatMap(customer => (customer.accounts || []).map(account => ({
          ...account,
          customer_id: customer.id,
          customer_name: customer.name,
          customer_email: customer.email,
        })));
        setSearchResults(accounts);
      } catch { setSearchResults([]); }
      finally { setSearching(false); }
    }, 350);
  }, [getToken]);

  const handleSelectAccount = useCallback(async (acc) => {
    setSelectedAccount(acc);
    setLoadingAccount(true);
    setError('');
    try {
      const tok = await getToken();
      const r   = await fetch(`/api/admin/balance?action=account&accountId=${acc.id}`, { headers: { Authorization: `Bearer ${tok}` } });
      const d   = await r.json();
      if (!r.ok) throw new Error(d.error);
      setAccountDetail(d.account);
      setStep(STEPS.account);
    } catch (e) { setError(e.message); }
    finally { setLoadingAccount(false); }
  }, [getToken]);

  const amountMinor = Math.round(parseFloat(amountDisplay.replace(/,/g,'') || '0') * 100);
  const symbol      = CURRENCY_SYMBOLS[accountDetail?.currency_code] || '';
  const prevBal     = accountDetail?.balance_minor ?? 0;
  const newBal      = operation === 'credit' ? prevBal + amountMinor : prevBal - amountMinor;
  const requiresApproval = amountMinor >= THRESHOLD;

  const handleSubmitAdjustment = () => {
    if (!amountMinor || amountMinor <= 0) { setError('Enter a valid amount.'); return; }
    if (!reason.trim()) { setError('A reason is required.'); return; }
    if (operation === 'debit' && newBal < 0) { setError('Insufficient available balance.'); return; }
    setIdempotencyKey(prev => prev || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `adj-${Date.now()}`));
    setPendingAdj({ reference: 'Pending confirmation', requiresApproval: false });
    setStep(STEPS.confirm);
  };

  const handleApprove = async () => {
    setApproving(true); setError('');
    try {
      const tok = await getToken();
      const r = await fetch('/api/admin/balance-adjustments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({
          financialAccountId: accountDetail.id,
          operation,
          amountMinor,
          currencyCode: accountDetail.currency_code,
          reason: reason.trim(),
          adminRef: adminRef.trim() || undefined,
          idempotencyKey,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const refreshed = await fetch(`/api/admin/balance?action=account&accountId=${accountDetail.id}`, {
        headers: { Authorization: `Bearer ${tok}` },
        cache: 'no-store',
      });
      if (refreshed.ok) {
        const refreshedData = await refreshed.json();
        setAccountDetail(refreshedData.account);
      }
      setResult({
        ...d,
        operation,
        amountMinor,
        currency: accountDetail.currency_code,
        accountHolder: accountDetail.account_holder,
        accountNumber: accountDetail.account_number || accountDetail.account_reference,
        reference: d.reference,
      });
      setStep(STEPS.result);
    } catch (e) { setError(e.message); }
    finally { setApproving(false); }
  };

  const reset = () => {
    setStep(STEPS.search); setSearchQuery(''); setSearchResults([]); setSelectedAccount(null);
    setAccountDetail(null); setOperation('credit'); setAmountDisplay(''); setReason('');
    setAdminRef(''); setPendingAdj(null); setApproveNote(''); setResult(null); setError(''); setIdempotencyKey('');
  };

  const inputCls = 'w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all bg-white';

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#071D36]">Balance Management</h1>
        <p className="text-sm text-[#52657A] mt-0.5">Credit or debit simulated customer accounts with full audit trail.</p>
        <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          <i className="fa-solid fa-flask" /> Simulation only — these balances are not real deposited funds.
        </p>
      </div>

      {/* ── STEP: SEARCH ── */}
      {step === STEPS.search && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-5">
          <h2 className="font-semibold text-[#071D36]">Find Customer Account</h2>
          <div className="relative">
            <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a0aab4] text-sm pointer-events-none" />
            <input
              type="text" value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search by name or account number (e.g. VLX-GBP-00000001)…"
              className={`${inputCls} pl-10`}
              autoFocus
            />
            {searching && <i className="fa-solid fa-spinner fa-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2687B4]" />}
          </div>

          {searchResults.length > 0 && (
            <div className="border border-[#e4e9f0] rounded-xl overflow-hidden divide-y divide-[#f0f3f8]">
              {searchResults.map(acc => (
                <button key={acc.id} onClick={() => handleSelectAccount(acc)}
                  className="w-full flex items-center gap-4 px-5 py-4 hover:bg-[#FAFCFF] transition-colors text-left">
                  <div className="w-9 h-9 rounded-full bg-[#071D36] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                    {(acc.account_holder || acc.customer_name || '?')[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#071D36] truncate">
                      {acc.account_holder || acc.customer_name || 'Customer'}
                    </p>
                    <p className="text-xs text-[#52657A]">{acc.account_number || acc.account_reference} · {acc.currency_code}</p>
                  </div>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(acc.status)}`}>{acc.status}</span>
                  {loadingAccount && selectedAccount?.id === acc.id && <i className="fa-solid fa-spinner fa-spin text-[#2687B4]" />}
                </button>
              ))}
            </div>
          )}

          {searchQuery.length > 1 && !searching && searchResults.length === 0 && (
            <p className="text-sm text-[#52657A] text-center py-4">No accounts found for &ldquo;{searchQuery}&rdquo;</p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      )}

      {/* ── STEP: ACCOUNT VIEW ── */}
      {step === STEPS.account && accountDetail && (
        <div className="space-y-5">
          {/* Account card */}
          <div className="bg-[#071D36] rounded-2xl p-6 text-white">
            <div className="flex items-start justify-between mb-5">
              <div>
                <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Account Holder</p>
                <p className="text-xl font-bold">{accountDetail.account_holder || `${accountDetail.profiles?.first_name || ''} ${accountDetail.profiles?.last_name || ''}`.trim()}</p>
                <p className="text-white/60 text-sm mt-0.5">{accountDetail.display_name || `${accountDetail.currency_code} Account`}</p>
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadge(accountDetail.status)}`}>{accountDetail.status}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-white/8 rounded-xl p-3">
                <p className="text-white/40 text-[10px] uppercase tracking-wider">Account No.</p>
                <p className="text-white font-mono text-sm font-semibold mt-0.5">{accountDetail.account_number || accountDetail.account_reference}</p>
              </div>
              <div className="bg-white/8 rounded-xl p-3">
                <p className="text-white/40 text-[10px] uppercase tracking-wider">Available Balance</p>
                <p className={`text-lg font-bold mt-0.5 ${accountDetail.balance_minor === null ? 'text-white/40' : 'text-white'}`}>
                  {accountDetail.balance_minor !== null ? fmt(accountDetail.balance_minor, accountDetail.currency_code) : '—'}
                </p>
              </div>
              <div className="bg-white/8 rounded-xl p-3">
                <p className="text-white/40 text-[10px] uppercase tracking-wider">Currency</p>
                <p className="text-white font-semibold text-sm mt-0.5">{accountDetail.currency_code}</p>
              </div>
            </div>
          </div>

          {/* Recent adjustments */}
          {accountDetail.recent_adjustments?.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#e4e9f0] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#f0f3f8]">
                <p className="text-sm font-semibold text-[#071D36]">Recent Adjustments</p>
              </div>
              <div className="divide-y divide-[#f0f3f8]">
                {accountDetail.recent_adjustments.map(a => (
                  <div key={a.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <p className="text-xs font-semibold text-[#071D36]">{a.reference}</p>
                      <p className="text-[10px] text-[#52657A] mt-0.5 truncate max-w-xs">{a.reason}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-sm font-bold ${a.operation === 'credit' ? 'text-green-600' : 'text-red-600'}`}>
                        {a.operation === 'credit' ? '+' : '-'}{fmt(a.amount_minor, a.currency_code)}
                      </p>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                        a.status === 'posted' ? 'bg-green-50 text-green-700 border-green-200' :
                        a.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                        'bg-[#F0F3F8] text-[#52657A] border-[#e4e9f0]'
                      }`}>{a.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-4">
            <button onClick={() => { setOperation('credit'); setStep(STEPS.form); setError(''); }}
              className="flex items-center justify-center gap-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold py-4 rounded-2xl transition-colors text-sm shadow-sm">
              <i className="fa-solid fa-circle-plus text-lg" />
              <div className="text-left">
                <p className="font-bold">Credit Account</p>
                <p className="text-xs text-green-200 font-normal">Add funds</p>
              </div>
            </button>
            <button onClick={() => { setOperation('debit'); setStep(STEPS.form); setError(''); }}
              disabled={accountDetail.status === 'frozen' || accountDetail.status === 'closed'}
              className="flex items-center justify-center gap-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-2xl transition-colors text-sm shadow-sm">
              <i className="fa-solid fa-circle-minus text-lg" />
              <div className="text-left">
                <p className="font-bold">Debit Account</p>
                <p className="text-xs text-red-200 font-normal">Remove funds</p>
              </div>
            </button>
          </div>

          <button onClick={reset} className="text-sm text-[#52657A] hover:text-[#071D36] flex items-center gap-1.5 transition-colors">
            <i className="fa-solid fa-arrow-left text-xs" /> Search another account
          </button>
        </div>
      )}

      {/* ── STEP: ADJUSTMENT FORM ── */}
      {step === STEPS.form && accountDetail && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-5">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${operation === 'credit' ? 'bg-green-50' : 'bg-red-50'}`}>
              <i className={`fa-solid ${operation === 'credit' ? 'fa-circle-plus text-green-600' : 'fa-circle-minus text-red-600'} text-xl`} />
            </div>
            <div>
              <h2 className="font-bold text-[#071D36]">{operation === 'credit' ? 'Credit Account' : 'Debit Account'}</h2>
              <p className="text-xs text-[#52657A]">{accountDetail.account_holder} · {accountDetail.account_number}</p>
            </div>
          </div>

          {/* Current balance */}
          <div className="flex items-center justify-between bg-[#F0F3F8] rounded-xl px-4 py-3">
            <span className="text-sm text-[#52657A]">Current balance</span>
            <span className="font-bold text-[#071D36]">{fmt(accountDetail.balance_minor, accountDetail.currency_code)}</span>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Amount <span className="text-[#2687B4]">*</span></label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A] text-sm font-semibold pointer-events-none">{symbol}</span>
              <input type="text" inputMode="decimal"
                value={amountDisplay}
                onChange={e => { setAmountDisplay(e.target.value.replace(/[^0-9.]/g,'')); setError(''); }}
                placeholder="0.00"
                className={`${inputCls} pl-8`}
              />
            </div>
            {amountMinor > 0 && (
              <p className="text-xs text-[#52657A]">
                New balance: <strong className={newBal < 0 ? 'text-red-600' : 'text-[#071D36]'}>{fmt(newBal, accountDetail.currency_code)}</strong>
                {requiresApproval && <span className="ml-2 text-amber-600 font-semibold flex items-center gap-1 inline-flex"><i className="fa-solid fa-triangle-exclamation text-[9px]" />Requires second admin approval</span>}
              </p>
            )}
          </div>

          {/* Reason */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Reason <span className="text-[#2687B4]">*</span></label>
            <textarea value={reason} onChange={e => { setReason(e.target.value); setError(''); }} rows={3}
              placeholder="Provide a clear reason for this adjustment. This will be shown to the customer and recorded in the audit log."
              className={`${inputCls} resize-none`} />
          </div>

          {/* Admin reference */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Admin Reference (optional)</label>
            <input type="text" value={adminRef} onChange={e => setAdminRef(e.target.value)} placeholder="e.g. TICKET-1234" className={inputCls} />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
              <i className="fa-solid fa-circle-xmark mt-0.5 flex-shrink-0" />{error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button onClick={() => setStep(STEPS.account)} className="flex-1 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold py-3 rounded-xl text-sm transition-all">
              <i className="fa-solid fa-arrow-left mr-1.5" />Back
            </button>
            <button onClick={handleSubmitAdjustment} disabled={submitting || !amountMinor || !reason.trim() || newBal < 0}
              className={`flex-1 flex items-center justify-center gap-2 font-semibold py-3 rounded-xl text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-white ${
                operation === 'credit' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
              }`}>
              {submitting ? <><i className="fa-solid fa-spinner fa-spin" />Processing…</> : <>Review Adjustment <i className="fa-solid fa-arrow-right text-xs" /></>}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP: CONFIRM ── */}
      {step === STEPS.confirm && pendingAdj && accountDetail && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <i className="fa-solid fa-circle-exclamation text-amber-600 text-xl" />
            </div>
            <div>
              <h2 className="font-bold text-[#071D36]">Confirm Adjustment</h2>
              <p className="text-xs text-[#52657A]">Please review all details before confirming.</p>
            </div>
          </div>

          {/* Summary table */}
          <div className="bg-[#F0F3F8] rounded-2xl p-5 space-y-3">
            {[
              { label:'Customer',         value: accountDetail.account_holder },
              { label:'Account Number',   value: accountDetail.account_number || accountDetail.account_reference },
              { label:'Account Type',     value: accountDetail.account_type },
              { label:'Currency',         value: accountDetail.currency_code },
              { label:'Current Balance',  value: fmt(accountDetail.balance_minor, accountDetail.currency_code) },
              { label:'Adjustment Type',  value: operation === 'credit' ? '+ Credit' : '− Debit', bold:true, color: operation === 'credit' ? 'text-green-600' : 'text-red-600' },
              { label:'Amount',           value: fmt(amountMinor, accountDetail.currency_code), bold:true },
              { label:'New Balance',      value: fmt(newBal, accountDetail.currency_code), bold:true },
              { label:'Reason',           value: reason },
              { label:'Reference',        value: pendingAdj.reference },
              ...(adminRef ? [{ label:'Admin Ref', value: adminRef }] : []),
            ].map(({ label, value, bold, color }) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <span className="text-xs text-[#52657A] flex-shrink-0">{label}</span>
                <span className={`text-xs text-right break-all ${bold ? 'font-bold' : 'font-medium'} ${color || 'text-[#071D36]'}`}>{value}</span>
              </div>
            ))}
          </div>

          {pendingAdj.requiresApproval && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
              <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
              <span>This adjustment exceeds the approval threshold and requires confirmation from a second administrator.</span>
            </div>
          )}

          {/* Approval note */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">Approval note (optional)</label>
            <input type="text" value={approveNote} onChange={e => setApproveNote(e.target.value)} placeholder="Add a note to the approval record" className={inputCls} />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
              <i className="fa-solid fa-circle-xmark mt-0.5 flex-shrink-0" />{error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={() => setStep(STEPS.form)} className="flex-1 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold py-3 rounded-xl text-sm transition-all">
              <i className="fa-solid fa-arrow-left mr-1.5" />Edit
            </button>
            <button onClick={handleApprove} disabled={approving}
              className={`flex-1 flex items-center justify-center gap-2 font-semibold py-3 rounded-xl text-sm transition-colors disabled:opacity-50 text-white ${
                operation === 'credit' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
              }`}>
              {approving ? <><i className="fa-solid fa-spinner fa-spin" />Applying…</> : <><i className="fa-solid fa-check" />Apply Adjustment</>}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP: RESULT ── */}
      {step === STEPS.result && result && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 border-2 border-green-200 mx-auto">
            <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
          </div>
          <div>
            <p className="text-xl font-bold text-[#071D36]">Simulated Adjustment Applied</p>
            <p className="text-sm text-[#52657A] mt-1">Reference: <strong className="text-[#071D36] font-mono">{result.reference}</strong></p>
          </div>

          <div className="bg-[#F0F3F8] rounded-2xl p-5 space-y-2.5 text-left">
            {[
              { label:'Customer',       value: result.accountHolder },
              { label:'Account',        value: result.accountNumber },
              { label:'Operation',      value: result.operation === 'credit' ? 'Credit' : 'Debit' },
              { label:'Amount',         value: fmt(result.amountMinor, result.currency) },
              { label:'Previous Balance', value: fmt(result.previousBalance, result.currency) },
              { label:'New Balance',    value: fmt(result.newBalance, result.currency) },
              { label:'Reference',      value: result.reference },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <span className="text-xs text-[#52657A]">{label}</span>
                <span className="text-xs font-semibold text-[#071D36] text-right break-all">{value}</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#52657A]">The customer has been notified and the transaction appears in their history.</p>

          <div className="flex gap-3 justify-center">
            <button onClick={() => { setStep(STEPS.account); setPendingAdj(null); setAmountDisplay(''); setReason(''); setAdminRef(''); setApproveNote(''); setResult(null); setError(''); }}
              className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-5 py-2.5 rounded-xl text-sm transition-all">
              Another Adjustment
            </button>
            <button onClick={reset}
              className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
              <i className="fa-solid fa-magnifying-glass text-xs" />New Search
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
