/**
 * VELTRIX — Simulated Transfer Service
 * Server-side only. Never import in client components.
 *
 * SIMULATION NOTICE:
 * All transfers processed by this service are simulations only.
 * No real funds are moved. No connection to any external payment provider.
 * Balances are demonstration figures only.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference, generateIdempotencyKey } from './idempotency';

export const SIM_NOTICE = 'VELTRIX DEMO: This is a simulated transaction. No real funds are moved.';
export const SIM_FEE_PERCENT = 1.5;

/**
 * Get or calculate a simulated FX rate between two currencies.
 * Returns { rate, feePercent } where rate is a plain number.
 */
export async function getSimFxRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return { rate: 1.0, feePercent: 0.5 };

  const supabase = getSupabaseServiceClient();
  const { data } = await supabase
    .from('sim_fx_rates')
    .select('rate, fee_percent')
    .eq('base_currency', fromCurrency)
    .eq('quote_currency', toCurrency)
    .maybeSingle();

  if (data) return { rate: parseFloat(data.rate), feePercent: parseFloat(data.fee_percent) };

  // Fallback: 1.0 with note
  return { rate: 1.0, feePercent: SIM_FEE_PERCENT };
}

/**
 * Calculate transfer amounts (all in minor units, using integer arithmetic).
 */
export function calculateTransferAmounts(amountMinor, fromCurrency, toCurrency, rate, feePercent) {
  // Fee = floor(amount * feePercent / 100)
  const feeMinor         = Math.floor((amountMinor * feePercent) / 100);
  const totalDebitMinor  = amountMinor + feeMinor;
  // Credit = floor(amount * rate) — no floating point accumulation
  const creditAmountMinor = fromCurrency === toCurrency
    ? amountMinor
    : Math.floor(amountMinor * rate);

  return { feeMinor, totalDebitMinor, creditAmountMinor };
}

/**
 * Get a customer's simulated balance for an account.
 */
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
 * Seed a simulated balance for an account (admin only).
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
    eventType:   'sim_balance.seeded',
    entityType:  'sim_balance',
    entityId:    financialAccountId,
    actorId:     seededBy,
    source:      'admin',
    description: `Simulated balance seeded: ${amountMinor} ${currencyCode} for account ${financialAccountId}`,
    afterState:  { amountMinor, currencyCode, isSimulation: true },
  });
}

/**
 * Execute an internal simulated transfer (VELTRIX-to-VELTRIX).
 * Uses the atomic PostgreSQL function execute_sim_internal_transfer().
 */
export async function executeInternalSimTransfer({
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
    throw new Error('[VELTRIX_SIM] Missing required fields for internal transfer.');
  }
  if (senderAccountId === recipientAccountId) {
    throw new Error('[VELTRIX_SIM] Cannot transfer to the same account.');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('[VELTRIX_SIM] amountMinor must be a positive integer.');
  }

  const supabase = getSupabaseServiceClient();
  const iKey     = idempotencyKey || generateIdempotencyKey('SIM');
  const ref      = generateReference('SIM');

  const { rate, feePercent } = await getSimFxRate(senderCurrency, destinationCurrency);
  const { feeMinor, totalDebitMinor, creditAmountMinor } =
    calculateTransferAmounts(amountMinor, senderCurrency, destinationCurrency, rate, feePercent);

  // Call atomic DB function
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
    p_description:          description || SIM_NOTICE,
    p_transfer_reference:   transferReference || null,
    p_beneficiary_id:       beneficiaryId,
  });

  if (error) throw new Error(`[VELTRIX_SIM] Internal transfer failed: ${error.message}`);

  await writeAuditLog({
    institutionId,
    eventType:   'sim_transfer.internal.completed',
    entityType:  'sim_transfer',
    entityId:    transferId,
    actorId:     senderUserId,
    source:      'user',
    description: `Simulated internal transfer ${ref}: ${amountMinor} ${senderCurrency} from ${senderAccountId} to ${recipientAccountId}`,
    afterState:  { reference: ref, amountMinor, senderCurrency, creditAmountMinor, destinationCurrency, status: 'completed', isSimulation: true },
  });

  return { transferId, reference: ref, idempotencyKey: iKey };
}

/**
 * Execute an international simulated transfer.
 * Debits sender only — no real external credit occurs.
 */
