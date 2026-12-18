import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { getFxHealth } from '@/lib/services/fxRates';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    return NextResponse.json(await getFxHealth());
  } catch (error) {
    console.error('[SORELO] FX health check failed:', error.message);
    return NextResponse.json({ error: 'Unable to load exchange-rate health.' }, { status: 502 });
  }
}
