/**
 * VELTRIX — Transaction Lifecycle Service
 * Server-side only. Never import in client components.
 *
 * A transaction must NEVER be marked successful because a customer
 * clicked a button. Only verified provider responses or authorised
 * institutional operations may advance a transaction state.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { checkIdempotency, generateReference } from './idempotency';

/**
 * Initiate a transaction record. Returns immediately in 'initiated' state.
 * Does NOT move real money. The caller is responsible for advancing the state
 * after receiving a verified response from an authorised provider.
 */
export async function initiateTransaction({
  institutionId,
  idempotencyKey,
  transactionType,
  currencyCode,
  amountMinor,
  sourceAccountId = null,
  destAccountId   = null,
  initiatedBy,
  metadata = {},
}) {
  if (!institutionId || !idempotencyKey || !transactionType ||
      !currencyCode || !amountMinor || !initiatedBy) {
    throw new Error('[VELTRIX] initiateTransaction: all required fields must be provided.');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('[VELTRIX] amountMinor must be a positive integer.');
  }

  // ── Idempotency check ─────────────────────────────────────────────────────
  const existing = await checkIdempotency(idempotencyKey);
  if (existing) {
    // Return the existing record — do not create a duplicate
    return { transactionId: existing.id, reference: existing.reference, duplicate: true };
  }

  const supabase   = getSupabaseServiceClient();
  const reference  = generateReference('TXN');

  const { data, error } = await supabase
    .from('transaction_references')
    .insert({
      institution_id:    institutionId,
      idempotency_key:   idempotencyKey,
      reference,
      transaction_type:  transactionType,
      status:            'initiated',
      currency_code:     currencyCode,
      amount_minor:      amountMinor,
      source_account_id: sourceAccountId,
      dest_account_id:   destAccountId,
      initiated_by:      initiatedBy,
      metadata,
    })
    .select('id, reference')
    .single();

  if (error) throw new Error(`[VELTRIX] initiateTransaction failed: ${error.message}`);

  await writeAuditLog({
    institutionId,
    eventType:   'transaction.initiated',
    entityType:  'transaction_reference',
    entityId:    data.id,
    actorId:     initiatedBy,
    source:      'user',
    description: `Transaction initiated: ${reference} — ${transactionType} ${amountMinor} ${currencyCode}`,
    afterState:  { reference, transactionType, amountMinor, currencyCode, status: 'initiated' },
  });

  return { transactionId: data.id, reference, duplicate: false };
}

/**
 * Advance transaction state.
 * Valid transitions enforced by DB trigger.
 * newStatus must be one of: pending, processing, posted, failed, cancelled, reversed
 *
 * @param {string} transactionId
 * @param {string} newStatus
 * @param {object} opts
 */
export async function advanceTransactionState(transactionId, newStatus, {
  actorId,
  providerRef    = null,
  providerStatus = null,
  failureReason  = null,
  journalEntryId = null,
  metadata       = {},
} = {}) {
  const supabase = getSupabaseServiceClient();

  const updates = {
    status: newStatus,
    ...(providerRef    && { provider_ref:    providerRef }),
    ...(providerStatus && { provider_status: providerStatus }),
    ...(failureReason  && { failure_reason:  failureReason }),
    ...(journalEntryId && { journal_entry_id: journalEntryId }),
  };

  if (newStatus === 'processing') updates.processed_at = new Date().toISOString();
  if (newStatus === 'posted')     updates.posted_at     = new Date().toISOString();

  const { data: txn, error: fetchError } = await supabase
    .from('transaction_references')
    .select('status, reference, institution_id')
    .eq('id', transactionId)
    .single();

  if (fetchError) throw new Error(`[VELTRIX] Transaction not found: ${fetchError.message}`);

  const { error: updateError } = await supabase
    .from('transaction_references')
    .update(updates)
    .eq('id', transactionId);

  if (updateError) {
    throw new Error(`[VELTRIX] State transition failed: ${updateError.message}`);
  }

  await writeAuditLog({
    institutionId: txn.institution_id,
    eventType:     `transaction.${newStatus}`,
    entityType:    'transaction_reference',
    entityId:      transactionId,
    actorId:       actorId || null,
    source:        actorId ? 'user' : 'system',
    description:   `Transaction ${txn.reference} advanced: ${txn.status} → ${newStatus}`,
    beforeState:   { status: txn.status },
    afterState:    { status: newStatus, providerRef, providerStatus },
  });
}

/**
 * Retrieve a transaction by ID (server-side, service-role).
 */
export async function getTransaction(transactionId) {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('transaction_references')
    .select('*')
    .eq('id', transactionId)
    .single();
  if (error) throw new Error(`[VELTRIX] getTransaction failed: ${error.message}`);
  return data;
}
