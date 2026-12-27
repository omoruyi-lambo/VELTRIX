/**
 * SORELO — Internal Transfer Service
 * Server-side only. Never import in client components.
 *
 * Uses a simulated internal ledger. No connection to external banks.
 * All balances are internal SORELO ledger balances seeded by administrators.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference, generateIdempotencyKey } from './idempotency';
import { isSupportedCurrency, decimalPlaces } from '@/lib/currencies';
import { getConfiguredFxRate } from '@/lib/services/fxRates';
import { getHiddenHistoryIds } from './customerTransactionHistory';

export const FEE_PERCENT_SAME_CCY  = 0.5;   // 0.5% same-currency internal
export const FEE_PERCENT_FX        = 1.5;   // 1.5% cross-currency / international

/**
 * Pending mode is decided in PostgreSQL. This server-side read is a deliberate
 * preflight: if the control migration/table is unavailable, fail the transfer
 * instead of silently allowing a successful transfer against unknown policy.
 */
async function assertPendingModeConfigurationAvailable(supabase, transferType) {
  const { data, error } = await supabase
    .from('transfer_processing_controls')
    .select('enabled, pending_duration_days, customer_facing_reason, customer_reason, transfer_scope, updated_at')
    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
  if (error) {
    console.error('[SORELO] Pending Mode configuration lookup failed:', error.message);
    throw new Error('Transfer processing controls are unavailable. Please contact support before retrying.');
  }
  if (!data) {
    console.error('[SORELO] Pending Mode configuration lookup returned no active record.');
    throw new Error('Transfer processing controls are not configured. Please contact support before retrying.');
  }
  const applies = Boolean(data.enabled) && (data.transfer_scope === 'all' || data.transfer_scope === transferType);
  console.info(`[SORELO] Pending Mode decision: type=${transferType}, enabled=${Boolean(data.enabled)}, scope=${data.transfer_scope}, applies=${applies}, updatedAt=${data.updated_at}`);
  return data;
}

async function persistFxSnapshot(supabase, transferId, quote) {
  const { error } = await supabase.from('sim_transfers').update({
    fx_provider: quote.provider,
    fx_retrieved_at: quote.retrievedAt,
    fx_rate_published_at: quote.publishedAt,
  }).eq('id', transferId);
  if (error) throw new Error(`Unable to persist exchange-rate snapshot: ${error.message}`);
}

/** Get a configured FX rate. Missing configuration is an unavailable quote. */
export async function getSimFxRate(fromCurrency, toCurrency) {
  if (!isSupportedCurrency(fromCurrency) || !isSupportedCurrency(toCurrency)) {
    throw new Error('This currency is not currently supported.');
  }
  const quote = await getConfiguredFxRate(fromCurrency, toCurrency);
  return { ...quote, feePercent: fromCurrency === toCurrency ? FEE_PERCENT_SAME_CCY : quote.feePercent };
}

/** All integer arithmetic — no floats. */
export function calculateTransferAmounts(amountMinor, fromCurrency, toCurrency, rate, feePercent) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error('Amount must be a positive integer in minor units.');
  const [whole, fraction = ''] = String(rate).split('.');
  const rateScaled = BigInt(whole || '0') * 100000000n + BigInt((fraction + '00000000').slice(0, 8));
  const feeScaled = BigInt(Math.round(Number(feePercent) * 100));
  const amount = BigInt(amountMinor);
  const feeMinor = Number((amount * feeScaled) / 10000n);
  const totalDebitMinor = amountMinor + feeMinor;
  const fromMinorScale = 10n ** BigInt(decimalPlaces(fromCurrency));
  const toMinorScale = 10n ** BigInt(decimalPlaces(toCurrency));
  const creditAmountMinor = fromCurrency === toCurrency
    ? amountMinor
    : Number((amount * rateScaled * toMinorScale) / (100000000n * fromMinorScale));
  return { feeMinor, totalDebitMinor, creditAmountMinor };
}

