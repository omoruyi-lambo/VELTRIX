import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/transfers/fx?from=GBP&to=USD&amount=10000
 * Returns simulated FX rate and calculated amounts.
 * amount is in minor units (e.g. 10000 = £100.00).
 *
 * SIMULATION NOTICE: Rates are for demonstration only.
 * Not real market rates.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const from   = searchParams.get('from');
    const to     = searchParams.get('to');
    const amount = parseInt(searchParams.get('amount') || '0', 10);

    if (!from || !to) return NextResponse.json({ error: 'from and to required' }, { status: 400 });
    if (!Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json({ error: 'amount must be a positive integer (minor units)' }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();

    if (from === to) {
      const feeMinor        = Math.floor(amount * 0.5 / 100);
      const totalDebitMinor = amount + feeMinor;
      return NextResponse.json({
        from, to,
        rate:             1.0,
        feePercent:       0.5,
        feeMinor,
        debitMinor:       amount,
        totalDebitMinor,
        creditMinor:      amount,
        isSimulation:     true,
        notice:           'VELTRIX DEMO: Simulated rate — not a real market rate.',
      });
    }

    const { data: fxRow } = await supabase
      .from('sim_fx_rates')
      .select('rate, fee_percent')
      .eq('base_currency', from)
      .eq('quote_currency', to)
      .maybeSingle();

    const rate       = fxRow ? parseFloat(fxRow.rate)        : 1.0;
    const feePercent = fxRow ? parseFloat(fxRow.fee_percent) : 1.5;

    // Integer arithmetic only — no floating-point accumulation
    const feeMinor        = Math.floor((amount * feePercent) / 100);
    const totalDebitMinor = amount + feeMinor;
    const creditMinor     = Math.floor(amount * rate);

    return NextResponse.json({
      from, to, rate, feePercent,
      feeMinor,
      debitMinor:   amount,
      totalDebitMinor,
      creditMinor,
      isSimulation: true,
      notice:       'VELTRIX DEMO: Simulated exchange rate — not a real market rate.',
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
