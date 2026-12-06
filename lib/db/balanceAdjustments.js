/**
 * VELTRIX — Balance Adjustment Service
 * Server-side only. Never import in client components.
 *
 * Rules:
 *   - Adjustments require independent approval (maker-checker)
 *   - The requestor cannot approve their own adjustment
 *   - Approved adjustments are posted through the double-entry ledger
 *   - Direct balance column editing is never permitted
 *   - Every step is fully audited
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference } from './idempotency';
import { postJournalEntry } from './ledger';

/**
 * Request a balance adjustment. Creates a pending adjustment record
 * and a corresponding approval_request. Does NOT modify any balance.
 *
 * @param {object} params
 * @param {string} params.institutionId
 * @param {string} params.financialAccountId
 * @param {string} params.operation          'credit' | 'debit'
 * @param {number} params.amountMinor        Positive integer (minor currency units)
 * @param {string} params.currencyCode
 * @param {string} params.reason             Mandatory explanation
 * @param {string} params.requestedBy        Admin user UUID
 * @returns {{ adjustmentId: string, approvalRequestId: string, reference: string }}
 */
export async function requestBalanceAdjustment({
  institutionId,
  financialAccountId,
  operation,
  amountMinor,
  currencyCode,
  reason,
  requestedBy,
  metadata = {},
}) {
  if (!institutionId || !financialAccountId || !operation || !amountMinor || !currencyCode || !reason || !requestedBy) {
    throw new Error('[VELTRIX] requestBalanceAdjustment: all required fields must be provided.');
  }
  if (!['credit', 'debit'].includes(operation)) {
    throw new Error('[VELTRIX] operation must be "credit" or "debit".');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('[VELTRIX] amountMinor must be a positive integer.');
  }

  const supabase   = getSupabaseServiceClient();
  const reference  = generateReference('ADJ');

  // Fetch account for display info
  const { data: account } = await supabase
    .from('financial_accounts')
    .select('account_number, account_reference, currency_code')
    .eq('id', financialAccountId)
    .single();

  if (!account) throw new Error('[VELTRIX] Financial account not found.');
  if (account.currency_code !== currencyCode) {
    throw new Error('[VELTRIX] Currency code does not match the account currency.');
  }

  // Create approval request (maker step)
  const { data: approval, error: approvalError } = await supabase
    .from('approval_requests')
    .insert({
      institution_id:      institutionId,
      request_type:        'manual_adjustment',
      status:              'pending',
      title:               `Balance ${operation} — ${account.account_number || account.account_reference}`,
      description:         reason,
      amount_minor:        amountMinor,
      currency_code:       currencyCode,
      financial_account_id: financialAccountId,
      supporting_ref:      reference,
      requested_by:        requestedBy,
      metadata:            { operation, ...metadata },
    })
    .select('id')
    .single();

  if (approvalError) throw new Error(`[VELTRIX] Approval request failed: ${approvalError.message}`);

  // Create the adjustment record (pending, not yet posted)
  const { data: adjustment, error: adjError } = await supabase
    .from('balance_adjustments')
    .insert({
      institution_id:      institutionId,
      financial_account_id: financialAccountId,
      reference,
      operation,
      amount_minor:        amountMinor,
      currency_code:       currencyCode,
      reason,
      status:              'pending',
      approval_request_id: approval.id,
      requested_by:        requestedBy,
      metadata,
    })
    .select('id')
    .single();

  if (adjError) throw new Error(`[VELTRIX] Adjustment record failed: ${adjError.message}`);

  // Record submission in approval_actions
  await supabase.from('approval_actions').insert({
    approval_request_id: approval.id,
    action:              'submitted',
    performed_by:        requestedBy,
    note:                `Balance ${operation} of ${amountMinor} ${currencyCode}. Reason: ${reason}`,
  });

  await writeAuditLog({
    institutionId,
    eventType:   'balance_adjustment.requested',
    entityType:  'balance_adjustment',
    entityId:    adjustment.id,
    actorId:     requestedBy,
    source:      'admin',
    description: `Balance ${operation} of ${amountMinor} ${currencyCode} requested for account ${account.account_number || account.account_reference}. Ref: ${reference}`,
    afterState:  { reference, operation, amountMinor, currencyCode, reason, status: 'pending' },
  });

  return { adjustmentId: adjustment.id, approvalRequestId: approval.id, reference };
}

/**
 * Approve a balance adjustment and post it through the ledger.
 * The approver must differ from the requestor (enforced at DB level).
 *
 * @param {object} params
 * @param {string} params.adjustmentId
 * @param {string} params.approvedBy     Admin user UUID (must ≠ requestedBy)
 * @param {string} [params.note]
 * @param {string} params.debitLedgerAccountId   Ledger account to debit
 * @param {string} params.creditLedgerAccountId  Ledger account to credit
 */