/** Get internal ledger balance for an account. */
export async function getSimBalance(financialAccountId) {
  const supabase = getSupabaseServiceClient();
  const { data } = await supabase
    .from('sim_balances')
    .select('balance_minor, currency_code, last_updated_at')
    .eq('financial_account_id', financialAccountId)
    .maybeSingle();
  return data || null;
}

/**
 * Look up a SORELO account by its account number.
 * Used by the transfer UI to resolve recipients before confirmation.
 * Returns { id, account_number, currency_code, display_name, account_holder, status, user_id }
 * Returns null if not found.
 */
export async function lookupAccountByNumber(accountNumber) {
  if (!accountNumber?.trim()) return null;
  const supabase = getSupabaseServiceClient();
  const { data } = await supabase
    .from('financial_accounts')
    .select('id, account_number, account_reference, currency_code, display_name, account_holder, status, user_id')
    .eq('account_number', accountNumber.trim().toUpperCase())
    .maybeSingle();
  return data || null;
}

/**
 * Seed a balance for an account (admin only).
 */
export async function seedSimBalance({ financialAccountId, userId, currencyCode, amountMinor, seededBy }) {
  const supabase = getSupabaseServiceClient();
  const { error } = await supabase
    .from('sim_balances')
    .upsert({
      financial_account_id: financialAccountId,
      user_id:              userId,
      currency_code:        currencyCode,
      balance_minor:        amountMinor,
      is_simulation:        true,
      updated_by:           seededBy,
      last_updated_at:      new Date().toISOString(),
    }, { onConflict: 'financial_account_id' });

  if (error) throw new Error(`Seed balance failed: ${error.message}`);

  await writeAuditLog({
    eventType:   'balance.seeded',
    entityType:  'sim_balance',
    entityId:    financialAccountId,
    actorId:     seededBy,
    source:      'admin',
    description: `Balance seeded: ${amountMinor} ${currencyCode} for account ${financialAccountId}`,
    afterState:  { amountMinor, currencyCode },
  });
}

/**
 * Execute an internal SORELO-to-SORELO Transfer atomically.
 * Uses the execute_sim_internal_transfer() PostgreSQL function which:
 *   1. Locks both balance rows
 *   2. Checks sender has sufficient balance
 *   3. Debits sender
 *   4. Credits recipient
 *   5. Creates the transfer record
 *   6. All in one database transaction — partial failures are impossible
 */
