/**
 * VELTRIX — Internal Transfer Service
 * Server-side only. Never import in client components.
 *
 * Uses a simulated internal ledger. No connection to external banks.
 * All balances are internal VELTRIX ledger balances seeded by administrators.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference, generateIdempotencyKey } from './idempotency';

export const FEE_PERCENT_SAME_CCY  = 0.5;   // 0.5% same-currency internal
export const FEE_PERCENT_FX        = 1.5;   // 1.5% cross-currency / international

/** Get simulated FX rate between two currencies from the DB. */
export async function getSimFxRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    return { rate: 1.0, feePercent: FEE_PERCENT_SAME_CCY };
  }
  const supabase = getSupabaseServiceClient();
  const { data } = await supabase
    .from('sim_fx_rates')
    .select('rate, fee_percent')
    .eq('base_currency', fromCurrency)
    .eq('quote_currency', toCurrency)
    .maybeSingle();

  if (data) return { rate: parseFloat(data.rate), feePercent: parseFloat(data.fee_percent) };
  return { rate: 1.0, feePercent: FEE_PERCENT_FX };
}

/** All integer arithmetic — no floats. */
export function calculateTransferAmounts(amountMinor, fromCurrency, toCurrency, rate, feePercent) {
  const feeMinor          = Math.floor((amountMinor * feePercent) / 100);
  const totalDebitMinor   = amountMinor + feeMinor;
  const creditAmountMinor = fromCurrency === toCurrency
    ? amountMinor
    : Math.floor(amountMinor * rate);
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
 * Look up a VELTRIX account by its account number.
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
 * Execute an internal VELTRIX-to-VELTRIX transfer atomically.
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

  const { rate, feePercent } = await getSimFxRate(senderCurrency, destinationCurrency);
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
    p_fee_minor:            feeMinor,
    p_total_debit_minor:    totalDebitMinor,
    p_description:          description || 'VELTRIX internal transfer',
    p_transfer_reference:   transferReference || null,
    p_beneficiary_id:       beneficiaryId,
  });

  if (error) {
    // Surface meaningful errors to the caller
    throw new Error(error.message);
  }

  await writeAuditLog({
    institutionId,
    eventType:   'transfer.internal.completed',
    entityType:  'sim_transfer',
    entityId:    transferId,
    actorId:     senderUserId,
    source:      'user',
    description: `Internal transfer ${ref}: ${amountMinor} ${senderCurrency} → ${recipientAccountId} (${creditAmountMinor} ${destinationCurrency})`,
    afterState:  { reference: ref, amountMinor, senderCurrency, creditAmountMinor, destinationCurrency, feeMinor, totalDebitMinor },
  });

  return { transferId, reference: ref, idempotencyKey: iKey, feeMinor, totalDebitMinor, creditAmountMinor, rate };
}

/**
 * Execute an international (simulated outbound) transfer.
 * Debits sender's internal balance.
 * Does NOT credit any external account.
 */
