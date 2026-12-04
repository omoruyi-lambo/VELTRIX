/**
 * VELTRIX — Financial Account Management Service
 * Server-side only. Never import in client components.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference } from './idempotency';

/**
 * Create a financial account for a customer within an institution.
 * Only callable from server-side operations (ops officers, not customers).
 */
export async function createFinancialAccount({
  institutionId,
  userId,
  accountType,
  currencyCode,
  displayName,
  createdBy,
  metadata = {},
}) {
  if (!institutionId || !userId || !accountType || !currencyCode || !createdBy) {
    throw new Error('[VELTRIX] createFinancialAccount: all required fields must be provided.');
  }

  const supabase         = getSupabaseServiceClient();
  const accountReference = generateReference('ACC');

  const { data, error } = await supabase
    .from('financial_accounts')
    .insert({
      institution_id:    institutionId,
      user_id:           userId,
      account_reference: accountReference,
      account_type:      accountType,
      currency_code:     currencyCode,
      status:            'pending',
      display_name:      displayName || null,
      metadata,
    })
    .select('id, account_reference')
    .single();

  if (error) throw new Error(`[VELTRIX] Account creation failed: ${error.message}`);

  await writeAuditLog({
    institutionId,
    eventType:  'account.created',
    entityType: 'financial_account',
    entityId:   data.id,
    actorId:    createdBy,
    source:     'admin',
    description: `Financial account created: ${accountReference} (${currencyCode}) for user ${userId}`,
    afterState: { accountReference, accountType, currencyCode, status: 'pending' },
  });

  return data;
}

/**
 * Update account status (active, suspended, closed, frozen).
 * Only ops officers via server-side operations.
 */
export async function updateAccountStatus({
  accountId,
  newStatus,
  updatedBy,
  reason,
}) {
  const validStatuses = ['active','pending','suspended','closed','frozen'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`[VELTRIX] Invalid account status: ${newStatus}`);
  }

  const supabase = getSupabaseServiceClient();

  const { data: before, error: fetchError } = await supabase
    .from('financial_accounts')
    .select('status, account_reference')
    .eq('id', accountId)
    .single();

  if (fetchError) throw new Error(`[VELTRIX] Account not found: ${fetchError.message}`);

  const { error: updateError } = await supabase
    .from('financial_accounts')
    .update({ status: newStatus })
    .eq('id', accountId);

  if (updateError) throw new Error(`[VELTRIX] Status update failed: ${updateError.message}`);

  await writeAuditLog({
    eventType:   'account.status_changed',
    entityType:  'financial_account',
    entityId:    accountId,
    actorId:     updatedBy,
    source:      'admin',
    description: `Account ${before.account_reference} status changed: ${before.status} → ${newStatus}. Reason: ${reason || 'not specified'}`,
    beforeState: { status: before.status },
    afterState:  { status: newStatus },
  });
}

/**
 * Retrieve financial accounts for a customer (server-side, service-role).
 */
export async function getCustomerAccounts(userId, institutionId = null) {
  const supabase = getSupabaseServiceClient();

  let query = supabase
    .from('financial_accounts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (institutionId) query = query.eq('institution_id', institutionId);

  const { data, error } = await query;
  if (error) throw new Error(`[VELTRIX] getCustomerAccounts failed: ${error.message}`);
  return data || [];
}
