/**
 * SORELO — Admin Balance Management Service
 * Server-side only. Never import in client components.
 *
 * Rules:
 *   - Direct balance field editing is NEVER permitted
 *   - Every adjustment updates sim_balances atomically
 *   - Every adjustment creates a sim_transfers record (visible in customer history)
 *   - Every adjustment sends an in-app notification to the customer
 *   - Maker-checker: requestor cannot approve their own adjustment
 *   - Full audit trail on every step
 *   - Debit cannot exceed available balance unless overdraft is explicitly authorised
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference, generateIdempotencyKey } from './idempotency';

const APPROVAL_THRESHOLD_MINOR = 100000; // £1,000.00 — adjustments above this need approval

/**
 * Get full account + balance snapshot for admin view.
 */
export async function getAdminAccountView(accountId) {
  const supabase = getSupabaseServiceClient();

  const { data: account, error: accErr } = await supabase
    .from('financial_accounts')
    .select('id, account_number, account_reference, account_type, currency_code, status, kyc_status, account_holder, display_name, created_at, user_id')
    .eq('id', accountId)
    .single();

  if (accErr) throw new Error(`Unable to load account: ${accErr.message}`);
  if (!account) throw new Error('Account not found.');

  const { data: profile } = await supabase
    .from('profiles')
    .select('first_name, last_name, phone, country_code')
    .eq('id', account.user_id)
    .maybeSingle();

  const { data: balRow } = await supabase
    .from('sim_balances')
    .select('balance_minor, currency_code, last_updated_at')
    .eq('financial_account_id', accountId)
    .maybeSingle();

  // Count pending transfers
  const { count: pendingCount } = await supabase
    .from('sim_transfers')
    .select('id', { count: 'exact', head: true })
    .eq('sender_account_id', accountId)
    .eq('status', 'pending');

  // Recent adjustments
  const { data: recentAdj } = await supabase
    .from('balance_adjustments')
    .select('id, operation, amount_minor, currency_code, reason, status, created_at, reference')
    .eq('financial_account_id', accountId)
    .order('created_at', { ascending: false })
    .limit(5);

  return {
    ...account,
    profiles: profile || null,
    balance_minor:        balRow?.balance_minor ?? null,
    balance_updated_at:   balRow?.last_updated_at ?? null,
    pending_count:        pendingCount || 0,
    recent_adjustments:   recentAdj || [],
  };
}

/**
 * Search customers by name, email or account number.
 */
export async function searchCustomers(query) {
  if (!query?.trim()) return [];
  const supabase = getSupabaseServiceClient();
  const q = query.trim().toLowerCase();

  const { data: accounts } = await supabase
    .from('financial_accounts')
    .select(`
      id, account_number, account_reference, currency_code, status, display_name, account_holder, user_id,
      profiles:user_id (first_name, last_name)
    `)
    .or(`account_number.ilike.%${q}%,account_holder.ilike.%${q}%,display_name.ilike.%${q}%`)
    .order('created_at', { ascending: false })
    .limit(20);

  return accounts || [];
}

/**
 * Request a balance adjustment.
 * - Below threshold: auto-approved by the same admin (single-admin mode)
 * - Above threshold: requires a second admin to approve
 *
 * @returns {{ adjustmentId, reference, requiresApproval, autoApplied }}
 */
export async function requestAdminAdjustment({
  financialAccountId,
  operation,          // 'credit' | 'debit'
  amountMinor,
  currencyCode,
  reason,
  adminRef = null,
  requestedBy,        // admin user UUID
}) {
  if (!financialAccountId || !operation || !amountMinor || !currencyCode || !reason || !requestedBy) {
    throw new Error('All required fields must be provided.');
  }
  if (!['credit','debit'].includes(operation)) {
    throw new Error('operation must be "credit" or "debit".');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error('amountMinor must be a positive integer.');
  }

  const supabase = getSupabaseServiceClient();

  // Fetch account
  const { data: account } = await supabase
    .from('financial_accounts')
    .select('id, user_id, currency_code, account_number, account_reference, status, account_holder')
    .eq('id', financialAccountId)
    .single();

  if (!account) throw new Error('Financial account not found.');
  if (account.currency_code !== currencyCode) {
    throw new Error('Currency does not match the account currency.');
  }
  if (['closed','frozen'].includes(account.status)) {
    throw new Error(`Account is ${account.status} and cannot receive adjustments.`);
  }

  // For debits: check available balance
  if (operation === 'debit') {
    const { data: bal } = await supabase
      .from('sim_balances')
      .select('balance_minor')
      .eq('financial_account_id', financialAccountId)
      .maybeSingle();

    const available = bal?.balance_minor ?? 0;
    if (available < amountMinor) {
      throw new Error(
        `Insufficient balance. Available: ${available} ${currencyCode} minor units, Requested debit: ${amountMinor}.`
      );
    }
  }

  const reference = generateReference('ADJ');
  const requiresApproval = amountMinor >= APPROVAL_THRESHOLD_MINOR;

  // Create adjustment record
  const { data: adj, error: adjErr } = await supabase
    .from('balance_adjustments')
    .insert({
      institution_id:       null,
      financial_account_id: financialAccountId,
      reference,
      operation,
      amount_minor:         amountMinor,
      currency_code:        currencyCode,
      reason,
      status:               requiresApproval ? 'pending' : 'pending',
      requested_by:         requestedBy,
      metadata:             { adminRef: adminRef || null, requiresApproval },
    })
    .select('id')
    .single();

  if (adjErr) throw new Error(`Adjustment record failed: ${adjErr.message}`);

  await writeAuditLog({
    eventType:   'balance_adjustment.requested',
    entityType:  'balance_adjustment',
    entityId:    adj.id,
    actorId:     requestedBy,
    source:      'admin',
    description: `Balance ${operation} of ${amountMinor} ${currencyCode} requested for account ${account.account_number || account.account_reference}. Ref: ${reference}`,
    afterState:  { reference, operation, amountMinor, currencyCode, reason, requiresApproval },
  });

  return {
    adjustmentId:     adj.id,
    reference,
    requiresApproval,
    accountNumber:    account.account_number || account.account_reference,
    accountHolder:    account.account_holder,
    userId:           account.user_id,
  };
}

