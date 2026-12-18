import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { listBanks } from '@/lib/services/bankDirectory';

async function getUser(supabase, request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data: { user }, error } = await supabase.auth.getUser(token);
  return error ? null : user;
}

export async function GET(request) {
  const supabase = getSupabaseServiceClient();
  const user = await getUser(supabase, request);
  if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const country = searchParams.get('countryCode') || '';
  const search = (searchParams.get('search') || '').trim().toLowerCase().slice(0, 100);
  try {
    const result = await listBanks(country);
    const banks = search ? result.banks.filter(bank => [bank.name, bank.bankCode, bank.swiftBic].some(value => value?.toLowerCase().includes(search))) : result.banks;
    return NextResponse.json({ ...result, banks });
  } catch (error) {
    console.error('[SORELO] Bank directory route failed:', error.message);
    return NextResponse.json({ banks: [], available: false, error: 'Unable to retrieve banks right now.' }, { status: 502 });
  }
}