export async function executeInternalTransfer({
  senderUserId,
  senderAccountId,
  senderCurrency,
  amountMinor,
  recipientAccountId,
  recipientUserId,
  recipientName,
  destinationCurrency,
  description,
  transferReference,
  beneficiaryId = null,
  institutionId = null,
  idempotencyKey = null,
}) {
  if (!senderUserId || !senderAccountId || !recipientAccountId || !amountMinor) {
    throw new Error('Missing required fields for internal transfer.');
  }
  if (senderAccountId === recipientAccountId) {
    throw new Error('Cannot transfer to the same account.');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('Amount must be a positive integer (minor units).');
  }

  const supabase = getSupabaseServiceClient();
  const iKey     = idempotencyKey || generateIdempotencyKey('TXN');
  const ref      = generateReference('TXN');

  const { data: existing } = await supabase.from('sim_transfers')
    .select('id, reference, fee_minor, total_debit_minor, credit_amount_minor, exchange_rate_minor, status')
    .eq('idempotency_key', iKey).maybeSingle();
  if (existing) return {
    transferId: existing.id, reference: existing.reference, idempotencyKey: iKey,
    feeMinor: existing.fee_minor, totalDebitMinor: existing.total_debit_minor,
    creditAmountMinor: existing.credit_amount_minor, rate: Number(existing.exchange_rate_minor),
    status: existing.status, duplicate: true,
  };

  await assertPendingModeConfigurationAvailable(supabase, 'internal');

  const fxQuote = await getSimFxRate(senderCurrency, destinationCurrency);
  const { rate, feePercent } = fxQuote;
  const { feeMinor, totalDebitMinor, creditAmountMinor } =
    calculateTransferAmounts(amountMinor, senderCurrency, destinationCurrency, rate, feePercent);

  const { data: transferId, error } = await supabase.rpc('execute_sim_internal_transfer', {
    p_idempotency_key:      iKey,
    p_reference:            ref,
    p_institution_id:       institutionId,
    p_sender_user_id:       senderUserId,
    p_sender_account_id:    senderAccountId,
    p_sender_currency:      senderCurrency,
    p_debit_amount_minor:   amountMinor,
    p_recipient_user_id:    recipientUserId,
    p_recipient_account_id: recipientAccountId,
    p_recipient_name:       recipientName,
    p_destination_currency: destinationCurrency,
    p_credit_amount_minor:  creditAmountMinor,
    p_exchange_rate:        rate,
    p_fee_minor:            feeMinor,
    p_total_debit_minor:    totalDebitMinor,
    p_description:          description || 'SORELO internal transfer',
    p_transfer_reference:   transferReference || null,
    p_beneficiary_id:       beneficiaryId,
  });

  if (error) {
    // Surface meaningful errors to the caller
    throw new Error(error.message);
  }

  await persistFxSnapshot(supabase, transferId, fxQuote);

  const { data: savedTransfer } = await supabase.from('sim_transfers')
    .select('status, pending_reason, pending_review_at').eq('id', transferId).maybeSingle();

  await writeAuditLog({
    institutionId,
    eventType:   savedTransfer?.status === 'pending' ? 'transfer.internal.pending' : 'transfer.internal.completed',
    entityType:  'sim_transfer',
    entityId:    transferId,
    actorId:     senderUserId,
    source:      'user',
    description: `Internal transfer ${ref}: ${amountMinor} ${senderCurrency} → ${recipientAccountId} (${creditAmountMinor} ${destinationCurrency})`,
    afterState:  { reference: ref, amountMinor, senderCurrency, creditAmountMinor, destinationCurrency, feeMinor, totalDebitMinor },
  });

  return { transferId, reference: ref, idempotencyKey: iKey, feeMinor, totalDebitMinor, creditAmountMinor, rate,
    status: savedTransfer?.status, pendingReason: savedTransfer?.pending_reason, pendingReviewAt: savedTransfer?.pending_review_at };
}

/**
 * Execute an international (simulated outbound) transfer.
 * Debits sender's internal balance.
 * Does NOT credit any external account.
 */