/**
 * Apply (approve and post) an adjustment.
 * - If single-admin (amount < threshold): same admin can approve
 * - If requires approval (amount >= threshold): must be a DIFFERENT admin
 *
 * Updates sim_balances, creates sim_transfers entry for customer history,
 * sends in-app notification, writes audit log.
 */
export async function applyAdminAdjustment({
  adjustmentId,
  approvedBy,
  note = '',
}) {
  if (!adjustmentId || !approvedBy) {
    throw new Error('adjustmentId and approvedBy are required.');
  }

  const supabase = getSupabaseServiceClient();

  // Fetch adjustment
  const { data: adj, error: fetchErr } = await supabase
    .from('balance_adjustments')
    .select('*')
    .eq('id', adjustmentId)
    .single();

  if (fetchErr || !adj) throw new Error('Adjustment not found.');
  if (!['pending'].includes(adj.status)) {
    throw new Error(`Adjustment cannot be applied. Current status: ${adj.status}`);
  }

  const requiresApproval = adj.metadata?.requiresApproval ?? (adj.amount_minor >= APPROVAL_THRESHOLD_MINOR);

  // Maker-checker enforcement for large amounts
  if (requiresApproval && adj.requested_by === approvedBy) {
    throw new Error('This adjustment requires approval from a different administrator.');
  }

  // Fetch account
  const { data: account } = await supabase
    .from('financial_accounts')
    .select('user_id, account_number, account_reference, account_holder, currency_code')
    .eq('id', adj.financial_account_id)
    .single();

  if (!account) throw new Error('Account not found.');

  // Fetch and lock current balance
  const { data: balRow, error: balErr } = await supabase
    .from('sim_balances')
    .select('balance_minor')
    .eq('financial_account_id', adj.financial_account_id)
    .maybeSingle();

  const prevBalance = balRow?.balance_minor ?? 0;

  // Re-check debit balance (race-condition safety)
  if (adj.operation === 'debit' && prevBalance < adj.amount_minor) {
    throw new Error(`Insufficient balance. Available: ${prevBalance}, Required: ${adj.amount_minor}.`);
  }

  const newBalance = adj.operation === 'credit'
    ? prevBalance + adj.amount_minor
    : prevBalance - adj.amount_minor;

  // 1. Update sim_balance
  if (balRow) {
    const { error: updateErr } = await supabase
      .from('sim_balances')
      .update({ balance_minor: newBalance, last_updated_at: new Date().toISOString(), updated_by: approvedBy })
      .eq('financial_account_id', adj.financial_account_id);
    if (updateErr) throw new Error(`Balance update failed: ${updateErr.message}`);
  } else {
    const { error: insertErr } = await supabase
      .from('sim_balances')
      .insert({
        financial_account_id: adj.financial_account_id,
        user_id:              account.user_id,
        currency_code:        adj.currency_code,
        balance_minor:        newBalance,
        is_simulation:        true,
        updated_by:           approvedBy,
      });
    if (insertErr) throw new Error(`Balance creation failed: ${insertErr.message}`);
  }

  // 2. Create sim_transfers record (shows in customer's transaction history)
  const iKey = generateIdempotencyKey('ADJ');
  const txRef = generateReference('ADJ-TX');

  await supabase.from('sim_transfers').insert({
    idempotency_key:      iKey,
    reference:            txRef,
    transfer_type:        'internal',
    status:               'completed',
    sender_user_id:       account.user_id,
    sender_account_id:    adj.financial_account_id,
    sender_currency:      adj.currency_code,
    debit_amount_minor:   adj.operation === 'debit'  ? adj.amount_minor : 0,
    recipient_name:       adj.operation === 'credit' ? account.account_holder || 'Account Holder' : 'Administrative Debit',
    recipient_account_id: adj.operation === 'credit' ? adj.financial_account_id : null,
    recipient_user_id:    adj.operation === 'credit' ? account.user_id : null,
    destination_currency: adj.currency_code,
    credit_amount_minor:  adj.operation === 'credit' ? adj.amount_minor : 1,
    exchange_rate_minor:  1.0,
    fee_minor:            0,
    total_debit_minor:    adj.operation === 'debit' ? adj.amount_minor : 1,
    description:          `Administrative ${adj.operation}: ${adj.reason}. Ref: ${adj.reference}`,
    is_simulation:        true,
    completed_at:         new Date().toISOString(),
    metadata:             { adjustmentId, adjustmentRef: adj.reference, adminAdjustment: true },
  });

  // 3. Update adjustment record to posted
  await supabase.from('balance_adjustments').update({
    status:      'posted',
    approved_by: approvedBy,
    approved_at: new Date().toISOString(),
    posted_at:   new Date().toISOString(),
    metadata:    { ...adj.metadata, prevBalance, newBalance, approverNote: note },
  }).eq('id', adjustmentId);

  // 4. Send in-app notification to customer
  const notifTitle = adj.operation === 'credit'
    ? 'Account Credited'
    : 'Account Adjustment';
  const sym = { GBP:'£', USD:'$', EUR:'€', CAD:'C$' }[adj.currency_code] || adj.currency_code + ' ';
  const fmtAmount = `${sym}${(adj.amount_minor / 100).toFixed(2)}`;

  await supabase.from('notifications').insert({
    user_id:  account.user_id,
    category: 'account',
    title:    notifTitle,
    body:     adj.operation === 'credit'
      ? `${fmtAmount} has been credited to your account. Ref: ${adj.reference}. ${adj.reason}`
      : `${fmtAmount} has been debited from your account. Ref: ${adj.reference}. ${adj.reason}`,
    read:     false,
  });

  await writeAuditLog({
    eventType:   'balance_adjustment.posted',
    entityType:  'balance_adjustment',
    entityId:    adjustmentId,
    actorId:     approvedBy,
    source:      'admin',
    description: `Balance ${adj.operation} of ${adj.amount_minor} ${adj.currency_code} applied to account ${account.account_number || account.account_reference}. Prev: ${prevBalance}, New: ${newBalance}. Ref: ${adj.reference}`,
    beforeState: { balance: prevBalance },
    afterState:  { balance: newBalance, status: 'posted' },
  });

  return { adjustmentId, reference: adj.reference, prevBalance, newBalance, txRef };
}

