import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { reverseSimTransfer } from '@/lib/db/simTransfers';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

async function verifyAdmin(supabase, token) {
  const ownerRequest = new Request('http://sorelo.local', { headers: { Authorization: `Bearer ${token}` } });
  const auth = await verifySoreloAdmin(ownerRequest);
  if (!auth || auth.role === 'agent') return null;
  return { user: auth.user, member: auth };
}

/**
 * POST /api/admin/transfers/reverse
 * Reverse a completed simulated transfer.
 * Requires admin/operations role.
 * Creates a balanced reversal entry and credits sender back.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const token      = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth       = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { transferId, reason } = body;

    if (!transferId) return NextResponse.json({ error: 'transferId required' }, { status: 400 });
    if (!reason?.trim()) return NextResponse.json({ error: 'reason required for reversal' }, { status: 400 });

    const result = await reverseSimTransfer({
      transferId,
      reversedBy: auth.user.id,
      reason:     reason.trim(),
    });

    return NextResponse.json({ ...result, isSimulation: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
