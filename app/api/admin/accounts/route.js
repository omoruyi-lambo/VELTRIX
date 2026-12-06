import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { generateAndAssignAccountNumber } from '@/lib/db/accountNumbers';
import { createFinancialAccount, updateAccountStatus } from '@/lib/db/accounts';
import { writeAuditLog } from '@/lib/db/auditLog';

/**
 * Verify the requesting user is an admin/ops member of the institution.
 * Support agents do NOT have access to this route.
 */
async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;

  const { data: member } = await supabase
    .from('institution_members')
    .select('role, institution_id, status')
    .eq('user_id', user.id)
    .in('role', ['admin', 'operations', 'compliance'])
    .eq('status', 'active')
    .maybeSingle();

  if (!member) return null;
  return { user, member };
}

/**
 * GET /api/admin/accounts?userId=xxx&institutionId=xxx
 * List financial accounts for a customer (admin view).
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const token      = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth       = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const userId        = searchParams.get('userId');
    const institutionId = searchParams.get('institutionId');

    let query = supabase
      .from('financial_accounts')
      .select(`*, account_limits(*), balance_snapshots(available_minor, pending_minor, booked_minor, snapshot_at, source)`)
      .order('created_at', { ascending: false });

    if (userId)        query = query.eq('user_id', userId);
    if (institutionId) query = query.eq('institution_id', institutionId);

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ accounts: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/accounts
 * Create a financial account for a customer and assign an account number.
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { userId, institutionId, accountType, currencyCode, displayName, accountHolder } = body;

    if (!userId || !institutionId || !accountType || !currencyCode) {
      return NextResponse.json({ error: 'userId, institutionId, accountType, currencyCode required' }, { status: 400 });
    }

    // Create the account record
    const account = await createFinancialAccount({
      institutionId,
      userId,
      accountType,
      currencyCode,
      displayName,
      createdBy: auth.user.id,
    });

    // Generate and assign the account number
    const { accountNumber } = await generateAndAssignAccountNumber({
      accountId:      account.id,
      institutionId,
      currencyCode,
      accountHolder:  accountHolder || null,
      generatedBy:    auth.user.id,
    });

    return NextResponse.json({ account: { ...account, account_number: accountNumber } }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
