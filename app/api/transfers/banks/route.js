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
  const search = (searchParams.get('search') || '').trim().slice(0, 100);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 50)));
  try {
    const result = await listBanks(country, { search, limit });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[SORELO] Bank directory route failed:', error.message);
    return NextResponse.json({ banks: [], available: false, error: 'Unable to retrieve banks right now.' }, { status: 502 });
  }
}