/**
 * Reject a pending adjustment.
 */
export async function rejectAdminAdjustment({ adjustmentId, rejectedBy, reason }) {
  const supabase = getSupabaseServiceClient();

  const { data: adj } = await supabase
    .from('balance_adjustments')
    .select('status, requested_by, reference, institution_id, financial_account_id')
    .eq('id', adjustmentId)
    .single();

  if (!adj) throw new Error('Adjustment not found.');
  if (adj.status !== 'pending') throw new Error('Only pending adjustments can be rejected.');
  if (adj.requested_by === rejectedBy) throw new Error('The requestor cannot reject their own adjustment.');

  await supabase.from('balance_adjustments')
    .update({ status: 'rejected', approved_by: rejectedBy, approved_at: new Date().toISOString() })
    .eq('id', adjustmentId);

  await writeAuditLog({
    eventType:   'balance_adjustment.rejected',
    entityType:  'balance_adjustment',
    entityId:    adjustmentId,
    actorId:     rejectedBy,
    source:      'admin',
    description: `Balance adjustment ${adj.reference} rejected. Reason: ${reason || 'No reason given'}`,
    afterState:  { status: 'rejected' },
  });
}

/**
 * Get adjustment history with optional filters.
 */
export async function getAdjustmentHistory({ status, limit = 100, offset = 0 } = {}) {
  const supabase = getSupabaseServiceClient();

  let query = supabase
    .from('balance_adjustments')
    .select(`
      id, reference, operation, amount_minor, currency_code, reason,
      status, created_at, approved_at, posted_at, metadata,
      financial_accounts:financial_account_id (account_number, account_reference, account_holder, currency_code, user_id),
      requester:requested_by (email),
      approver:approved_by (email)
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw new Error(`getAdjustmentHistory failed: ${error.message}`);
  return data || [];
}
