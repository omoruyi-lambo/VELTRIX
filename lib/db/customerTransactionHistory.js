/**
 * SORELO — Customer Transaction History Visibility
 * Server-side only. Never import in client components.
 *
 * Hiding a customer's history only records per-customer visibility flags.
 * Financial records (transfers, adjustments, ledger entries, receipts,
 * notifications, audit logs) and balances are never deleted or changed.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

function isMissingVisibilityTable(error) {
  const message = String(error?.message || '');
  return error?.code === '42P01' || /customer_history_hidden_records/i.test(message) && /does not exist|schema cache/i.test(message);
}

/**
 * Return the record IDs hidden from one customer's history.
 * If the visibility migration has not been applied yet, history behaves as
 * before (no hidden records) instead of failing for customers.
 */
export async function getHiddenHistoryIds(supabase, userId) {
  const { data, error } = await supabase
    .from('customer_history_hidden_records')
    .select('record_type, record_id')
    .eq('customer_user_id', userId);

  if (error) {
    if (isMissingVisibilityTable(error)) {
      console.warn('[SORELO] Transaction history visibility table is not available. No history is hidden.');
      return { transferIds: [], adjustmentIds: [], available: false };
    }
    throw new Error(`Unable to load hidden transaction history records: ${error.message}`);
  }

  const transferIds = [];
  const adjustmentIds = [];
  for (const row of data || []) {
    if (row.record_type === 'transfer') transferIds.push(row.record_id);
    if (row.record_type === 'adjustment') adjustmentIds.push(row.record_id);
  }
  return { transferIds, adjustmentIds, available: true };
}

/**
 * Clear (hide) the visible transaction history for one customer.
 * Calls the SECURITY DEFINER PostgreSQL function after the API route has
 * verified the administrator. Returns the database summary.
 */
export async function clearCustomerTransactionHistory({ actorId, customerId, reason = null }) {
  if (!actorId || !customerId) {
    throw new Error('Administrator and customer identifiers are required.');
  }

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase.rpc('clear_customer_transaction_history', {
    p_actor_id: actorId,
    p_actor_authorized: true,
    p_customer_id: customerId,
    p_reason: reason,
  });

  if (error) {
    if (isMissingVisibilityTable(error) || /clear_customer_transaction_history/i.test(error.message) && /does not exist|schema cache/i.test(error.message)) {
      throw new Error('Transaction history management is not available. Apply supabase/transaction-history-management-migration.sql in Supabase, then try again.');
    }
    throw new Error(error.message);
  }

  return data;
}
