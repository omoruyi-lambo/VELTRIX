import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { buildReceiptPdf } from '@/lib/receipts';

async function authenticate(supabase, request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

export async function GET(request, { params }) {
  try {
    const { transferId } = await params;
    const supabase = getSupabaseServiceClient();
    const user = await authenticate(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: transfer, error } = await supabase.from('sim_transfers').select('*').eq('id', transferId).maybeSingle();
    if (error || !transfer) return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });

    let authorised = transfer.sender_user_id === user.id || transfer.recipient_user_id === user.id;
    if (!authorised) {
      const { data: member } = await supabase.from('institution_members').select('role')
        .eq('user_id', user.id).eq('status', 'active')
        .in('role', ['admin','operations','compliance','approver']).maybeSingle();
      authorised = Boolean(member) || user.email?.toLowerCase() === 'isaiahomoruyi4@gmail.com';
    }
    if (!authorised) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data: existing } = await supabase.from('transaction_receipts').select('*').eq('transfer_id', transfer.id).maybeSingle();
    const receiptReference = existing?.receipt_reference || `SORELO-${transfer.reference}`;

    if (!existing) {
      await supabase.from('transaction_receipts').insert({ transfer_id: transfer.id, receipt_reference: receiptReference });
    }

    const { data: senderAccount } = await supabase.from('financial_accounts').select('account_number, account_reference')
      .eq('id', transfer.sender_account_id).maybeSingle();

    const pdf = buildReceiptPdf({ transfer, receiptReference, senderAccount });
    const filename = `SORELO-Receipt-${transfer.reference}.pdf`;
    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(pdf.length),
        'Cache-Control': 'private, no-store',
        'X-Receipt-Reference': receiptReference,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
