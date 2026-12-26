import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { validateIbanDetailed } from '@/lib/iban';
import {
  findDirectoryBeneficiaryByIban,
  isUsableBeneficiary,
  toPublicBeneficiary,
} from '@/lib/beneficiaries';

/**
 * GET /api/transfers/beneficiary-lookup?iban=BE75905582654351
 *
 * Authenticated customer lookup against the admin-managed beneficiary
 * directory. Only active, verified records are returned. Unknown, inactive
 * and awaiting-verification records never return beneficiary details.
 * No IBAN values are written to logs.
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: auth, error: authError } = await supabase.auth.getUser(token);
    if (authError || !auth?.user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const rawIban = searchParams.get('iban') || '';
    const check = validateIbanDetailed(rawIban);
    if (!check.valid) {
      return NextResponse.json({ status: 'invalid', error: check.error }, { status: 400 });
    }

    let row;
    try {
      row = await findDirectoryBeneficiaryByIban(supabase, check.normalized);
    } catch (lookupError) {
      console.error('[SORELO] Beneficiary lookup failed:', lookupError.message);
      return NextResponse.json(
        { status: 'error', error: 'Beneficiary lookup is unavailable right now. Please try again later.' },
        { status: 503 },
      );
    }

    if (!row) {
      return NextResponse.json(
        { status: 'not_found', error: 'Beneficiary not found. Check the IBAN or enter the beneficiary details manually.' },
        { status: 404 },
      );
    }

    if (!isUsableBeneficiary(row)) {
      return NextResponse.json(
        { status: 'unavailable', error: 'This beneficiary is not available for transfers.' },
        { status: 403 },
      );
    }

    return NextResponse.json({ status: 'found', beneficiary: toPublicBeneficiary(row) });
  } catch (err) {
    console.error('[SORELO] Beneficiary lookup error:', err.message);
    return NextResponse.json({ error: 'Beneficiary lookup failed. Please try again.' }, { status: 500 });
  }
}