export async function executeInternationalSimTransfer({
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
    throw new Error('[VELTRIX_SIM] Missing required fields for international transfer.');
  }

  const supabase = getSupabaseServiceClient();
  const iKey     = idempotencyKey || generateIdempotencyKey('SIM');
  const ref      = generateReference('SINT');

  // Idempotency check
  const { data: existing } = await supabase
    .from('sim_transfers')
    .select('id, reference')
    .eq('idempotency_key', iKey)
    .maybeSingle();

  if (existing) return { transferId: existing.id, reference: existing.reference, idempotencyKey: iKey };

  const { rate, feePercent } = await getSimFxRate(senderCurrency, destinationCurrency);
  const { feeMinor, totalDebitMinor, creditAmountMinor } =
    calculateTransferAmounts(amountMinor, senderCurrency, destinationCurrency, rate, feePercent);

  // Check simulated balance
  const bal = await getSimBalance(senderAccountId);
  if (!bal) throw new Error('[VELTRIX_SIM] Simulated balance not found for this account.');
  if (bal.balance_minor < totalDebitMinor) {
    throw new Error(
      `[VELTRIX_SIM] Insufficient simulated balance. Available: ${bal.balance_minor}, Required: ${totalDebitMinor}.`
    );
  }

  // Debit sender balance
  const { error: debitError } = await supabase
    .from('sim_balances')
    .update({
      balance_minor:   bal.balance_minor - totalDebitMinor,
      last_updated_at: new Date().toISOString(),
    })
    .eq('financial_account_id', senderAccountId);

  if (debitError) throw new Error(`[VELTRIX_SIM] Balance debit failed: ${debitError.message}`);

  // Create transfer record
  const { data: transfer, error: transferError } = await supabase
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
      description:              description || SIM_NOTICE,
      transfer_reference:       transferReference || null,
      is_simulation:            true,
      completed_at:             new Date().toISOString(),
    })
    .select('id')
    .single();

  if (transferError) throw new Error(`[VELTRIX_SIM] Transfer record failed: ${transferError.message}`);

  await writeAuditLog({
    institutionId,
    eventType:   'sim_transfer.international.completed',
    entityType:  'sim_transfer',
    entityId:    transfer.id,
    actorId:     senderUserId,
    source:      'user',
    description: `Simulated international transfer ${ref}: ${amountMinor} ${senderCurrency} to ${recipientName} (${destinationCurrency})`,
    afterState:  { reference: ref, amountMinor, senderCurrency, creditAmountMinor, destinationCurrency, rate, status: 'completed', isSimulation: true },
  });

  return { transferId: transfer.id, reference: ref, idempotencyKey: iKey };
}

/**
 * Reverse a completed simulated transfer.
 * Creates a reversal record and credits back the sender.
 */
export async function reverseSimTransfer({ transferId, reversedBy, reason }) {
  const supabase = getSupabaseServiceClient();

  const { data: original, error: fetchError } = await supabase
    .from('sim_transfers')
    .select('*')
    .eq('id', transferId)
    .single();

  if (fetchError || !original) throw new Error('[VELTRIX_SIM] Transfer not found.');
  if (original.status !== 'completed') {
    throw new Error(`[VELTRIX_SIM] Only completed transfers can be reversed. Status: ${original.status}`);
  }

  const reversalRef = generateReference('REV');
  const iKey        = generateIdempotencyKey('REV');

  // Credit sender back
  await supabase
    .from('sim_balances')
    .update({
      balance_minor:   supabase.rpc('balance_minor', {}) + original.total_debit_minor,
      last_updated_at: new Date().toISOString(),
    })
    .eq('financial_account_id', original.sender_account_id);

  // For internal: debit recipient back
  if (original.transfer_type === 'internal' && original.recipient_account_id) {
    const { data: recBal } = await supabase
      .from('sim_balances')
      .select('balance_minor')
      .eq('financial_account_id', original.recipient_account_id)
      .single();

    if (recBal) {
      const newBal = Math.max(0, recBal.balance_minor - original.credit_amount_minor);
      await supabase
        .from('sim_balances')
        .update({ balance_minor: newBal, last_updated_at: new Date().toISOString() })
        .eq('financial_account_id', original.recipient_account_id);
    }
  }

  // Create reversal record
  const { data: reversal } = await supabase
    .from('sim_transfers')
    .insert({
      idempotency_key:          iKey,
      reference:                reversalRef,
      transfer_type:            original.transfer_type,
      status:                   'reversed',
      institution_id:           original.institution_id,
      sender_user_id:           original.sender_user_id,
      sender_account_id:        original.sender_account_id,
      sender_currency:          original.sender_currency,
      debit_amount_minor:       original.total_debit_minor,
      recipient_name:           original.recipient_name,
      destination_currency:     original.sender_currency,
      credit_amount_minor:      original.total_debit_minor,
      exchange_rate_minor:      1.0,
      fee_minor:                0,
      total_debit_minor:        original.total_debit_minor,
      description:              `REVERSAL of ${original.reference}: ${reason}`,
      is_simulation:            true,
      reversed_by_id:           transferId,
      completed_at:             new Date().toISOString(),
    })
    .select('id').single();

  // Mark original as reversed
  await supabase
    .from('sim_transfers')
    .update({ status: 'reversed', reversed_by_id: reversal.id })
    .eq('id', transferId);

  await writeAuditLog({
    institutionId: original.institution_id,
    eventType:     'sim_transfer.reversed',
    entityType:    'sim_transfer',
    entityId:      transferId,
    actorId:       reversedBy,
    source:        'admin',
    description:   `Simulated transfer ${original.reference} reversed. Reason: ${reason}. Reversal ref: ${reversalRef}`,
    beforeState:   { status: 'completed' },
    afterState:    { status: 'reversed', reversalRef },
  });

  return { reversalId: reversal.id, reversalRef };
}

/**
 * Get transfer history for a customer.
 */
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
