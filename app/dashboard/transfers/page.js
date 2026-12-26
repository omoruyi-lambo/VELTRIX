'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { useState, useEffect, useCallback } from 'react';
import PageHeader from '@/components/dashboard/PageHeader';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';
import Link from 'next/link';
import { INTERNATIONAL_DESTINATIONS, getRecipientRequirements, validateRecipientBankDetails, maskAccountIdentifier } from '@/lib/internationalTransfers';
import { validateIbanDetailed, normalizeIban, formatIban, maskIban } from '@/lib/iban';
import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, CURRENCY_CONFIG, formatMinor, sortAccountsByCurrency } from '@/lib/currencies';
import { getTransferStatusPresentation } from '@/lib/transferStatus';

const CURRENCIES = SUPPORTED_CURRENCIES;
const CURRENCY_SYMBOLS = Object.fromEntries(SUPPORTED_CURRENCIES.map(code => [code, CURRENCY_CONFIG[code].symbol]));

function fmt(minor, currency) {
  if (minor === null || minor === undefined) return '—';
  const sym = CURRENCY_SYMBOLS[currency] || currency + ' ';
  return formatMinor(minor, currency);
}

const inputCls = 'w-full rounded-xl border border-[#dce3ec] text-sm text-[#071D36] placeholder-[#a0aab4] px-4 py-3 outline-none focus:border-[#2687B4] focus:ring-2 focus:ring-[#DCECF7] transition-all bg-white';

