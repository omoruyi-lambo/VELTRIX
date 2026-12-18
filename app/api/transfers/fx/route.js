import { NextResponse } from 'next/server';
import { isSupportedCurrency } from '@/lib/currencies';
import { getConfiguredFxRate } from '@/lib/services/fxRates';
import { calculateTransferAmounts } from '@/lib/db/simTransfers';

/**
 * GET /api/transfers/fx?from=GBP&to=USD&amount=10000
 * Returns a configured FX rate and calculated amounts.
 * amount is in minor units (e.g. 10000 = £100.00).
 *
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const from   = searchParams.get('from');
    const to     = searchParams.get('to');
    const amount = parseInt(searchParams.get('amount') || '0', 10);

    if (!from || !to) return NextResponse.json({ error: 'from and to required' }, { status: 400 });
    if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 });
    if (!Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json({ error: 'amount must be a positive integer (minor units)' }, { status: 400 });
    }

    const quote = await getConfiguredFxRate(from, to);
    if (from === to) {
      const feeMinor        = Math.floor(amount * quote.feePercent / 100);
      const totalDebitMinor = amount + feeMinor;
      return NextResponse.json({
        from, to,
        rate:             quote.rate,
        feePercent:       quote.feePercent,
        feeMinor,
        debitMinor:       amount,
        totalDebitMinor,
        creditMinor:      amount,
        provider:         quote.provider,
        publicationDate:  quote.publicationDate,
        publishedAt:      quote.publishedAt,
        retrievedAt:      quote.retrievedAt,
        rateStatus:       quote.status,
        referenceRate:    false,
        notice:            'Rate locked when you confirm this transfer.',
      });
    }

    const rate       = quote.rate;
    const feePercent = quote.feePercent;

    // Integer arithmetic only — no floating-point accumulation
    const { feeMinor, totalDebitMinor, creditAmountMinor: creditMinor } = calculateTransferAmounts(amount, from, to, rate, feePercent);

    return NextResponse.json({
      from, to, rate, feePercent,
      feeMinor,
      debitMinor:   amount,
      totalDebitMinor,
      creditMinor,
      provider:      quote.provider,
      publicationDate: quote.publicationDate,
      publishedAt:   quote.publishedAt,
      retrievedAt:   quote.retrievedAt,
      rateStatus:    quote.status,
      referenceRate: true,
      notice:        'Rate locked when you confirm this transfer.',
    });
  } catch (err) {
    const status = err.code === 'FX_UNSUPPORTED' ? 400 : err.code === 'FX_STALE' ? 503 : 502;
    return NextResponse.json({ error: err.message }, { status });
  }
}
