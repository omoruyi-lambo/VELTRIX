/**
 * VELTRIX — Maker-Checker Approval Workflow Service
 * Server-side only. Never import in client components.
 *
 * Rules:
 *   1. The person creating a request cannot approve it.
 *   2. Only 'pending' requests can be approved or rejected.
 *   3. Every action is recorded immutably in approval_actions.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';

/**
 * Create an approval request (maker step).
 */
export async function createApprovalRequest({
  institutionId,
  requestType,
  title,
  description,
  amountMinor      = null,
  currencyCode     = null,
  financialAccountId = null,
  supportingRef    = null,
  requestedBy,
  metadata = {},
}) {
  if (!institutionId || !requestType || !title || !description || !requestedBy) {
    throw new Error('[VELTRIX] createApprovalRequest: all required fields must be provided.');
  }

  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('approval_requests')
    .insert({
      institution_id:      institutionId,
      request_type:        requestType,
      title,
      description,
      amount_minor:        amountMinor,
      currency_code:       currencyCode,
      financial_account_id: financialAccountId,
      supporting_ref:      supportingRef,
      requested_by:        requestedBy,
      status:              'pending',
      metadata,
    })
    .select('id')
    .single();

  if (error) throw new Error(`[VELTRIX] createApprovalRequest failed: ${error.message}`);

  // Record the submission action
  await supabase.from('approval_actions').insert({
    approval_request_id: data.id,
    action:              'submitted',
    performed_by:        requestedBy,
    note:                description,
  });

  await writeAuditLog({
    institutionId,
    eventType:   'approval.submitted',
    entityType:  'approval_request',
    entityId:    data.id,
    actorId:     requestedBy,
    source:      'admin',
    description: `Approval request submitted: ${title}`,
    afterState:  { requestType, title, status: 'pending' },
  });

  return { approvalRequestId: data.id };
}

/**
 * Approve a request (checker step).
 * The reviewer must differ from the requestor — enforced by DB trigger.
 */
export async function approveRequest({ approvalRequestId, reviewedBy, note = '' }) {
  return _reviewRequest({ approvalRequestId, reviewedBy, action: 'approved', note });
}

/**
 * Reject a request (checker step).
 */
export async function rejectRequest({ approvalRequestId, reviewedBy, note = '' }) {
  return _reviewRequest({ approvalRequestId, reviewedBy, action: 'rejected', note });
}

async function _reviewRequest({ approvalRequestId, reviewedBy, action, note }) {
  if (!approvalRequestId || !reviewedBy) {
    throw new Error('[VELTRIX] approvalRequestId and reviewedBy are required.');
  }

  const supabase = getSupabaseServiceClient();

  const { data: req, error: fetchError } = await supabase
    .from('approval_requests')
    .select('status, requested_by, title, institution_id')
    .eq('id', approvalRequestId)
    .single();

  if (fetchError) throw new Error(`[VELTRIX] Approval request not found: ${fetchError.message}`);
  if (req.status !== 'pending') {
    throw new Error(`[VELTRIX] Only pending requests can be reviewed. Current status: ${req.status}`);
  }
  // Maker-checker: also enforced at DB level
  if (req.requested_by === reviewedBy) {
    throw new Error('[VELTRIX] Maker-checker violation: reviewer must differ from requestor.');
  }

  const { error: updateError } = await supabase
    .from('approval_requests')
    .update({
      status:      action,
      reviewed_by: reviewedBy,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', approvalRequestId);

  if (updateError) throw new Error(`[VELTRIX] Review update failed: ${updateError.message}`);

  await supabase.from('approval_actions').insert({
    approval_request_id: approvalRequestId,
    action,
    performed_by:        reviewedBy,
    note,
  });

  await writeAuditLog({
    institutionId: req.institution_id,
    eventType:     `approval.${action}`,
    entityType:    'approval_request',
    entityId:      approvalRequestId,
    actorId:       reviewedBy,
    source:        'admin',
    description:   `Approval request "${req.title}" ${action} by ${reviewedBy}`,
    afterState:    { status: action, reviewedBy },
  });
}

/**
 * List pending approval requests for an institution.
 */
export async function listPendingApprovals(institutionId) {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from('approval_requests')
    .select('*')
    .eq('institution_id', institutionId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  if (error) throw new Error(`[VELTRIX] listPendingApprovals failed: ${error.message}`);
  return data || [];
}