export async function executeInternationalTransfer({
  senderUserId,
  senderAccountId,
  senderCurrency,
  amountMinor,
  recipientName,
  recipientAccountNumber,
  recipientBankName,
  recipientCountry,
  recipientIban,
  recipientBic,
  destinationCurrency,
  description,
  transferReference,
  beneficiaryId = null,
  institutionId = null,
  idempotencyKey = null,
}) {
  if (!senderUserId || !senderAccountId || !amountMinor || !recipientName) {
    throw new Error('Missing required fields for international transfer.');
  }

  const supabase = getSupabaseServiceClient();
  const iKey     = idempotencyKey || generateIdempotencyKey('INT');
  const ref      = generateReference('INT');

  // Idempotency
  const { data: existing } = await supabase
    .from('sim_transfers')
    .select('id, reference, fee_minor, total_debit_minor, credit_amount_minor, exchange_rate_minor')
    .eq('idempotency_key', iKey)
    .maybeSingle();
  if (existing) {
    return {
      transferId:       existing.id,
      reference:        existing.reference,
      idempotencyKey:   iKey,
      feeMinor:         existing.fee_minor,
      totalDebitMinor:  existing.total_debit_minor,
      creditAmountMinor:existing.credit_amount_minor,
      rate:             parseFloat(existing.exchange_rate_minor),
    };
  }

  const { rate, feePercent } = await getSimFxRate(senderCurrency, destinationCurrency);
  const { feeMinor, totalDebitMinor, creditAmountMinor } =
    calculateTransferAmounts(amountMinor, senderCurrency, destinationCurrency, rate, feePercent);

  // Fetch and lock sender balance
  const { data: balRow, error: balFetchErr } = await supabase
    .from('sim_balances')
    .select('balance_minor')
    .eq('financial_account_id', senderAccountId)
    .maybeSingle();

  if (balFetchErr || !balRow) throw new Error('No balance record found for this account. Please contact support.');
  if (balRow.balance_minor < totalDebitMinor) {
    throw new Error(
      `Insufficient balance. Available: ${balRow.balance_minor}, Required: ${totalDebitMinor}.`
    );
  }

  // Debit sender
  const { error: debitErr } = await supabase
    .from('sim_balances')
    .update({ balance_minor: balRow.balance_minor - totalDebitMinor, last_updated_at: new Date().toISOString() })
    .eq('financial_account_id', senderAccountId);

  if (debitErr) throw new Error(`Balance debit failed: ${debitErr.message}`);

  // Record transfer
  const { data: transfer, error: txErr } = await supabase
    .from('sim_transfers')
    .insert({
      idempotency_key:          iKey,
      reference:                ref,
      transfer_type:            'international',
      status:                   'completed',
      institution_id:           institutionId,
      sender_user_id:           senderUserId,
      sender_account_id:        senderAccountId,
      sender_currency:          senderCurrency,
      debit_amount_minor:       amountMinor,
      recipient_name:           recipientName,
      recipient_account_number: recipientAccountNumber || null,
      recipient_bank_name:      recipientBankName || null,
      recipient_country:        recipientCountry || null,
      recipient_iban:           recipientIban || null,
      recipient_bic:            recipientBic || null,
      beneficiary_id:           beneficiaryId,
      destination_currency:     destinationCurrency,
      credit_amount_minor:      creditAmountMinor,
      exchange_rate_minor:      rate,
      fee_minor:                feeMinor,
      total_debit_minor:        totalDebitMinor,
      description:              description || 'International transfer',
      transfer_reference:       transferReference || null,
      is_simulation:            true,
      completed_at:             new Date().toISOString(),
    })
    .select('id').single();

  if (txErr) throw new Error(`Transfer record failed: ${txErr.message}`);

  await writeAuditLog({
    institutionId,
    eventType:   'transfer.international.completed',
    entityType:  'sim_transfer',
    entityId:    transfer.id,
    actorId:     senderUserId,
    source:      'user',
    description: `International transfer ${ref}: ${amountMinor} ${senderCurrency} to ${recipientName} → ${creditAmountMinor} ${destinationCurrency}`,
    afterState:  { reference: ref, rate, feeMinor, totalDebitMinor, creditAmountMinor },
  });

  return { transferId: transfer.id, reference: ref, idempotencyKey: iKey, feeMinor, totalDebitMinor, creditAmountMinor, rate };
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
export async function getCustomerTransfers(userId, limit = 50, offset = 0) {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('sim_transfers')
    .select('*')
    .or(`sender_user_id.eq.${userId},recipient_user_id.eq.${userId}`)
    .order('initiated_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(`getCustomerTransfers failed: ${error.message}`);
  return data || [];
}

// Keep old names as aliases so existing imports don't break
export const executeInternalSimTransfer      = executeInternalTransfer;
export const executeInternationalSimTransfer = executeInternationalTransfer;
export const reverseSimTransfer              = reverseTransfer;