export async function executeInternationalTransfer({
  senderUserId, senderAccountId, senderCurrency, amountMinor,
  recipientName, recipientAccountNumber, recipientBankName, recipientCountry,
  recipientIban, recipientBic, recipientRoutingCode, recipientBankAddress,
  recipientBankCountry, destinationCurrency, description, transferReference,
  beneficiaryId = null, institutionId = null, idempotencyKey = null,
  bankIdentification = null,
  transferType = 'international',
}) {
  if (!senderUserId || !senderAccountId || !amountMinor || !recipientName) {
    throw new Error('Missing required fields for international transfer.');
  }

  const supabase = getSupabaseServiceClient();
  const iKey = idempotencyKey || generateIdempotencyKey('INT');
  const ref = generateReference('INT');

  const { data: existing } = await supabase
    .from('sim_transfers').select('id, reference, fee_minor, total_debit_minor, credit_amount_minor, exchange_rate_minor')
    .eq('idempotency_key', iKey).maybeSingle();
  if (existing) {
    return { transferId: existing.id, reference: existing.reference, idempotencyKey: iKey,
      feeMinor: existing.fee_minor, totalDebitMinor: existing.total_debit_minor,
      creditAmountMinor: existing.credit_amount_minor, rate: parseFloat(existing.exchange_rate_minor), duplicate: true };
  }

  await assertPendingModeConfigurationAvailable(supabase, transferType);
  const fxQuote = await getSimFxRate(senderCurrency, destinationCurrency);
  const { rate, feePercent } = fxQuote;
  const { feeMinor, totalDebitMinor, creditAmountMinor } =
    calculateTransferAmounts(amountMinor, senderCurrency, destinationCurrency, rate, feePercent);

  const identificationStatus = bankIdentification?.status || 'unidentified';
  const identificationSource = bankIdentification?.source || 'not_available';
  const identificationMetadata = bankIdentification ? bankIdentification : {};

  const { data: transferId, error } = await supabase.rpc('execute_sim_international_transfer', {
    p_idempotency_key: iKey,
    p_reference: ref,
    // Both reference fields are part of the PostgreSQL signature:
    // p_reference is the generated transaction reference and
    // p_transfer_reference is the optional customer-supplied reference.
    p_institution_id: institutionId || null,
    p_sender_user_id: senderUserId,
    p_sender_account_id: senderAccountId,
    p_sender_currency: senderCurrency,
    p_debit_amount_minor: amountMinor,
    p_recipient_name: recipientName,
    p_recipient_account_number: recipientAccountNumber || null,
    p_recipient_bank_name: bankIdentification?.bank?.officialName || bankIdentification?.bank?.name || recipientBankName || null,
    p_recipient_country: recipientCountry || null,
    p_recipient_iban: recipientIban || null,
    p_recipient_bic: bankIdentification?.bank?.swiftBic || recipientBic || null,
    p_recipient_routing_code: recipientRoutingCode || null,
    p_recipient_bank_address: bankIdentification?.bank?.address || recipientBankAddress || null,
    p_recipient_bank_country: recipientBankCountry || recipientCountry || null,
    p_destination_currency: destinationCurrency,
    p_credit_amount_minor: creditAmountMinor,
    p_exchange_rate: rate,
    p_fx_provider: fxQuote.provider || null,
    p_fx_retrieved_at: fxQuote.retrievedAt || null,
    p_fee_minor: feeMinor,
    p_total_debit_minor: totalDebitMinor,
    p_description: description || 'External bank transfer instruction',
    p_transfer_reference: transferReference || null,
    p_beneficiary_id: beneficiaryId || null,
    p_bank_identification_status: identificationStatus,
    p_bank_identification_source: identificationSource,
    p_bank_identification_metadata: identificationMetadata,
    p_estimated_processing: 'Processing time depends on the connected banking partner',
    p_transfer_type: transferType,
  });

  if (error) throw new Error(error.message);

  await persistFxSnapshot(supabase, transferId, fxQuote);

  const { data: savedTransfer } = await supabase.from('sim_transfers')
    .select('status, pending_reason, pending_review_at').eq('id', transferId).maybeSingle();

  await writeAuditLog({
    institutionId,
    eventType: savedTransfer?.status === 'pending' ? 'transfer.international.pending' : 'transfer.international.completed',
    entityType: 'sim_transfer',
    entityId: transferId,
    actorId: senderUserId,
    source: 'user',
    description: `Simulated international transfer ${ref}: ${amountMinor} ${senderCurrency} to ${recipientName}`,
    afterState: { reference: ref, rate, feeMinor, totalDebitMinor, creditAmountMinor, isSimulation: true },
  });

  return { transferId, reference: ref, idempotencyKey: iKey, feeMinor,
    totalDebitMinor, creditAmountMinor, rate, status: savedTransfer?.status,
    pendingReason: savedTransfer?.pending_reason, pendingReviewAt: savedTransfer?.pending_review_at,
    isSimulation: true };
}

/**
 * Reverse a completed transfer — credits sender back, debits recipient (internal).
 * Fixed: properly fetches current balance before updating.
 */