export async function approveAndPostAdjustment({
  adjustmentId,
  approvedBy,
  note = '',
  debitLedgerAccountId,
  creditLedgerAccountId,
}) {
  if (!adjustmentId || !approvedBy || !debitLedgerAccountId || !creditLedgerAccountId) {
    throw new Error('[VELTRIX] approveAndPostAdjustment: all required fields must be provided.');
  }

  const supabase = getSupabaseServiceClient();

  // Fetch the adjustment
  const { data: adj, error: fetchError } = await supabase
    .from('balance_adjustments')
    .select('*')
    .eq('id', adjustmentId)
    .single();

  if (fetchError || !adj) throw new Error('[VELTRIX] Adjustment not found.');
  if (adj.status !== 'pending') {
    throw new Error(`[VELTRIX] Adjustment is not pending. Current status: ${adj.status}`);
  }
  // Maker-checker — also enforced at DB level
  if (adj.requested_by === approvedBy) {
    throw new Error('[VELTRIX] Approver must differ from requestor.');
  }

  // Post through double-entry ledger
  const { journalEntryId, reference: journalRef } = await postJournalEntry({
    institutionId:  adj.institution_id,
    description:    `Balance ${adj.operation}: ${adj.reason} (Ref: ${adj.reference})`,
    currencyCode:   adj.currency_code,
    entryType:      'standard',
    createdBy:      approvedBy,
    metadata:       { adjustmentId, adjustmentRef: adj.reference, approvedBy },
    postings: [
      {
        ledgerAccountId:    debitLedgerAccountId,
        financialAccountId: adj.operation === 'debit' ? adj.financial_account_id : null,
        side:               'debit',
        amountMinor:        adj.amount_minor,
        currencyCode:       adj.currency_code,
        description:        `${adj.operation === 'debit' ? 'Balance debit' : 'Offset credit'}: ${adj.reason}`,
      },
      {
        ledgerAccountId:    creditLedgerAccountId,
        financialAccountId: adj.operation === 'credit' ? adj.financial_account_id : null,
        side:               'credit',
        amountMinor:        adj.amount_minor,
        currencyCode:       adj.currency_code,
        description:        `${adj.operation === 'credit' ? 'Balance credit' : 'Offset debit'}: ${adj.reason}`,
      },
    ],
  });

  // Update adjustment to approved + posted
  await supabase.from('balance_adjustments').update({
    status:          'posted',
    approved_by:     approvedBy,
    approved_at:     new Date().toISOString(),
    posted_at:       new Date().toISOString(),
    journal_entry_id: journalEntryId,
  }).eq('id', adjustmentId);

  // Update approval request
  await supabase.from('approval_requests').update({
    status:      'approved',
    reviewed_by: approvedBy,
    reviewed_at: new Date().toISOString(),
  }).eq('id', adj.approval_request_id);

  // Record approval action
  await supabase.from('approval_actions').insert({
    approval_request_id: adj.approval_request_id,
    action:              'approved',
    performed_by:        approvedBy,
    note: note || `Approved and posted as journal ${journalRef}`,
  });

  await writeAuditLog({
    institutionId: adj.institution_id,
    eventType:     'balance_adjustment.posted',
    entityType:    'balance_adjustment',
    entityId:      adjustmentId,
    actorId:       approvedBy,
    source:        'admin',
    description:   `Balance adjustment ${adj.reference} approved and posted. Journal: ${journalRef}`,
    beforeState:   { status: 'pending' },
    afterState:    { status: 'posted', journalEntryId, journalRef },
  });

  return { journalEntryId, journalRef };
}

/**
 * Reject a balance adjustment.
 */
export async function rejectAdjustment({ adjustmentId, rejectedBy, reason }) {
  const supabase = getSupabaseServiceClient();

  const { data: adj } = await supabase
    .from('balance_adjustments')
    .select('status, requested_by, approval_request_id, reference, institution_id')
    .eq('id', adjustmentId)
    .single();

  if (!adj) throw new Error('[VELTRIX] Adjustment not found.');
  if (adj.status !== 'pending') throw new Error('[VELTRIX] Only pending adjustments can be rejected.');
  if (adj.requested_by === rejectedBy) throw new Error('[VELTRIX] Approver must differ from requestor.');

  await supabase.from('balance_adjustments')
    .update({ status: 'rejected' })
    .eq('id', adjustmentId);

  await supabase.from('approval_requests')
    .update({ status: 'rejected', reviewed_by: rejectedBy, reviewed_at: new Date().toISOString() })
    .eq('id', adj.approval_request_id);

  await supabase.from('approval_actions').insert({
    approval_request_id: adj.approval_request_id,
    action:              'rejected',
    performed_by:        rejectedBy,
    note:                reason || 'Rejected by approver.',
  });

  await writeAuditLog({
    institutionId: adj.institution_id,
    eventType:     'balance_adjustment.rejected',
    entityType:    'balance_adjustment',
    entityId:      adjustmentId,
    actorId:       rejectedBy,
    source:        'admin',
    description:   `Balance adjustment ${adj.reference} rejected. Reason: ${reason}`,
    afterState:    { status: 'rejected' },
  });
}
