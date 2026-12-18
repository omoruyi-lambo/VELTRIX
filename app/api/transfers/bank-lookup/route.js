import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { INTERNATIONAL_DESTINATIONS, validateIban, validateSwift } from '@/lib/internationalTransfers';

export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const { data: auth } = await supabase.auth.getUser(token);
    if (!auth?.user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const destination = INTERNATIONAL_DESTINATIONS[body.countryCode];
    if (!destination) return NextResponse.json({ error: 'Unsupported destination country' }, { status: 400 });

    const bic = String(body.bic || '').trim().toUpperCase().replace(/\s/g, '');
    const iban = String(body.iban || '').trim().toUpperCase().replace(/\s/g, '');
    const routingCode = String(body.routingCode || '').trim().toUpperCase();

    if (destination.iban && !validateIban(iban)) {
      return NextResponse.json({ error: 'Please enter a valid IBAN for this destination.' }, { status: 400 });
    }
    if (destination.swiftRequired && !validateSwift(bic)) {
      return NextResponse.json({ error: 'Please enter a valid 8- or 11-character SWIFT/BIC code.' }, { status: 400 });
    }

    if (process.env.BANK_IDENTIFICATION_API_URL) {
      const identifier = bic || iban;
      const providerUrl = `${process.env.BANK_IDENTIFICATION_API_URL}?identifier=${encodeURIComponent(identifier)}&country=${encodeURIComponent(body.countryCode)}`;
      const providerResponse = await fetch(providerUrl, {
        headers: process.env.BANK_IDENTIFICATION_API_KEY ? { Authorization: `Bearer ${process.env.BANK_IDENTIFICATION_API_KEY}` } : {},
        cache: 'no-store',
      }).catch(() => null);
      if (providerResponse?.ok) {
        const found = await providerResponse.json();
        if (found?.name || found?.officialName) {
          return NextResponse.json({
            status: 'identified', source: 'configured_provider',
            bank: {
              officialName: found.officialName || found.name,
              country: found.country || destination.name,
              address: found.address || null,
              swiftBic: found.swiftBic || found.bic || bic || null,
              routingInformation: found.routingInformation || routingCode || null,
              logoUrl: found.logoUrl || null,
            },
          });
        }
        return NextResponse.json({ status: 'unidentified', source: 'configured_provider', bank: null, message: 'The bank could not be identified. Please verify the banking details.' });
      }
    }

    return NextResponse.json({
      status: bic ? 'manual_review' : 'unidentified',
      source: 'format_validation',
      bank: bic ? {
        officialName: null,
        country: destination.name,
        address: null,
        swiftBic: bic,
        routingInformation: routingCode || null,
        logoUrl: null,
      } : null,
      message: bic
        ? 'The SWIFT/BIC format is valid, but no verified bank directory is configured. The institution is not automatically identified.'
        : 'The bank could not be identified. Please verify the SWIFT/BIC or routing details.',
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