export async function reverseTransfer({ transferId, reversedBy, reason }) {
  const supabase = getSupabaseServiceClient();

  const { data: original, error: fetchErr } = await supabase
    .from('sim_transfers')
    .select('*')
    .eq('id', transferId)
    .single();

  if (fetchErr || !original) throw new Error('Transfer not found.');
  if (original.status !== 'completed') {
    throw new Error(`Only completed transfers can be reversed. Current status: ${original.status}`);
  }

  // Fetch sender's current balance then credit back
  const { data: senderBal, error: senderBalErr } = await supabase
    .from('sim_balances')
    .select('balance_minor')
    .eq('financial_account_id', original.sender_account_id)
    .single();

  if (senderBalErr || !senderBal) throw new Error('Sender balance record not found during reversal.');

  const { error: creditSenderErr } = await supabase
    .from('sim_balances')
    .update({
      balance_minor:   senderBal.balance_minor + original.total_debit_minor,
      last_updated_at: new Date().toISOString(),
    })
    .eq('financial_account_id', original.sender_account_id);

  if (creditSenderErr) throw new Error(`Failed to credit sender during reversal: ${creditSenderErr.message}`);

  // For internal transfers: debit recipient back (floor at zero)
  if (original.transfer_type === 'internal' && original.recipient_account_id) {
    const { data: recBal, error: recBalErr } = await supabase
      .from('sim_balances')
      .select('balance_minor')
      .eq('financial_account_id', original.recipient_account_id)
      .single();

    if (!recBalErr && recBal) {
      const newRecBal = Math.max(0, recBal.balance_minor - original.credit_amount_minor);
      await supabase
        .from('sim_balances')
        .update({ balance_minor: newRecBal, last_updated_at: new Date().toISOString() })
        .eq('financial_account_id', original.recipient_account_id);
    }
  }

  const reversalRef = generateReference('REV');
  const iKey        = generateIdempotencyKey('REV');

  // Create reversal record
  const { data: reversal, error: revErr } = await supabase
    .from('sim_transfers')
    .insert({
      idempotency_key:      iKey,
      reference:            reversalRef,
      transfer_type:        original.transfer_type,
      status:               'reversed',
      institution_id:       original.institution_id,
      sender_user_id:       original.sender_user_id,
      sender_account_id:    original.sender_account_id,
      sender_currency:      original.sender_currency,
      debit_amount_minor:   original.total_debit_minor,
      recipient_name:       original.recipient_name,
      destination_currency: original.sender_currency,
      credit_amount_minor:  original.total_debit_minor,
      exchange_rate_minor:  1.0,
      fee_minor:            0,
      total_debit_minor:    original.total_debit_minor,
      description:          `REVERSAL of ${original.reference}: ${reason}`,
      is_simulation:        true,
      reversed_by_id:       transferId,
      completed_at:         new Date().toISOString(),
    })
    .select('id').single();

  if (revErr) throw new Error(`Reversal record failed: ${revErr.message}`);

  // Mark original as reversed
  await supabase
    .from('sim_transfers')
    .update({ status: 'reversed', reversed_by_id: reversal.id })
    .eq('id', transferId);

  await writeAuditLog({
    institutionId: original.institution_id,
    eventType:     'transfer.reversed',
    entityType:    'sim_transfer',
    entityId:      transferId,
    actorId:       reversedBy,
    source:        'admin',
    description:   `Transfer ${original.reference} reversed. Reason: ${reason}. Reversal ref: ${reversalRef}`,
    beforeState:   { status: 'completed' },
    afterState:    { status: 'reversed', reversalRef },
  });

  return { reversalId: reversal.id, reversalRef };
}

