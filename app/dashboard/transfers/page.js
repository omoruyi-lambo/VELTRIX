'use client';

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';

const CURRENCIES = ['GBP','USD','EUR','CAD','CHF','NGN','AUD','SGD'];
const CURRENCY_SYMBOLS = { GBP:'£', USD:'$', EUR:'€', CAD:'C$', CHF:'Fr', NGN:'₦', AUD:'A$', SGD:'S$' };

function formatMinor(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[currency] || currency;
  return `${sym}${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const SIM_NOTICE = 'VELTRIX DEMO: Transfers are simulated for demonstration purposes. No real funds are moved.';

const STEPS = ['details', 'review', 'success'];

export default function TransfersPage() {
  const [step,            setStep]            = useState('details');
  const [transferType,    setTransferType]    = useState('internal');
  const [accounts,        setAccounts]        = useState([]);
  const [beneficiaries,   setBeneficiaries]   = useState([]);
  const [simBalances,     setSimBalances]      = useState({});
  const [loading,         setLoading]         = useState(true);
  const [submitting,      setSubmitting]      = useState(false);
  const [error,           setError]           = useState('');
  const [result,          setResult]          = useState(null);
  const [fxData,          setFxData]          = useState(null);
  const [fxLoading,       setFxLoading]       = useState(false);
  const [showAddBenef,    setShowAddBenef]    = useState(false);
  const [savingBenef,     setSavingBenef]     = useState(false);

  // Form state
  const [form, setForm] = useState({
    senderAccountId:       '',
    amountMinor:           '',
    amountDisplay:         '',
    destinationCurrency:   'GBP',
    description:           '',
    transferReference:     '',
    beneficiaryId:         '',
    // Internal
    recipientAccountId:    '',
    // International
    recipientName:         '',
    recipientAccountNumber:'',
    recipientBankName:     '',
    recipientCountry:      '',
    recipientIban:         '',
    recipientBic:          '',
  });

  // New beneficiary form
  const [newBenef, setNewBenef] = useState({
    nickname: '', recipientName: '', bankName: '', accountNumber: '',
    sortCode: '', iban: '', bic: '', currencyCode: 'GBP', countryCode: '',
  });

  const getToken = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  // Load accounts and beneficiaries
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }

    async function load() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoading(false); return; }

      const [{ data: accts }, { data: benefs }] = await Promise.all([
        supabase.from('financial_accounts').select('id, account_number, currency_code, status, display_name').eq('user_id', session.user.id).in('status', ['active','pending']),
        supabase.from('beneficiaries').select('*').eq('user_id', session.user.id).eq('is_active', true).order('created_at', { ascending: false }),
      ]);

      setAccounts(accts || []);
      setBeneficiaries(benefs || []);

      // Load sim balances
      const token = session.access_token;
      const balPromises = (accts || []).map(async (acc) => {
        const res = await fetch(`/api/transfers/balance?accountId=${acc.id}`, { headers: { Authorization: `Bearer ${token}` } });
        const d   = await res.json();
        return [acc.id, d.balance];
      });
      const balResults = await Promise.all(balPromises);
      const balMap = {};
      balResults.forEach(([id, bal]) => { balMap[id] = bal; });
      setSimBalances(balMap);

      if (accts?.length > 0) {
        setForm(f => ({ ...f, senderAccountId: accts[0].id, destinationCurrency: accts[0].currency_code }));
      }
      setLoading(false);
    }
    load();
  }, []);

  // Fetch FX when sender/amount/currency changes
  useEffect(() => {
    const senderAcc = accounts.find(a => a.id === form.senderAccountId);
    if (!senderAcc || !form.amountDisplay) { setFxData(null); return; }

    const amountMinor = Math.round(parseFloat(form.amountDisplay.replace(/,/g,'')) * 100);
    if (!amountMinor || amountMinor <= 0) { setFxData(null); return; }

    setFxLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res  = await fetch(`/api/transfers/fx?from=${senderAcc.currency_code}&to=${form.destinationCurrency}&amount=${amountMinor}`);
        const data = await res.json();
        setFxData(data);
      } catch { setFxData(null); }
      finally { setFxLoading(false); }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.senderAccountId, form.amountDisplay, form.destinationCurrency, accounts]);

  // Auto-fill from beneficiary
  useEffect(() => {
    if (!form.beneficiaryId) return;
    const benef = beneficiaries.find(b => b.id === form.beneficiaryId);
    if (!benef) return;
    if (benef.recipient_type === 'internal' && benef.veltrix_account_id) {
      setTransferType('internal');
      setForm(f => ({ ...f, recipientAccountId: benef.veltrix_account_id, destinationCurrency: benef.currency_code }));
    } else {
      setTransferType('international');
      setForm(f => ({
        ...f,
        recipientName:          benef.recipient_name,
        recipientAccountNumber: benef.account_number || '',
        recipientBankName:      benef.bank_name || '',
        recipientCountry:       benef.country_code || '',
        recipientIban:          benef.iban || '',
        recipientBic:           benef.bic || '',
        destinationCurrency:    benef.currency_code,
      }));
    }
  }, [form.beneficiaryId, beneficiaries]);

  const set = (key) => (e) => {
    setForm(f => ({ ...f, [key]: e.target.value }));
    setError('');
  };

  const handleAmountChange = (e) => {
    const raw   = e.target.value.replace(/[^0-9.]/g, '');
    setForm(f => ({ ...f, amountDisplay: raw, amountMinor: Math.round(parseFloat(raw || '0') * 100) }));
    setError('');
  };

  const senderAccount = accounts.find(a => a.id === form.senderAccountId);
  const simBalance    = simBalances[form.senderAccountId];
  const amountMinor   = Math.round(parseFloat(form.amountDisplay || '0') * 100);

  const validateForm = () => {
    if (!form.senderAccountId)  return 'Please select a source account.';
    if (!amountMinor || amountMinor <= 0) return 'Please enter a valid amount.';
    if (simBalance !== null && simBalance !== undefined && fxData && amountMinor + (fxData.feeMinor||0) > simBalance) {
      return `Insufficient simulated balance. Available: ${formatMinor(simBalance, senderAccount?.currency_code)}`;
    }
    if (transferType === 'internal' && !form.recipientAccountId) return 'Please enter a recipient account ID.';
    if (transferType === 'international' && !form.recipientName?.trim()) return 'Please enter the recipient name.';
    return null;
  };

  const handleReview = () => {
    const err = validateForm();
    if (err) { setError(err); return; }
    setStep('review');
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');

      const payload = {
        transferType,
        senderAccountId:        form.senderAccountId,
        amountMinor,
        destinationCurrency:    form.destinationCurrency,
        description:            form.description || undefined,
        transferReference:      form.transferReference || undefined,
        beneficiaryId:          form.beneficiaryId || undefined,
        ...(transferType === 'internal' ? {
          recipientAccountId: form.recipientAccountId,
          recipientName:      form.recipientName || 'VELTRIX Customer',
        } : {
          recipientName:          form.recipientName,
          recipientAccountNumber: form.recipientAccountNumber || undefined,
          recipientBankName:      form.recipientBankName || undefined,
          recipientCountry:       form.recipientCountry || undefined,
          recipientIban:          form.recipientIban || undefined,
          recipientBic:           form.recipientBic || undefined,
        }),
      };

      const res  = await fetch('/api/transfers', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || data.error) throw new Error(data.error || 'Transfer failed.');

      setResult(data);
      setStep('success');
    } catch (err) {
      setError(err.message);
      setStep('details');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveBeneficiary = async () => {
    if (!newBenef.nickname || !newBenef.recipientName) return;
    setSavingBenef(true);
    try {
      const token = await getToken();
      const res   = await fetch('/api/transfers/beneficiaries', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({
          nickname:      newBenef.nickname,
          recipientName: newBenef.recipientName,
          recipientType: 'external',
          bankName:      newBenef.bankName || undefined,
          accountNumber: newBenef.accountNumber || undefined,
          sortCode:      newBenef.sortCode || undefined,
          iban:          newBenef.iban || undefined,
          bic:           newBenef.bic || undefined,
          currencyCode:  newBenef.currencyCode,
          countryCode:   newBenef.countryCode || undefined,
        }),
      });
      const data = await res.json();
      if (data.beneficiary) {
        setBeneficiaries(prev => [data.beneficiary, ...prev]);
        setShowAddBenef(false);
        setNewBenef({ nickname:'', recipientName:'', bankName:'', accountNumber:'', sortCode:'', iban:'', bic:'', currencyCode:'GBP', countryCode:'' });
      }
    } finally { setSavingBenef(false); }
  };

  const inputCls = 'w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all bg-white';

  if (loading) {
    return (
      <div className="max-w-2xl animate-pulse space-y-4">
        <div className="h-16 bg-white rounded-2xl border border-[#e4e9f0]" />
        <div className="h-80 bg-white rounded-2xl border border-[#e4e9f0]" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader icon="fa-solid fa-arrow-right-arrow-left" title="Send Money" subtitle="Simulated transfers — no real funds are moved." breadcrumb={[{ label: 'Transfers' }]} />

      {/* Simulation notice */}
      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
        <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
        <span><strong>VELTRIX DEMO:</strong> {SIM_NOTICE}</span>
      </div>

      {/* ── STEP: DETAILS ── */}
      {step === 'details' && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-5">

          {/* Transfer type */}
          <div>
            <label className="text-sm font-medium text-[#071D36] mb-2 block">Transfer type</label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'internal',      label: 'VELTRIX to VELTRIX', icon: 'fa-solid fa-arrow-right-arrow-left' },
                { key: 'international', label: 'International',       icon: 'fa-solid fa-globe' },
              ].map(t => (
                <button key={t.key} type="button" onClick={() => setTransferType(t.key)}
                  className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-sm font-medium transition-all ${
                    transferType === t.key
                      ? 'border-[#2687B4] bg-[#DCECF7] text-[#071D36]'
                      : 'border-[#dce3ec] text-[#52657A] hover:border-[#b8d8ef]'
                  }`}>
                  <i className={`${t.icon} text-[#2687B4]`} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Source account */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[#071D36]">From account <span className="text-[#2687B4]">*</span></label>
            <select value={form.senderAccountId} onChange={set('senderAccountId')} className={inputCls}>
              <option value="">Select account</option>
              {accounts.map(acc => (
                <option key={acc.id} value={acc.id}>
                  {acc.display_name || acc.currency_code} — {acc.account_number || acc.id.slice(0,8)}
                  {simBalances[acc.id] !== undefined ? ` (${formatMinor(simBalances[acc.id], acc.currency_code)} available)` : ''}
                </option>
              ))}
            </select>
            {senderAccount && simBalance !== null && simBalance !== undefined && (
              <p className="text-xs text-[#52657A] flex items-center gap-1.5">
                <i className="fa-solid fa-wallet text-[#2687B4] text-[9px]" />
                Simulated balance: <strong className="text-[#071D36]">{formatMinor(simBalance, senderAccount.currency_code)}</strong>
              </p>
            )}
          </div>

          {/* Beneficiary selector */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[#071D36]">Saved beneficiary (optional)</label>
              <button onClick={() => setShowAddBenef(!showAddBenef)} className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] transition-colors flex items-center gap-1">
                <i className="fa-solid fa-plus text-[9px]" /> Add new
              </button>
            </div>
            <select value={form.beneficiaryId} onChange={set('beneficiaryId')} className={inputCls}>
              <option value="">Enter details manually</option>
              {beneficiaries.map(b => <option key={b.id} value={b.id}>{b.nickname} — {b.recipient_name}</option>)}
            </select>
          </div>

          {/* Add beneficiary form */}
          {showAddBenef && (
            <div className="bg-[#F0F3F8] rounded-xl p-5 space-y-3 border border-[#e4e9f0]">
              <p className="text-xs font-semibold text-[#071D36] uppercase tracking-wider">New Beneficiary</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key:'nickname',      label:'Nickname',      placeholder:'e.g. Dad',           required:true },
                  { key:'recipientName', label:'Full Name',     placeholder:'John Smith',          required:true },
                  { key:'bankName',      label:'Bank Name',     placeholder:'Barclays' },
                  { key:'accountNumber', label:'Account No.',   placeholder:'12345678' },
                  { key:'iban',          label:'IBAN',          placeholder:'GB29NWBK...' },
                  { key:'bic',           label:'BIC/SWIFT',     placeholder:'BARCGB22' },
                ].map(({ key, label, placeholder, required }) => (
                  <div key={key} className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-[#071D36]">{label}{required && <span className="text-[#2687B4] ml-0.5">*</span>}</label>
                    <input type="text" value={newBenef[key]} onChange={e => setNewBenef(n => ({ ...n, [key]: e.target.value }))} placeholder={placeholder} className="w-full rounded-lg border border-[#dce3ec] text-xs px-3 py-2 outline-none focus:border-[#2687B4] bg-white" />
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <select value={newBenef.currencyCode} onChange={e => setNewBenef(n => ({ ...n, currencyCode: e.target.value }))} className="rounded-lg border border-[#dce3ec] text-xs px-3 py-2 outline-none focus:border-[#2687B4] bg-white">
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <button onClick={handleSaveBeneficiary} disabled={savingBenef || !newBenef.nickname || !newBenef.recipientName}
                  className="flex items-center gap-1.5 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                  {savingBenef ? <><i className="fa-solid fa-spinner fa-spin" /> Saving…</> : <><i className="fa-solid fa-floppy-disk" /> Save</>}
                </button>
                <button onClick={() => setShowAddBenef(false)} className="text-xs text-[#52657A] hover:text-[#071D36] px-3">Cancel</button>
              </div>
            </div>
          )}

          {/* Recipient details */}
          {transferType === 'internal' ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#071D36]">Recipient Account ID <span className="text-[#2687B4]">*</span></label>
              <input type="text" value={form.recipientAccountId} onChange={set('recipientAccountId')} placeholder="Paste recipient's VELTRIX account ID" className={inputCls} />
              <p className="text-xs text-[#52657A]">The recipient must share their VELTRIX account ID with you.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key:'recipientName',          label:'Recipient Name',     placeholder:'John Smith',        required:true },
                  { key:'recipientBankName',       label:'Bank Name',          placeholder:'Barclays' },
                  { key:'recipientAccountNumber',  label:'Account Number',     placeholder:'12345678' },
                  { key:'recipientCountry',        label:'Country',            placeholder:'United Kingdom' },
                  { key:'recipientIban',           label:'IBAN',               placeholder:'GB29NWBK...' },
                  { key:'recipientBic',            label:'BIC/SWIFT',          placeholder:'BARCGB22' },
                ].map(({ key, label, placeholder, required }) => (
                  <div key={key} className="flex flex-col gap-1.5">
                    <label className="text-sm font-medium text-[#071D36]">{label}{required && <span className="text-[#2687B4] ml-0.5">*</span>}</label>
                    <input type="text" value={form[key]} onChange={set(key)} placeholder={placeholder} className={inputCls} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Amount */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#071D36]">Amount <span className="text-[#2687B4]">*</span></label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A] text-sm font-semibold">
                  {CURRENCY_SYMBOLS[senderAccount?.currency_code] || ''}
                </span>
                <input type="text" inputMode="decimal" value={form.amountDisplay} onChange={handleAmountChange} placeholder="0.00"
                  className={`${inputCls} pl-8`} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#071D36]">Destination Currency</label>
              <select value={form.destinationCurrency} onChange={set('destinationCurrency')} className={inputCls}>
                {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* FX preview */}
          {fxData && form.amountDisplay && (
            <div className="bg-[#F0F3F8] rounded-xl p-4 space-y-2 text-sm">
              <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-2">Transfer Summary (Simulated)</p>
              <div className="flex justify-between"><span className="text-[#52657A]">You send</span><span className="font-semibold text-[#071D36]">{formatMinor(amountMinor, senderAccount?.currency_code)}</span></div>
              {senderAccount?.currency_code !== form.destinationCurrency && (
                <div className="flex justify-between"><span className="text-[#52657A]">Rate (demo)</span><span className="text-[#071D36]">1 {senderAccount?.currency_code} = {fxData.rate?.toFixed(4)} {form.destinationCurrency}</span></div>
              )}
              <div className="flex justify-between"><span className="text-[#52657A]">Sim fee ({fxData.feePercent}%)</span><span className="text-[#071D36]">{formatMinor(fxData.feeMinor, senderAccount?.currency_code)}</span></div>
              <div className="border-t border-[#e4e9f0] pt-2 flex justify-between"><span className="text-[#52657A]">Total deducted</span><span className="font-bold text-[#071D36]">{formatMinor(fxData.totalDebitMinor, senderAccount?.currency_code)}</span></div>
              <div className="flex justify-between"><span className="text-[#52657A]">Recipient gets</span><span className="font-bold text-green-700">{formatMinor(fxData.creditMinor, form.destinationCurrency)}</span></div>
            </div>
          )}

          {/* Optional fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#071D36]">Description (optional)</label>
              <input type="text" value={form.description} onChange={set('description')} placeholder="e.g. Rent payment" className={inputCls} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#071D36]">Your reference (optional)</label>
              <input type="text" value={form.transferReference} onChange={set('transferReference')} placeholder="e.g. INV-001" className={inputCls} />
            </div>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
              <i className="fa-solid fa-circle-xmark mt-0.5 flex-shrink-0" />
              {error}
            </div>
          )}

          <button onClick={handleReview}
            className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3.5 rounded-xl transition-colors text-sm">
            Review Transfer <i className="fa-solid fa-arrow-right text-xs" />
          </button>
        </div>
      )}

      {/* ── STEP: REVIEW ── */}
      {step === 'review' && fxData && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-5">
          <h2 className="text-lg font-bold text-[#071D36]">Review Transfer</h2>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 flex items-start gap-2">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 flex-shrink-0" />
            <strong>VELTRIX DEMO:</strong>&nbsp;{SIM_NOTICE}
          </div>

          <div className="space-y-3">
            {[
              { label: 'Transfer type',    value: transferType === 'internal' ? 'VELTRIX Internal' : 'International' },
              { label: 'From',             value: `${senderAccount?.display_name || senderAccount?.currency_code} (${senderAccount?.account_number || senderAccount?.id?.slice(0,8)})` },
              { label: 'Recipient',        value: transferType === 'internal' ? form.recipientAccountId : form.recipientName },
              ...(transferType === 'international' && form.recipientBankName ? [{ label: 'Bank', value: form.recipientBankName }] : []),
              ...(form.description ? [{ label: 'Description', value: form.description }] : []),
              { label: 'Amount', value: formatMinor(amountMinor, senderAccount?.currency_code), bold: true },
              ...(senderAccount?.currency_code !== form.destinationCurrency
                ? [{ label: 'Exchange rate (demo)', value: `1 ${senderAccount?.currency_code} = ${fxData.rate?.toFixed(4)} ${form.destinationCurrency}` }]
                : []),
              { label: `Simulated fee (${fxData.feePercent}%)`, value: formatMinor(fxData.feeMinor, senderAccount?.currency_code) },
              { label: 'Total deducted', value: formatMinor(fxData.totalDebitMinor, senderAccount?.currency_code), bold: true },
              { label: 'Recipient receives', value: formatMinor(fxData.creditMinor, form.destinationCurrency), bold: true, green: true },
            ].map(({ label, value, bold, green }) => (
              <div key={label} className="flex items-start justify-between gap-4 py-2.5 border-b border-[#f0f3f8] last:border-0">
                <span className="text-sm text-[#52657A]">{label}</span>
                <span className={`text-sm text-right ${bold ? 'font-bold' : 'font-medium'} ${green ? 'text-green-700' : 'text-[#071D36]'}`}>{value}</span>
              </div>
            ))}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
              <i className="fa-solid fa-circle-xmark mt-0.5 flex-shrink-0" />{error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={() => setStep('details')} className="flex-1 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold py-3 rounded-xl text-sm transition-all">
              <i className="fa-solid fa-arrow-left mr-1.5" /> Edit
            </button>
            <button onClick={handleSubmit} disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] disabled:opacity-55 text-white font-semibold py-3 rounded-xl text-sm transition-colors">
              {submitting ? <><i className="fa-solid fa-spinner fa-spin" /> Processing…</> : 'Confirm Transfer'}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP: SUCCESS ── */}
      {step === 'success' && result && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-50 border-2 border-green-200 mx-auto">
            <i className="fa-solid fa-circle-check text-green-500 text-3xl" />
          </div>
          <div>
            <p className="text-xl font-bold text-[#071D36] mb-1">Simulated transfer complete</p>
            <p className="text-sm text-[#52657A]">Reference: <strong className="text-[#071D36] font-mono">{result.reference}</strong></p>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
            <strong>VELTRIX DEMO:</strong> {SIM_NOTICE}
          </div>
          <div className="flex gap-3 justify-center">
            <button onClick={() => { setStep('details'); setResult(null); setForm(f => ({ ...f, amountDisplay:'', amountMinor:'', recipientAccountId:'', recipientName:'' })); }}
              className="inline-flex items-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold px-5 py-2.5 rounded-xl text-sm transition-all">
              New Transfer
            </button>
            <Link href="/dashboard/transactions" className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">
              View History <i className="fa-solid fa-arrow-right text-xs" />
            </Link>
          </div>
        </div>
      )}

      {/* Accounts missing notice */}
      {!loading && accounts.length === 0 && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-8 text-center">
          <i className="fa-solid fa-wallet text-[#DCECF7] text-4xl mb-3" />
          <p className="font-semibold text-[#071D36] mb-2">No active accounts found</p>
          <p className="text-sm text-[#52657A] mb-5">You need an active account with a simulated balance to make transfers.</p>
          <Link href="/dashboard/accounts" className="inline-flex items-center gap-2 bg-[#071D36] text-white font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-[#102B48] transition-colors">
            View Accounts <i className="fa-solid fa-arrow-right text-xs" />
          </Link>
        </div>
      )}
    </div>
  );
}