export default function TransfersPage() {
  const [step,          setStep]          = useState('details'); // details | review | success
  const [transferType,  setTransferType]  = useState('internal');
  const [accounts,      setAccounts]      = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [balances,      setBalances]      = useState({});
  const [loading,       setLoading]       = useState(true);
  const [submitting,    setSubmitting]    = useState(false);
  const [error,         setError]         = useState('');
  const [result,        setResult]        = useState(null);
  const [fxData,        setFxData]        = useState(null);
  const [fxLoading,     setFxLoading]     = useState(false);
  const [showBenefForm, setShowBenefForm] = useState(false);
  const [savingBenef,   setSavingBenef]   = useState(false);

  // Recipient lookup state (internal transfers)
  const [recipientNumber,  setRecipientNumber]  = useState('');
  const [recipientLookup,  setRecipientLookup]  = useState(null); // { accountId, accountHolder, currencyCode, accountNumber }
  const [lookingUp,        setLookingUp]         = useState(false);
  const [lookupError,      setLookupError]       = useState('');

  // Saved beneficiary directory lookup (international / external transfers)
  const [ibanInput,    setIbanInput]    = useState('');
  const [ibanLookup,   setIbanLookup]   = useState({ status: 'idle', beneficiary: null, message: '' });
  const [manualMode,   setManualMode]   = useState(false);

  const [form, setForm] = useState({
    senderAccountId:        '',
    amountDisplay:          '',
    destinationCurrency:    DEFAULT_CURRENCY,
    description:            '',
    transferReference:      '',
    beneficiaryId:          '',
    // International only
    recipientName:          '',
    recipientAccountNumber: '',
    recipientBankName:      '',
    recipientCountry:       '',
    recipientIban:          '',
    recipientBic:           '',
    recipientCountryCode:   '',
    recipientRoutingCode:   '',
    recipientInstitutionNumber: '',
    recipientTransitNumber: '',
    recipientRoutingType:   '',
    recipientBankAddress:   '',
    recipientCity:          '',
    recipientPostalCode:    '',
    beneficiaryDirectoryId: '',
  });

  const [newBenef, setNewBenef] = useState({
    nickname:'', recipientName:'', bankName:'', accountNumber:'',
    iban:'', bic:'', currencyCode:DEFAULT_CURRENCY, countryCode:'',
  });

  const [bankLookup, setBankLookup] = useState(null);
  const [bankLookupLoading, setBankLookupLoading] = useState(false);
  const [directoryBanks, setDirectoryBanks] = useState([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [directoryAvailable, setDirectoryAvailable] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [selectedBank, setSelectedBank] = useState(null);
  const [submissionIdempotencyKey, setSubmissionIdempotencyKey] = useState('');
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState('');

  const getToken = useCallback(async () => {
    const sb = getSupabaseBrowserClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session?.access_token || null;
  }, []);

  // Initial load
  // Load account and beneficiary records for the authenticated customer.
  useEffect(() => {
    const sb = getSupabaseBrowserClient();
    if (!sb) { setLoading(false); return; }
    async function load() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) { setLoading(false); return; }
      const tok = session.access_token;

      const [{ data: accts }, { data: benefs }] = await Promise.all([
        sb.from('financial_accounts')
          .select('id, account_number, currency_code, status, display_name, account_holder')
          .eq('user_id', session.user.id)
          .in('status', ['active','pending']),
        sb.from('beneficiaries')
          .select('*').eq('user_id', session.user.id).eq('is_active', true)
          .order('created_at', { ascending: false }),
      ]);

      const orderedAccounts = sortAccountsByCurrency(accts || []);
      setAccounts(orderedAccounts);
      setBeneficiaries(benefs || []);

      // Load balances
      const balMap = {};
      await Promise.all((accts || []).map(async acc => {
        const r = await fetch(`/api/transfers/balance?accountId=${acc.id}`, { headers: { Authorization: `Bearer ${tok}` } });
        const d = await r.json().catch(() => ({}));
        balMap[acc.id] = d.balance ?? null;
      }));
      setBalances(balMap);

      if (orderedAccounts.length) {
        setForm(f => ({ ...f, senderAccountId: orderedAccounts[0].id, destinationCurrency: orderedAccounts[0].currency_code }));
      }
      setLoading(false);
    }
    load();
  }, []);

  // External processing is owned by the database worker. Poll only for the
  // display update so closing or refreshing the browser never interrupts it.
  useEffect(() => {
    const transfer = result?.transfer;
    if (step !== 'success' || !transfer?.id || transfer.transfer_type === 'internal' ||
        !['processing', 'sent_to_intermediary', 'received_by_destination', 'compliance_review'].includes(transfer.status)) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const tok = await getToken();
        const response = await fetch(`/api/transfers/${transfer.id}`, { headers: { Authorization: `Bearer ${tok || ''}` } });
        const data = await response.json().catch(() => ({}));
        if (active && response.ok && data.transfer) setResult(previous => previous ? { ...previous, transfer: data.transfer, status: data.transfer.status } : previous);
      } catch { /* the next poll will retry */ }
    };
    const timer = setInterval(refresh, 2000);
    refresh();
    return () => { active = false; clearInterval(timer); };
  }, [step, result, getToken]);

  // FX calculation on amount / currency change
  // Synchronize the FX quote with account, amount, and currency inputs.
  useEffect(() => {
    const sender = accounts.find(a => a.id === form.senderAccountId);
    if (!sender || !form.amountDisplay) { setFxData(null); return; }
    const minor = Math.round(parseFloat(form.amountDisplay.replace(/,/g,'')) * 100);
    if (!minor || minor <= 0) { setFxData(null); return; }
    setFxLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/transfers/fx?from=${sender.currency_code}&to=${form.destinationCurrency}&amount=${minor}`);
        const data = await r.json();
        setFxData(r.ok ? data : { error: data.error || 'Exchange rate unavailable.' });
      } catch { setFxData({ error: 'Exchange rate unavailable. Please try again later.' }); }
      finally { setFxLoading(false); }
    }, 400);
    return () => clearTimeout(t);
  }, [form.senderAccountId, form.amountDisplay, form.destinationCurrency, accounts]);

  // Auto-fill from beneficiary
  // Populate the form when a saved beneficiary is selected.
  useEffect(() => {
    if (!form.beneficiaryId) return;
    const b = beneficiaries.find(x => x.id === form.beneficiaryId);
    if (!b) return;
    if (b.recipient_type === 'internal' && b.veltrix_account_id) {
      setTransferType('internal');
    } else {
            setTransferType('international');
      setManualMode(true);
      setIbanInput(b.iban || '');
      setIbanLookup({ status: 'idle', beneficiary: null, message: '' });
      setForm(f => ({
        ...f,
        beneficiaryDirectoryId: '',
        recipientName:          b.recipient_name,
        recipientAccountNumber: b.account_number || '',
        recipientBankName:      b.bank_name || '',
        recipientCountry:       INTERNATIONAL_DESTINATIONS[b.country_code]?.name || b.country_code || '',
        recipientCountryCode:   b.country_code || '',
        recipientIban:          b.iban || '',
        recipientBic:           b.bic || '',
        recipientRoutingCode:   b.sort_code || '',
        recipientInstitutionNumber: b.metadata?.institutionNumber || '',
        recipientTransitNumber: b.metadata?.transitNumber || '',
        recipientRoutingType:   b.metadata?.routingType || '',
        recipientCity:          '',
        recipientPostalCode:    '',
        destinationCurrency:    b.currency_code,
      }));
    }
  }, [form.beneficiaryId, beneficiaries]);

  // Automatic saved beneficiary lookup by IBAN (debounced, validated before querying).
  useEffect(() => {
    if (transferType === 'internal' || manualMode) return undefined;
    const raw = ibanInput.trim();
    const clearDirectoryFields = () => setForm(f => (f.beneficiaryDirectoryId
      ? { ...f, beneficiaryDirectoryId: '', recipientName: '', recipientIban: '', recipientBankName: '', recipientBic: '', recipientBankAddress: '', recipientCity: '', recipientPostalCode: '', recipientCountry: '', recipientCountryCode: '', recipientRoutingCode: '', recipientInstitutionNumber: '', recipientTransitNumber: '', recipientRoutingType: '' }
      : f));
    if (!raw) {
      setIbanLookup({ status: 'idle', beneficiary: null, message: '' });
      return undefined;
    }
    const check = validateIbanDetailed(raw);
    if (!check.valid) {
      setIbanLookup({ status: 'invalid', beneficiary: null, message: check.error });
      clearDirectoryFields();
      return undefined;
    }
    let cancelled = false;
    setIbanLookup({ status: 'loading', beneficiary: null, message: '' });
    const timer = setTimeout(async () => {
      try {
        const tok = await getToken();
        if (!tok) { if (!cancelled) setIbanLookup({ status: 'error', beneficiary: null, message: 'Please sign in again to look up a beneficiary.' }); return; }
        const response = await fetch(`/api/transfers/beneficiary-lookup?iban=${encodeURIComponent(check.normalized)}`, {
          headers: { Authorization: `Bearer ${tok}` },
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && data.status === 'found' && data.beneficiary) {
          const b = data.beneficiary;
          setIbanLookup({ status: 'found', beneficiary: b, message: '' });
          setForm(f => ({
            ...f,
            beneficiaryDirectoryId: b.id,
            recipientName: b.beneficiaryName,
            recipientIban: b.iban,
            recipientBankName: b.bankName,
            recipientBic: b.bicSwift || '',
            recipientBankAddress: b.bankAddress || '',
            recipientCity: b.city || '',
            recipientPostalCode: b.postalCode || '',
            recipientCountry: b.country || '',
            recipientCountryCode: b.countryCode || '',
            recipientRoutingCode: '',
            recipientInstitutionNumber: '',
            recipientTransitNumber: '',
            recipientRoutingType: '',
            destinationCurrency: b.currency || f.destinationCurrency,
          }));
          setSelectedBank(null);
          setBankLookup(null);
          return;
        }
        const notFound = response.status === 404 || data.status === 'not_found';
        setIbanLookup({
          status: notFound ? 'not_found' : 'error',
          beneficiary: null,
          message: data.error || (notFound ? 'Beneficiary not found.' : 'Beneficiary lookup failed. Please try again.'),
        });
        clearDirectoryFields();
      } catch {
        if (!cancelled) {
          setIbanLookup({ status: 'error', beneficiary: null, message: 'Beneficiary lookup is unavailable right now. Please try again.' });
        }
      }
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [ibanInput, transferType, manualMode, getToken]);

  // Account number lookup for internal transfers
  const handleLookup = useCallback(async () => {
    if (!recipientNumber.trim()) return;
    setLookingUp(true);
    setLookupError('');
    setRecipientLookup(null);
    try {
      const tok = await getToken();
      const r   = await fetch(`/api/transfers/lookup?accountNumber=${encodeURIComponent(recipientNumber.trim().toUpperCase())}`, {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const d = await r.json();
      if (!r.ok || d.error) { setLookupError(d.error || 'Account not found.'); return; }
      setRecipientLookup(d);
      setForm(f => ({ ...f, destinationCurrency: d.currencyCode }));
    } catch { setLookupError('Lookup failed. Please try again.'); }
    finally { setLookingUp(false); }
  }, [recipientNumber, getToken]);

  const handleBankLookup = useCallback(async () => {
    if (!form.recipientCountryCode) return;
    setBankLookupLoading(true);
    setBankLookup(null);
    try {
      const tok = await getToken();
      const response = await fetch('/api/transfers/bank-lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
        body: JSON.stringify({ countryCode: form.recipientCountryCode, bic: form.recipientBic, iban: form.recipientIban, routingCode: form.recipientRoutingCode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Bank lookup failed.');
      setBankLookup(data);
    } catch (lookupError) {
      setBankLookup({ status: 'provider_error', bank: null, message: lookupError.message });
    } finally {
      setBankLookupLoading(false);
    }
  }, [form.recipientCountryCode, form.recipientBic, form.recipientIban, form.recipientRoutingCode, getToken]);

  const handleCountryChange = (event) => {
    const code = event.target.value;
    setForm(f => ({ ...f, recipientCountryCode: code, recipientCountry: INTERNATIONAL_DESTINATIONS[code]?.name || '', destinationCurrency: INTERNATIONAL_DESTINATIONS[code]?.currency || f.destinationCurrency, recipientBankName: '', recipientBic: '', recipientRoutingCode: '', recipientInstitutionNumber: '', recipientTransitNumber: '', recipientRoutingType: '', recipientIban: '', recipientAccountNumber: '' }));
    setSelectedBank(null);
    setDirectoryBanks([]);
    setDirectoryError('');
    setBankSearch('');
    setBankLookup(null);
  };

  useEffect(() => {
    if (transferType === 'internal' || !form.recipientCountryCode) {
      setDirectoryBanks([]); setDirectoryAvailable(false); setDirectoryError(''); return;
    }
    let cancelled = false;
    async function loadBanks() {
      setDirectoryLoading(true); setDirectoryError(''); setDirectoryBanks([]); setDirectoryAvailable(false);
      try {
        const token = await getToken();
        const response = await fetch(`/api/transfers/banks?countryCode=${encodeURIComponent(form.recipientCountryCode)}&search=${encodeURIComponent(bankSearch)}&limit=50`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        setDirectoryBanks(Array.isArray(data.banks) ? data.banks : []);
        setDirectoryAvailable(Boolean(data.available));
        if (!response.ok || data.error) setDirectoryError(data.error || 'The bank directory is unavailable.');
        else if (!data.available) setDirectoryError(data.message || 'No verified bank directory is configured for this country.');
      } catch {
        if (!cancelled) setDirectoryError('Unable to retrieve banks right now. You can enter verified bank details manually.');
      } finally { if (!cancelled) setDirectoryLoading(false); }
    }
    loadBanks();
    return () => { cancelled = true; };
  }, [transferType, form.recipientCountryCode, bankSearch, getToken]);

  const selectDirectoryBank = (bank) => {
    setSelectedBank(bank);
    setForm(f => ({ ...f, recipientBankName: bank.name, recipientBic: bank.swiftBic || f.recipientBic, recipientRoutingCode: bank.bankCode || f.recipientRoutingCode, recipientBankAddress: bank.branchAddress || f.recipientBankAddress }));
    setBankSearch('');
  };

  const setF = (key) => (e) => { setForm(f => ({ ...f, [key]: e.target.value })); setError(''); };
  const sender   = accounts.find(a => a.id === form.senderAccountId);
  const bal      = balances[form.senderAccountId];
  const amount   = Math.round(parseFloat(form.amountDisplay || '0') * 100);

  const handleManualToggle = () => {
    const next = !manualMode;
    setManualMode(next);
    setError('');
    if (next) {
      setIbanLookup({ status: 'idle', beneficiary: null, message: '' });
      setForm(f => ({
        ...f,
        beneficiaryDirectoryId: '',
        recipientName: '',
        recipientIban: ibanInput ? normalizeIban(ibanInput) : '',
        recipientBankName: '',
        recipientBic: '',
        recipientBankAddress: '',
        recipientCity: '',
        recipientPostalCode: '',
        recipientCountry: '',
        recipientCountryCode: '',
      }));
    } else {
      setForm(f => ({
        ...f,
        beneficiaryDirectoryId: '',
        recipientName: '',
        recipientIban: '',
        recipientBankName: '',
        recipientBic: '',
        recipientBankAddress: '',
        recipientCity: '',
        recipientPostalCode: '',
        recipientCountry: '',
        recipientCountryCode: '',
        recipientRoutingCode: '',
        recipientInstitutionNumber: '',
        recipientTransitNumber: '',
        recipientRoutingType: '',
      }));
    }
  };

  const validate = () => {
    if (!form.senderAccountId) return 'Please select a source account.';
    if (!amount || amount <= 0) return 'Please enter a valid amount.';
    if (sender?.currency_code !== form.destinationCurrency && fxData?.error) return fxData.error;
    if (sender?.currency_code !== form.destinationCurrency && !fxData) return 'Exchange rate unavailable. Please try again later.';
    if (bal !== null && bal !== undefined && fxData && (amount + (fxData.feeMinor||0)) > bal) {
      return `Insufficient balance. Available: ${fmt(bal, sender?.currency_code)}`;
    }
    if (transferType === 'internal' && !recipientLookup) return 'Please look up a valid recipient account number.';
    if (transferType === 'internal' && recipientLookup && form.destinationCurrency !== recipientLookup.currencyCode) return `This recipient account accepts ${recipientLookup.currencyCode}.`;
    if (transferType !== 'internal' && !manualMode) {
      if (ibanLookup.status === 'loading') return 'Please wait for the beneficiary lookup to finish.';
      if (!form.beneficiaryDirectoryId) return 'Look up a saved beneficiary, or choose manual entry for an unverified transfer.';
    }
    if (transferType !== 'internal' && !form.recipientName?.trim()) return 'Please enter the recipient name.';
    if (transferType !== 'internal') {
      return validateRecipientBankDetails({
        countryCode: form.recipientCountryCode,
        transferType,
        accountNumber: form.recipientAccountNumber,
        iban: form.recipientIban,
        bic: form.recipientBic,
        routingCode: form.recipientRoutingCode,
        routingType: form.recipientRoutingType,
        institutionNumber: form.recipientInstitutionNumber,
        transitNumber: form.recipientTransitNumber,
      });
    }
    return null;
  };

  const handleReview = () => {
    const e = validate();
    if (e) { setError(e); return; }
    setSubmissionIdempotencyKey(key => key || crypto.randomUUID());
    setReceiptError('');
    setStep('review');
  };

  const fetchReceiptFile = async () => {
    const token = await getToken();
    if (!token || !result?.transferId) throw new Error('Your session expired. Sign in again to retrieve this receipt.');
    const response = await fetch(`/api/receipts/${result.transferId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || 'Receipt could not be retrieved.');
    }
    return new File([await response.blob()], `SORELO-Receipt-${result.reference}.pdf`, { type: 'application/pdf' });
  };

  const handleReceiptDownload = async () => {
    setReceiptBusy(true);
    setReceiptError('');
    try {
      const file = await fetchReceiptFile();
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (actionError) {
      setReceiptError(actionError.message);
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleReceiptShare = async () => {
    setReceiptBusy(true);
    setReceiptError('');
    try {
      const file = await fetchReceiptFile();
      if (!navigator.share || !navigator.canShare?.({ files: [file] })) {
        throw new Error('PDF sharing is unavailable here. Download the receipt, then attach it in your preferred app.');
      }
      await navigator.share({
        title: `SORELO receipt ${result.reference}`,
        text: `SORELO transfer receipt ${result.reference}`,
        files: [file],
      });
    } catch (actionError) {
      if (actionError.name !== 'AbortError') setReceiptError(actionError.message);
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleWhatsAppShare = () => {
    const transferSummary = [
      `SORELO transfer ${result.reference}`,
      `Amount: ${fmt(result.amountMinor, sender?.currency_code)}`,
      `Recipient: ${result.recipientName}`,
      `Status: Submitted for processing`,
      `Download the PDF receipt from the SORELO app before attaching it.`,
    ].join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(transferSummary)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const tok = await getToken();
      if (!tok) throw new Error('Not authenticated.');

      const payload = {
        transferType,
        senderAccountId: form.senderAccountId,
        amountMinor:     amount,
        destinationCurrency: form.destinationCurrency,
        description:         form.description || undefined,
        transferReference:   form.transferReference || undefined,
        beneficiaryId:       form.beneficiaryId || undefined,
        idempotencyKey:       submissionIdempotencyKey || undefined,
        ...(transferType === 'internal' ? {
          recipientAccountId: recipientLookup.accountId,
          recipientName:      recipientLookup.accountHolder,
        } : {
          recipientName:          form.recipientName,
          recipientAccountNumber: form.recipientAccountNumber || undefined,
          recipientBankName:      form.recipientBankName || undefined,
          recipientCountry:       form.recipientCountry || undefined,
          recipientCountryCode:   form.recipientCountryCode || undefined,
          recipientIban:          form.recipientIban || undefined,
          recipientBic:           form.recipientBic || undefined,
          recipientCity:          form.recipientCity || undefined,
          recipientPostalCode:    form.recipientPostalCode || undefined,
          beneficiaryDirectoryId: form.beneficiaryDirectoryId || undefined,
          recipientRoutingCode:   form.recipientRoutingCode || undefined,
          recipientInstitutionNumber: form.recipientInstitutionNumber || undefined,
          recipientTransitNumber: form.recipientTransitNumber || undefined,
          recipientRoutingType: form.recipientRoutingType || undefined,
          bankDirectoryId:        selectedBank?.id || undefined,
          bankCode:               selectedBank?.bankCode || undefined,
          bankProvider:           selectedBank?.provider || undefined,
          paymentMethod:          selectedBank?.supportedTransferMethods?.[0] || transferType,
          bankIdentification: selectedBank ? { status: 'directory_selected', source: selectedBank.provider, directoryId: selectedBank.id, bankCode: selectedBank.bankCode, paymentMethod: selectedBank.supportedTransferMethods?.[0] || transferType, routingDetails: { institutionNumber: form.recipientInstitutionNumber || null, transitNumber: form.recipientTransitNumber || null, routingType: form.recipientRoutingType || null } } : { routingDetails: { institutionNumber: form.recipientInstitutionNumber || null, transitNumber: form.recipientTransitNumber || null, routingType: form.recipientRoutingType || null } },
        }),
      };

      const r    = await fetch('/api/transfers', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${tok}` }, body: JSON.stringify(payload) });
      const data = await r.json();
      if (!r.ok || data.error) throw new Error(data.error || 'Transfer failed.');
      setResult({
        ...data,
        recipientName: transferType === 'internal' ? recipientLookup?.accountHolder : form.recipientName,
        amountMinor: amount,
        fxData: {
          ...fxData,
          feeMinor: data.feeMinor ?? fxData?.feeMinor,
          totalDebitMinor: data.totalDebitMinor ?? fxData?.totalDebitMinor,
          creditMinor: data.creditAmountMinor ?? fxData?.creditMinor,
          rate: data.rate ?? fxData?.rate,
        },
      });
      setStep('success');
    } catch (e) {
      setError(e.message);
    } finally { setSubmitting(false); }
  };

  const handleSaveBenef = async () => {
    if (!newBenef.nickname || !newBenef.recipientName) return;
    setSavingBenef(true);
    try {
      const tok = await getToken();
      const r   = await fetch('/api/transfers/beneficiaries', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${tok}` }, body: JSON.stringify({ nickname: newBenef.nickname, recipientName: newBenef.recipientName, recipientType:'external', bankName: form.recipientBankName || newBenef.bankName || undefined, accountNumber: form.recipientAccountNumber || newBenef.accountNumber || undefined, iban: form.recipientIban || newBenef.iban || undefined, bic: form.recipientBic || newBenef.bic || undefined, currencyCode: form.destinationCurrency || newBenef.currencyCode, countryCode: form.recipientCountryCode || newBenef.countryCode || undefined, bankDirectoryId: selectedBank?.id, bankCode: selectedBank?.bankCode, bankProvider: selectedBank?.provider, paymentMethod: selectedBank?.supportedTransferMethods?.[0] || transferType, institutionNumber: form.recipientInstitutionNumber || undefined, transitNumber: form.recipientTransitNumber || undefined, routingType: form.recipientRoutingType || undefined }) });
      const d = await r.json();
      if (d.beneficiary) { setBeneficiaries(p => [d.beneficiary, ...p]); setShowBenefForm(false); setNewBenef({ nickname:'', recipientName:'', bankName:'', accountNumber:'', iban:'', bic:'', currencyCode:DEFAULT_CURRENCY, countryCode:'' }); }
    } finally { setSavingBenef(false); }
  };

  const resetForm = () => {
    setStep('details'); setResult(null); setError(''); setFxData(null);
    setRecipientNumber(''); setRecipientLookup(null); setLookupError('');
    setIbanInput(''); setIbanLookup({ status: 'idle', beneficiary: null, message: '' }); setManualMode(false);
    setForm(f => ({ ...f, amountDisplay:'', recipientName:'', recipientAccountNumber:'', recipientBankName:'', recipientCountry:'', recipientCountryCode:'', recipientIban:'', recipientBic:'', recipientRoutingCode:'', recipientInstitutionNumber:'', recipientTransitNumber:'', recipientRoutingType:'', recipientBankAddress:'', recipientCity:'', recipientPostalCode:'', beneficiaryDirectoryId:'', beneficiaryId:'', description:'', transferReference:'' }));
  };

  if (loading) {
    return (
      <div className="max-w-2xl animate-pulse space-y-4">
        <div className="h-16 bg-white rounded-2xl border border-[#e4e9f0]" />
        <div className="h-80 bg-white rounded-2xl border border-[#e4e9f0]" />
      </div>
    );
  }

  if (!loading && accounts.length === 0) {
    return (
      <div className="max-w-2xl">
        <PageHeader icon="fa-solid fa-arrow-right-arrow-left" title="Send Money" subtitle="Transfer funds between accounts." breadcrumb={[{ label:'Transfers' }]} />
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-10 text-center">
          <i className="fa-solid fa-wallet text-[#DCECF7] text-5xl mb-4" />
          <p className="font-semibold text-[#071D36] mb-2">No accounts available</p>
          <p className="text-sm text-[#52657A] mb-6">Your account is being set up. Please check back shortly or contact support.</p>
          <Link href="/dashboard/support" className="inline-flex items-center gap-2 bg-[#071D36] text-white font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-[#102B48] transition-colors">
            Contact Support
          </Link>
        </div>
      </div>
    );
  }

  const destination = INTERNATIONAL_DESTINATIONS[form.recipientCountryCode];
  const requirements = getRecipientRequirements(form.recipientCountryCode, transferType);
  const ibanRequired = requirements?.ibanRequired;
  const visibleDirectoryBanks = directoryBanks;
  const recipientFields = [
    { key:'recipientName', label:'Beneficiary Name', placeholder:'John Smith', required:true },
    { key:'recipientBankName', label:'Bank Name', placeholder:'Select or enter a bank' },
    ...(ibanRequired
      ? [{ key:'recipientIban', label:'IBAN', placeholder:'e.g. DE89370400440532013000' }]
      : [{ key:'recipientAccountNumber', label:destination?.accountLabel || 'Account number', placeholder:'Enter account number' }]),
    ...((ibanRequired || requirements?.swiftRequiredForTransfer)
      ? [{ key:'recipientBic', label:'SWIFT/BIC', placeholder:'e.g. DEUTDEFF' }]
      : []),
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        icon="fa-solid fa-arrow-right-arrow-left"
        title="Send Money"
        subtitle="Transfer funds to SORELO accounts or internationally."
        breadcrumb={[{ label:'Transfers' }]}
      />

      {/* ── STEP: DETAILS ── */}
      {step === 'details' && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-5">

          {/* Transfer type tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key:'internal',      label:'SORELO Transfer', icon:'fa-solid fa-arrow-right-arrow-left' },
              { key:'external',      label:'External bank',       icon:'fa-solid fa-building-columns' },
              { key:'international', label:'International bank',  icon:'fa-solid fa-globe' },
            ].map(t => (
              <button key={t.key} type="button" onClick={() => { setTransferType(t.key); setError(''); }}
                className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border text-sm font-medium transition-all ${
                  transferType === t.key
                    ? 'border-[#2687B4] bg-[#DCECF7] text-[#071D36]'
                    : 'border-[#dce3ec] text-[#52657A] hover:border-[#b8d8ef]'
                }`}>
                <i className={`${t.icon} text-[#2687B4]`} />
                {t.label}
              </button>
            ))}
          </div>

          {/* Source account */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#071D36]">From account <span className="text-[#2687B4]">*</span></label>
            <select value={form.senderAccountId} onChange={setF('senderAccountId')} className={inputCls}>
              {accounts.map(acc => (
                <option key={acc.id} value={acc.id}>
                  {acc.display_name || acc.currency_code} · {acc.account_number}
                </option>
              ))}
            </select>
            {sender && bal !== null && bal !== undefined && (
              <p className="text-xs text-[#52657A]">
                Available balance: <strong className="text-[#071D36]">{fmt(bal, sender.currency_code)}</strong>
              </p>
            )}
          </div>

          {/* Saved beneficiary */}
          {beneficiaries.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#071D36]">Saved recipient (optional)</label>
              <select value={form.beneficiaryId} onChange={setF('beneficiaryId')} className={inputCls}>
                <option value="">Enter details below</option>
                {beneficiaries.map(b => <option key={b.id} value={b.id}>{b.nickname} — {b.recipient_name}</option>)}
              </select>
            </div>
          )}

          {/* Internal: account number lookup */}
          {transferType === 'internal' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-[#071D36]">Recipient account number <span className="text-[#2687B4]">*</span></label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={recipientNumber}
                    onChange={e => { setRecipientNumber(e.target.value.toUpperCase()); setRecipientLookup(null); setLookupError(''); }}
                    onKeyDown={e => e.key === 'Enter' && handleLookup()}
                    placeholder="e.g. VLX-EUR-00000001"
                    className={`${inputCls} flex-1 uppercase tracking-widest font-mono`}
                  />
                  <button
                    onClick={handleLookup}
                    disabled={!recipientNumber.trim() || lookingUp}
                    className="flex items-center gap-1.5 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 text-white text-sm font-semibold px-4 py-3 rounded-xl transition-colors whitespace-nowrap"
                  >
                    {lookingUp ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-magnifying-glass" />}
                    {lookingUp ? '' : 'Find'}
                  </button>
                </div>
                {lookupError && (
                  <p className="text-xs text-red-600 flex items-center gap-1.5">
                    <i className="fa-solid fa-circle-xmark text-[10px]" />{lookupError}
                  </p>
                )}
              </div>

              {/* Recipient confirmation card */}
              {recipientLookup && (
                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl p-4">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <i className="fa-solid fa-circle-check text-green-600 text-lg" />
                  </div>
                  <div>
                    <p className="font-semibold text-[#071D36]">{recipientLookup.accountHolder}</p>
                    <p className="text-xs text-[#52657A]">{recipientLookup.accountNumber} · {recipientLookup.currencyCode}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* International / external: IBAN lookup and beneficiary confirmation */}
          {transferType !== 'internal' && (
            <div className="space-y-3">
              {!manualMode && (
                <div className="space-y-2">
                  <label htmlFor="beneficiary-iban" className="text-sm font-medium text-[#071D36]">Beneficiary IBAN <span className="text-[#2687B4]">*</span></label>
                  <div className="relative">
                    <input
                      id="beneficiary-iban"
                      type="text"
                      value={ibanInput}
                      onChange={event => { setIbanInput(event.target.value.toUpperCase()); setError(''); }}
                      placeholder="e.g. BE75 9055 8265 4351"
                      className={`${inputCls} font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                      aria-describedby="iban-lookup-status"
                    />
                    {ibanLookup.status === 'loading' && (
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#3B82A0]"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /></span>
                    )}
                  </div>
                  <p className="text-xs text-[#52657A]">Enter the IBAN. SORELO will look up the saved beneficiary automatically.</p>
                  <div id="iban-lookup-status" aria-live="polite">
                    {ibanLookup.status === 'loading' && <p role="status" className="text-xs text-[#52657A]">Looking up saved beneficiary…</p>}
                    {ibanLookup.status === 'invalid' && <p role="alert" className="flex items-start gap-1.5 text-xs text-red-600"><i className="fa-solid fa-circle-xmark mt-0.5" aria-hidden="true" />{ibanLookup.message}</p>}
                    {ibanLookup.status === 'not_found' && (
                      <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                        <p className="font-semibold">Beneficiary not found</p>
                        <p className="mt-0.5 text-xs">Check the IBAN and try again, or enter the beneficiary details manually.</p>
                      </div>
                    )}
                    {ibanLookup.status === 'error' && <p role="alert" className="flex items-start gap-1.5 text-xs text-red-600"><i className="fa-solid fa-circle-xmark mt-0.5" aria-hidden="true" />{ibanLookup.message}</p>}
                    {ibanLookup.status === 'found' && ibanLookup.beneficiary && (
                      <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold text-green-800"><i className="fa-solid fa-circle-check" aria-hidden="true" />Beneficiary found</p>
                        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                          <div><dt className="text-xs text-[#52657A]">Beneficiary</dt><dd className="font-semibold text-[#14283D]">{ibanLookup.beneficiary.beneficiaryName}</dd></div>
                          <div><dt className="text-xs text-[#52657A]">Bank</dt><dd className="font-semibold text-[#14283D]">{ibanLookup.beneficiary.bankName}</dd></div>
                          <div><dt className="text-xs text-[#52657A]">IBAN</dt><dd className="break-all font-mono font-semibold text-[#14283D]">{formatIban(ibanLookup.beneficiary.iban)}</dd></div>
                          <div><dt className="text-xs text-[#52657A]">BIC / SWIFT</dt><dd className="font-mono font-semibold text-[#14283D]">{ibanLookup.beneficiary.bicSwift}</dd></div>
                          <div><dt className="text-xs text-[#52657A]">Country</dt><dd className="font-semibold text-[#14283D]">{ibanLookup.beneficiary.country} ({ibanLookup.beneficiary.countryCode})</dd></div>
                          <div><dt className="text-xs text-[#52657A]">Currency</dt><dd className="font-semibold text-[#14283D]">{ibanLookup.beneficiary.currency}</dd></div>
                          {(ibanLookup.beneficiary.bankAddress || ibanLookup.beneficiary.city) && (
                            <div className="sm:col-span-2"><dt className="text-xs text-[#52657A]">Bank address</dt><dd className="text-[#14283D]">{[ibanLookup.beneficiary.bankAddress, ibanLookup.beneficiary.city, ibanLookup.beneficiary.postalCode].filter(Boolean).join(', ')}</dd></div>
                          )}
                        </dl>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" onClick={handleManualToggle} className="text-xs font-semibold text-[#3B82A0] hover:underline">
                      Enter beneficiary details manually (unverified)
                    </button>
                    {ibanLookup.status === 'not_found' && <span className="text-xs text-[#52657A]">You can correct the IBAN above.</span>}
                  </div>
                </div>
              )}
              {manualMode && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                    <p className="text-xs text-amber-900"><i className="fa-solid fa-triangle-exclamation mr-1.5" aria-hidden="true" />Unverified manual entry. SORELO has not verified these details.</p>
                    <button type="button" onClick={handleManualToggle} className="text-xs font-semibold text-[#3B82A0] hover:underline">Use saved beneficiary lookup</button>
                  </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recipientFields.map(({ key, label, placeholder, required }) => (
                  <div key={key} className="space-y-1.5">
                    <label className="text-sm font-medium text-[#071D36]">{label}{required && <span className="text-[#2687B4] ml-0.5">*</span>}</label>
                    <input type="text" value={form[key]} onChange={setF(key)} placeholder={placeholder} className={inputCls} />
                  </div>
                ))}
                <div className="space-y-1.5"><label className="text-sm font-medium text-[#071D36]">Destination country <span className="text-[#2687B4]">*</span></label><select value={form.recipientCountryCode} onChange={handleCountryChange} className={inputCls}><option value="">Select country</option>{Object.entries(INTERNATIONAL_DESTINATIONS).map(([code, item]) => <option key={code} value={code}>{item.name}{item.currency ? ` (${item.currency})` : ''}</option>)}</select></div>
                <div className="sm:col-span-2 space-y-2 rounded-xl border border-[#dce3ec] bg-[#F8FAFC] p-3">
                  <label htmlFor="bank-directory-search" className="text-sm font-medium text-[#071D36]">Search destination bank</label>
                  {directoryLoading && <p className="text-xs text-[#52657A]"><i className="fa-solid fa-spinner fa-spin mr-2" />Retrieving verified banks…</p>}
                  {!directoryLoading && directoryError && <p className="text-xs text-amber-700"><i className="fa-solid fa-circle-info mr-2" />{directoryError}</p>}
                  {!directoryLoading && directoryAvailable && (
                    <>
                      <input id="bank-directory-search" type="search" value={bankSearch} onChange={e => setBankSearch(e.target.value)} placeholder="Search by bank name, code or SWIFT/BIC" className={inputCls} role="combobox" aria-expanded="true" aria-controls="bank-directory-options" />
                      {selectedBank && <div className="flex items-center justify-between rounded-lg border border-[#b8d8ef] bg-white px-3 py-2 text-sm"><span className="font-semibold text-[#071D36]">{selectedBank.name}{selectedBank.bankCode ? ` · ${selectedBank.bankCode}` : ''}</span><button type="button" onClick={() => { setSelectedBank(null); setForm(f => ({ ...f, recipientBankName:'', recipientBic:'', recipientRoutingCode:'' })); }} className="text-[#2687B4] hover:underline">Change</button></div>}
                      {!selectedBank && <div id="bank-directory-options" role="listbox" className="max-h-48 overflow-y-auto rounded-lg border border-[#dce3ec] bg-white">
                        {visibleDirectoryBanks.length ? visibleDirectoryBanks.map(bank => <button type="button" role="option" aria-selected={false} key={bank.id} onClick={() => selectDirectoryBank(bank)} className="flex w-full items-center gap-3 border-b border-[#eef2f6] px-3 py-2.5 text-left last:border-0 hover:bg-[#F0F3F8]"><span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded bg-[#F0F3F8] text-xs font-bold text-[#52657A]">{bank.logoUrl ? <img src={bank.logoUrl} alt="" className="h-full w-full object-contain" /> : bank.name.slice(0, 2).toUpperCase()}</span><span className="min-w-0"><span className="block truncate text-sm font-medium text-[#071D36]">{bank.name}</span><span className="block truncate text-xs text-[#52657A]">{[bank.bankCode, bank.swiftBic].filter(Boolean).join(' · ') || 'Bank details available after selection'}</span></span></button>) : <p className="p-3 text-xs text-[#52657A]">No verified banks match this search.</p>}
                      </div>}
                    </>
                  )}
                </div>
                {requirements?.routingFields?.includes('institutionNumber') ? (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-[#071D36]">Institution number <span className="text-[#2687B4]">*</span></label>
                      <input inputMode="numeric" maxLength={3} value={form.recipientInstitutionNumber} onChange={setF('recipientInstitutionNumber')} className={inputCls} placeholder="3 digits" />
                      <p className="text-[11px] text-[#52657A]">Canadian institution number</p>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-sm font-medium text-[#071D36]">Transit number <span className="text-[#2687B4]">*</span></label>
                      <input inputMode="numeric" maxLength={5} value={form.recipientTransitNumber} onChange={setF('recipientTransitNumber')} className={inputCls} placeholder="5 digits" />
                      <p className="text-[11px] text-[#52657A]">Canadian branch transit number</p>
                    </div>
                  </>
                ) : requirements?.routingRequired ? (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-[#071D36]">{requirements.routingLabel} <span className="text-[#2687B4]">*</span></label>
                    <input inputMode="numeric" value={form.recipientRoutingCode} onChange={setF('recipientRoutingCode')} className={inputCls} placeholder={requirements.routingHint || requirements.routingLabel} />
                    <p className="text-[11px] text-[#52657A]">{requirements.routingHint || 'Enter the routing details supplied by the recipient bank.'}</p>
                  </div>
                ) : null}
                {requirements?.routingTypeOptions?.length ? (
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-[#071D36]">Routing type <span className="text-[#2687B4]">*</span></label>
                    <select value={form.recipientRoutingType} onChange={setF('recipientRoutingType')} className={inputCls}>
                      <option value="">Select routing type</option>
                      {requirements.routingTypeOptions.map(type => <option key={type} value={type}>{type}</option>)}
                    </select>
                    <p className="text-[11px] text-[#52657A]">Choose the recipient bank’s supported domestic route.</p>
                  </div>
                ) : null}
              </div>
                </>
              )}
            </div>
          )}

          {/* Amount + currency */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#071D36]">Amount <span className="text-[#2687B4]">*</span></label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#52657A] text-sm font-semibold pointer-events-none">
                  {CURRENCY_SYMBOLS[sender?.currency_code] || ''}
                </span>
                <input
                  type="text" inputMode="decimal"
                  value={form.amountDisplay}
                  onChange={e => { setForm(f => ({ ...f, amountDisplay: e.target.value.replace(/[^0-9.]/g,'') })); setError(''); }}
                  placeholder="0.00"
                  className={`${inputCls} pl-8`}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#071D36]">They receive in</label>
              <select value={form.destinationCurrency} onChange={setF('destinationCurrency')} disabled={(transferType === 'internal' && Boolean(recipientLookup)) || Boolean(form.beneficiaryDirectoryId)} className={`${inputCls} disabled:cursor-not-allowed disabled:bg-[#F5F7FA]`}>
                {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* FX summary */}
          {fxData?.error && form.amountDisplay && !fxLoading && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><i className="fa-solid fa-circle-exclamation mr-2" />{fxData.error}</div>}
          {fxData && !fxData.error && form.amountDisplay && !fxLoading && (
            <div className="bg-[#F0F3F8] rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#52657A]">Transfer amount</span>
                <span className="font-medium text-[#071D36]">{fmt(amount, sender?.currency_code)}</span>
              </div>
              {sender?.currency_code !== form.destinationCurrency && (
                <div className="flex justify-between text-sm">
                  <span className="text-[#52657A]">Exchange rate</span>
                  <span className="text-[#071D36]">1 {sender?.currency_code} = {fxData.rate?.toFixed(4)} {form.destinationCurrency}</span>
                </div>
              )}
              {fxData.referenceRate && <p className="text-xs text-[#52657A]">Current reference rate, published {fxData.publicationDate}. Final rate and fee are captured when you confirm.</p>}
              <div className="flex justify-between text-sm">
                <span className="text-[#52657A]">Transfer fee ({fxData.feePercent}%)</span>
                <span className="text-[#071D36]">{fmt(fxData.feeMinor, sender?.currency_code)}</span>
              </div>
              <div className="border-t border-[#e4e9f0] pt-2 flex justify-between text-sm font-semibold">
                <span className="text-[#52657A]">Total charged</span>
                <span className="text-[#071D36]">{fmt(fxData.totalDebitMinor, sender?.currency_code)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold">
                <span className="text-[#52657A]">Recipient receives</span>
                <span className="text-green-700">{fmt(fxData.creditMinor, form.destinationCurrency)}</span>
              </div>
            </div>
          )}

          {/* Optional fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#071D36]">Description</label>
              <input type="text" value={form.description} onChange={setF('description')} placeholder="e.g. Rent payment" className={inputCls} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#071D36]">Your reference</label>
              <input type="text" value={form.transferReference} onChange={setF('transferReference')} placeholder="e.g. INV-001" className={inputCls} />
            </div>
          </div>

          {/* Save beneficiary toggle */}
          <div>
            <button onClick={() => setShowBenefForm(!showBenefForm)} className="text-xs font-semibold text-[#2687B4] hover:text-[#1a6a9a] flex items-center gap-1.5 transition-colors">
              <i className={`fa-solid ${showBenefForm ? 'fa-minus' : 'fa-plus'} text-[9px]`} />
              {showBenefForm ? 'Cancel' : 'Save as beneficiary'}
            </button>
            {showBenefForm && (
              <div className="mt-3 bg-[#F0F3F8] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key:'nickname', label:'Nickname', placeholder:'e.g. Dad', required:true },
                    { key:'recipientName', label:'Full Name', placeholder:'John Smith', required:true },
                  ].map(({ key, label, placeholder, required }) => (
                    <div key={key} className="space-y-1">
                      <label className="text-xs font-medium text-[#071D36]">{label}{required && <span className="text-[#2687B4] ml-0.5">*</span>}</label>
                      <input type="text" value={newBenef[key]} onChange={e => setNewBenef(n => ({ ...n, [key]: e.target.value }))} placeholder={placeholder} className="w-full rounded-lg border border-[#dce3ec] text-xs px-3 py-2 outline-none focus:border-[#2687B4] bg-white" />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <select value={newBenef.currencyCode} onChange={e => setNewBenef(n => ({ ...n, currencyCode: e.target.value }))} className="rounded-lg border border-[#dce3ec] text-xs px-2 py-2 outline-none bg-white">
                    {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <button onClick={handleSaveBenef} disabled={savingBenef || !newBenef.nickname || !newBenef.recipientName}
                    className="flex items-center gap-1.5 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors">
                    {savingBenef ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-floppy-disk" />}
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
              <i className="fa-solid fa-circle-xmark mt-0.5 flex-shrink-0" />{error}
            </div>
          )}

          <button onClick={handleReview} className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3.5 rounded-xl transition-colors text-sm">
            Review Transfer <i className="fa-solid fa-arrow-right text-xs" />
          </button>
        </div>
      )}

      {/* ── STEP: REVIEW ── */}
      {step === 'review' && fxData && (
        <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-6">
          <h2 className="text-xl font-bold text-[#071D36]">Confirm Transfer</h2>

          <div className="space-y-0">
            {[
              { label:'From',                value:`${sender?.display_name} · ${sender?.account_number}` },
              ...(transferType === 'internal'
                ? [{ label:'To', value: `${recipientLookup?.accountHolder} · ${recipientLookup?.accountNumber}` }]
                : [
                    { label:'Beneficiary', value: form.recipientName },
                    ...(form.recipientBankName ? [{ label:'Bank', value: form.recipientBankName }] : []),
                    ...(form.recipientIban ? [{ label:'IBAN', value: formatIban(form.recipientIban) }] : []),
                    ...(form.recipientBic ? [{ label:'BIC / SWIFT', value: form.recipientBic }] : []),
                    ...(form.recipientCountry ? [{ label:'Country', value: `${form.recipientCountry}${form.recipientCountryCode ? ` (${form.recipientCountryCode})` : ''}` }] : []),
                    { label:'Destination currency', value: form.destinationCurrency },
                    { label:'Beneficiary record', value: form.beneficiaryDirectoryId ? 'Saved beneficiary (verified record)' : 'Manual entry (unverified)' },
                    ...(form.beneficiaryDirectoryId && ibanLookup.beneficiary?.city ? [{ label:'Bank address', value: [ibanLookup.beneficiary.bankAddress, ibanLookup.beneficiary.city, ibanLookup.beneficiary.postalCode].filter(Boolean).join(', ') }] : []),
                  ]),
              { label:'Transfer amount',     value: fmt(amount, sender?.currency_code) },
              ...(sender?.currency_code !== form.destinationCurrency
                ? [{ label:'Exchange rate', value: `1 ${sender?.currency_code} = ${fxData.rate?.toFixed(4)} ${form.destinationCurrency}` }]
                : []),
              ...(fxData.referenceRate ? [{ label:'Rate source', value: `Reference rate · published ${fxData.publicationDate}` }] : []),
              { label:`Fee (${fxData.feePercent}%)`, value: fmt(fxData.feeMinor, sender?.currency_code) },
              { label:'Total charged',       value: fmt(fxData.totalDebitMinor, sender?.currency_code), bold:true },
              { label:'Recipient receives',  value: fmt(fxData.creditMinor, form.destinationCurrency), bold:true, green:true },
              ...(form.description ? [{ label:'Description', value: form.description }] : []),
              ...(form.transferReference ? [{ label:'Reference', value: form.transferReference }] : []),
            ].map(({ label, value, bold, green }) => (
              <div key={label} className="flex items-start justify-between gap-4 py-3 border-b border-[#f0f3f8] last:border-0">
                <span className="text-sm text-[#52657A]">{label}</span>
                <span className={`text-sm text-right max-w-xs break-all ${bold ? 'font-bold' : 'font-medium'} ${green ? 'text-green-700' : 'text-[#071D36]'}`}>{value}</span>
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
              <i className="fa-solid fa-arrow-left mr-1.5" />Edit
            </button>
            <button onClick={handleSubmit} disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] disabled:opacity-55 text-white font-semibold py-3 rounded-xl text-sm transition-colors">
              {submitting ? <><i className="fa-solid fa-spinner fa-spin" />Processing…</> : 'Confirm & Send'}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP: TRANSFER RESULT ── */}
      {step === 'success' && result && (
        (() => {
          const saved = result.transfer || {};
          const status = saved.status || result.status || 'processing';
          const presentation = getTransferStatusPresentation(status);
          const tone = {
            green: { circle: 'bg-green-50 border-green-200', icon: 'text-green-500', badge: 'bg-green-50 text-green-700 border-green-200' },
            amber: { circle: 'bg-amber-50 border-amber-200', icon: 'text-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
            blue: { circle: 'bg-blue-50 border-blue-200', icon: 'text-blue-500', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
            red: { circle: 'bg-red-50 border-red-200', icon: 'text-red-500', badge: 'bg-red-50 text-red-700 border-red-200' },
            slate: { circle: 'bg-slate-50 border-slate-200', icon: 'text-slate-500', badge: 'bg-slate-50 text-slate-700 border-slate-200' },
          }[presentation.tone];
          const amountCurrency = saved.sender_currency || sender?.currency_code;
          const destinationCurrency = saved.destination_currency || form.destinationCurrency;
          const snap = saved.beneficiary_snapshot || {};
          const savedRecipientName = snap.beneficiary_name || saved.recipient_name || result.recipientName;
          const savedBankName = snap.bank_name || saved.recipient_bank_name;
          const savedIban = snap.iban || saved.recipient_iban;
          const savedAccountNumber = snap.account_number || saved.recipient_account_number;
          const savedBic = snap.bic_swift || saved.recipient_bic;
          const savedBankAddress = snap.bank_address || saved.recipient_bank_address;
          const savedCityPostal = [snap.city || saved.recipient_city, snap.postal_code || saved.recipient_postal_code].filter(Boolean).join(', ');
          const savedCountry = snap.country || saved.recipient_bank_country || saved.recipient_country;
          const savedCountryCode = snap.country_code || saved.recipient_country_code;
          const savedCurrency = snap.currency || destinationCurrency;
          const recordLabel = snap.verification_status === 'verified'
            ? 'Saved beneficiary (verified record)'
            : snap.source === 'manual_unverified' ? 'Manual entry (unverified)' : null;
          const details = [
            { label: 'Transaction reference', value: saved.reference || result.reference },
            { label: 'Transfer amount', value: fmt(saved.debit_amount_minor ?? result.amountMinor, amountCurrency) },
            { label: 'Processing fee', value: fmt(saved.fee_minor ?? result.fxData?.feeMinor, amountCurrency) },
            { label: 'Total debited', value: fmt(saved.total_debit_minor ?? result.fxData?.totalDebitMinor, amountCurrency) },
            { label: 'Recipient amount', value: fmt(saved.credit_amount_minor ?? result.fxData?.creditMinor, destinationCurrency) },
            { label: 'Recipient', value: savedRecipientName },
            ...(savedIban ? [{ label: 'IBAN', value: maskIban(savedIban) }] : []),
            ...(!savedIban && savedAccountNumber ? [{ label: 'Account number', value: maskAccountIdentifier(savedAccountNumber) }] : []),
            ...(savedBankName ? [{ label: 'Recipient bank', value: savedBankName }] : []),
            ...(savedBic ? [{ label: 'BIC / SWIFT', value: savedBic }] : []),
            ...(savedBankAddress ? [{ label: 'Bank address', value: savedBankAddress }] : []),
            ...(savedCityPostal ? [{ label: 'City / postal code', value: savedCityPostal }] : []),
            ...(savedCountry ? [{ label: 'Destination country', value: `${savedCountry}${savedCountryCode ? ` (${savedCountryCode})` : ''}` }] : []),
            ...(savedCurrency ? [{ label: 'Destination currency', value: savedCurrency }] : []),
            ...(recordLabel ? [{ label: 'Beneficiary record', value: recordLabel }] : []),
            ...(saved.exchange_rate_minor ? [{ label: 'Exchange rate', value: Number(saved.exchange_rate_minor).toFixed(6) }] : []),
            { label: 'Date & time', value: saved.initiated_at ? new Date(saved.initiated_at).toLocaleString('en-GB') : '—' },
            { label: 'Status', value: status === 'completed' ? 'SUCCESSFUL' : status.replaceAll('_', ' ').toUpperCase() },
          ];
          return <div className="bg-white rounded-2xl border border-[#e4e9f0] p-7 space-y-6">
          <div className="text-center space-y-3">
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full border-2 mx-auto ${tone.circle}`}>
              <i className={`fa-solid ${presentation.icon} ${tone.icon} text-3xl ${presentation.icon === 'fa-spinner' ? 'fa-spin' : ''}`} />
            </div>
            <div>
              <p className="text-xl font-bold text-[#071D36]">{presentation.heading}</p>
              <p className="text-sm text-[#52657A] mt-1">{presentation.message}</p>
              <span className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${tone.badge}`}>{status === 'completed' ? 'SUCCESSFUL' : status.replaceAll('_', ' ').toUpperCase()}</span>
            </div>
          </div>

          {['pending', 'review_required'].includes(status) && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p>{saved.pending_reason || result.pendingReason || 'Your transfer is undergoing additional processing and verification.'}</p>{saved.pending_review_at && <p className="mt-2 text-xs font-semibold">Expected review date: {new Date(saved.pending_review_at).toLocaleDateString('en-GB')}</p>}<p className="mt-2 text-xs">You will receive an update when the transfer is reviewed.</p></div>}
          {['rejected', 'failed', 'cancelled'].includes(status) && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{saved.rejection_reason || saved.pending_action_reason || 'No additional reason was provided.'}</p><p className="mt-2 text-xs">Any applicable balance reversal is recorded in your account activity.</p></div>}

          {/* Receipt */}
          <div className="bg-[#F0F3F8] rounded-2xl p-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-3">Transaction Receipt</p>
            {details.map(({ label, value }) => (
              <div key={label} className="flex items-start justify-between gap-4">
                <span className="text-xs text-[#52657A]">{label}</span>
                <span className="text-xs font-semibold text-[#071D36] text-right break-all">{value}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#071D36]">Save or share your receipt</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button type="button" onClick={handleReceiptDownload} disabled={receiptBusy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14283D] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                <i className={`fa-solid ${receiptBusy ? 'fa-spinner fa-spin' : 'fa-download'} text-xs`} /> Download PDF
              </button>
              <button type="button" onClick={handleReceiptShare} disabled={receiptBusy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] px-4 py-3 text-sm font-semibold text-[#14283D] disabled:opacity-60">
                <i className="fa-solid fa-share-nodes text-xs" /> Share PDF
              </button>
              <button type="button" onClick={handleWhatsAppShare} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] px-4 py-3 text-sm font-semibold text-[#14283D]">
                <i className="fa-brands fa-whatsapp text-sm" /> WhatsApp summary
              </button>
            </div>
            <p className="text-xs text-[#52657A]">WhatsApp shares a text summary only. Attach the downloaded PDF yourself; this action does not claim to send the file.</p>
            {receiptError && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{receiptError}</p>}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button onClick={resetForm}
              className="flex-1 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold py-3 rounded-xl text-sm transition-all">
              New Transfer
            </button>
            <Link href="/dashboard/transactions"
              className="flex-1 flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3 rounded-xl text-sm transition-colors">
              View History <i className="fa-solid fa-arrow-right text-xs" />
            </Link>
            <Link href="/dashboard"
              className="flex-1 flex items-center justify-center gap-2 border border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-semibold py-3 rounded-xl text-sm transition-all">
              Return to Dashboard
            </Link>
          </div>

          {/* Tracking link */}
          <div>
            <Link href={`/dashboard/transfers/${result.transferId}`} className="flex-1 flex items-center justify-center gap-2 bg-[#2687B4] hover:bg-[#1f6fa0] text-white font-semibold py-3 rounded-xl text-sm transition-colors">
              Track Transfer <i className="fa-solid fa-location-dot text-xs" />
            </Link>
          </div>
          </div>;
        })()
      )}
    </div>
  );
}