/** Get transfer history for a customer. */
export async function getCustomerTransfers(userId, limit = 50, offset = 0, { search = '', status = '' } = {}) {
  const supabase = getSupabaseServiceClient();
  const end = offset + limit - 1;
  // Records hidden by an administrator are hidden only from this customer's
  // history. Financial records and balances are unchanged.
  const { transferIds: hiddenTransferIds, adjustmentIds: hiddenAdjustmentIds } =
    await getHiddenHistoryIds(supabase, userId);

  let transfersQuery = supabase
    .from('sim_transfers')
    .select('*')
    .or(`sender_user_id.eq.${userId},recipient_user_id.eq.${userId}`)
    .order('initiated_at', { ascending: false })
    .range(0, end);
  if (hiddenTransferIds.length) transfersQuery = transfersQuery.not('id', 'in', `(${hiddenTransferIds.join(',')})`);
  if (status === 'pending') transfersQuery = transfersQuery.in('status', ['pending', 'review_required']);
  else if (status === 'processing') transfersQuery = transfersQuery.in('status', ['processing', 'compliance_review', 'sent_to_intermediary', 'received_by_destination']);
  else if (status) transfersQuery = transfersQuery.eq('status', status);
  if (search) {
    const safeSearch = search.replace(/[,%*()]/g, ' ').trim();
    if (safeSearch) transfersQuery = transfersQuery.or(`reference.ilike.%${safeSearch}%,recipient_name.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%`);
  }

  const [transfersResult, accountsResult] = await Promise.all([
    transfersQuery,
    supabase.from('financial_accounts').select('id').eq('user_id', userId),
  ]);

  if (transfersResult.error) throw new Error(`getCustomerTransfers failed: ${transfersResult.error.message}`);
  if (accountsResult.error) throw new Error(`getCustomerTransfers accounts failed: ${accountsResult.error.message}`);

  const accountIds = (accountsResult.data || []).map(account => account.id);
  let adjustments = [];
  if (accountIds.length) {
    let adjustmentQuery = supabase.from('balance_adjustments')
      .select('id, financial_account_id, reference, operation, amount_minor, currency_code, reason, status, created_at')
      .in('financial_account_id', accountIds)
      .eq('status', 'posted')
      .order('created_at', { ascending: false })
      .range(0, end);
    if (hiddenAdjustmentIds.length && adjustmentQuery) adjustmentQuery = adjustmentQuery.not('id', 'in', `(${hiddenAdjustmentIds.join(',')})`);
    if (status && status !== 'posted') adjustmentQuery = null;
    if (search && adjustmentQuery) {
      const safeSearch = search.replace(/[,%*()]/g, ' ').trim();
      if (safeSearch) adjustmentQuery = adjustmentQuery.or(`reference.ilike.%${safeSearch}%,reason.ilike.%${safeSearch}%`);
    }
    const { data, error } = adjustmentQuery ? await adjustmentQuery : { data: [], error: null };
    if (error) throw new Error(`getCustomerTransfers adjustments failed: ${error.message}`);
    adjustments = (data || []).map(adjustment => ({
      id: adjustment.id,
      reference: adjustment.reference,
      transfer_type: 'adjustment',
      status: adjustment.status,
      sender_user_id: userId,
      sender_account_id: adjustment.financial_account_id,
      sender_currency: adjustment.currency_code,
      debit_amount_minor: adjustment.operation === 'debit' ? adjustment.amount_minor : 0,
      recipient_name: adjustment.operation === 'credit' ? 'Administrative credit' : 'Administrative debit',
      destination_currency: adjustment.currency_code,
      credit_amount_minor: adjustment.operation === 'credit' ? adjustment.amount_minor : 0,
      exchange_rate_minor: 1,
      fee_minor: 0,
      total_debit_minor: adjustment.operation === 'debit' ? adjustment.amount_minor : 0,
      description: `Account ${adjustment.operation}: ${adjustment.reason}`,
      initiated_at: adjustment.created_at,
      is_simulation: true,
      adjustment_operation: adjustment.operation,
      adjustment_amount_minor: adjustment.amount_minor,
    }));
  }

  return [...(transfersResult.data || []), ...adjustments]
    .sort((a, b) => new Date(b.initiated_at || 0) - new Date(a.initiated_at || 0))
    .slice(offset, offset + limit);
}

// Keep old names as aliases so existing imports don't break
export const executeInternalSimTransfer      = executeInternalTransfer;
export const executeInternationalSimTransfer = executeInternationalTransfer;
export const reverseSimTransfer              = reverseTransfer;
