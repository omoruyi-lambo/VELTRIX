/**
 * VELTRIX — Balance Service
 * Server-side only. Never import in client components.
 *
 * Balance architecture:
 *   1. The authoritative balance is ALWAYS the banking provider's balance.
 *   2. When no authorised provider is connected, we display a clear
 *      "integration pending" state — never fabricated figures.
 *   3. Internal ledger balances are only used when VELTRIX is explicitly
 *      authorised to maintain the financial ledger for that account.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

export const BALANCE_SOURCES = {
  PROVIDER:    'provider',    // Verified from authorised banking provider
  LEDGER:      'ledger',      // Calculated from internal ledger (only when authorised)
  UNAVAILABLE: 'unavailable', // No authorised source connected
};

/**
 * Get the most recent verified balance for a financial account.
 * Returns null with source='unavailable' if no provider is connected.
 *
 * @param {string} financialAccountId
 * @returns {{
 *   availableMinor:    number|null,
 *   pendingMinor:      number|null,
 *   bookedMinor:       number|null,
 *   currencyCode:      string|null,
 *   source:            string,
 *   providerVerifiedAt: string|null,
 *   snapshotAt:        string|null,
 *   message:           string,
 * }}
 */
export async function getAccountBalance(financialAccountId) {
  if (!financialAccountId) {
    throw new Error('[VELTRIX] financialAccountId is required.');
  }

  const supabase = getSupabaseServiceClient();

  // Check for a recent balance snapshot from the provider
  const { data: snapshot, error } = await supabase
    .from('balance_snapshots')
    .select('*')
    .eq('financial_account_id', financialAccountId)
    .order('snapshot_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('[VELTRIX] Balance snapshot query failed:', error.message);
  }

  if (snapshot && snapshot.source === BALANCE_SOURCES.PROVIDER) {
    return {
      availableMinor:     snapshot.available_minor,
      pendingMinor:       snapshot.pending_minor,
      bookedMinor:        snapshot.booked_minor,
      currencyCode:       snapshot.currency_code,
      source:             BALANCE_SOURCES.PROVIDER,
      providerVerifiedAt: snapshot.provider_verified_at,
      snapshotAt:         snapshot.snapshot_at,
      message:            'Balance sourced from authorised banking provider.',
    };
  }

  // No provider snapshot available
  return {
    availableMinor:     null,
    pendingMinor:       null,
    bookedMinor:        null,
    currencyCode:       null,
    source:             BALANCE_SOURCES.UNAVAILABLE,
    providerVerifiedAt: null,
    snapshotAt:         null,
    message:
      'Balance information is not yet available. ' +
      'Your account balance will appear here once your VELTRIX account ' +
      'has been fully connected to our authorised banking provider.',
  };
}

/**
 * Store a balance snapshot received from an authorised provider.
 * Only called by server-side provider webhook handlers.
 */
export async function recordProviderBalanceSnapshot({
  financialAccountId,
  currencyCode,
  availableMinor,
  pendingMinor,
  bookedMinor,
  providerVerifiedAt,
}) {
  const supabase = getSupabaseServiceClient();

  const { error } = await supabase
    .from('balance_snapshots')
    .insert({
      financial_account_id: financialAccountId,
      currency_code:        currencyCode,
      available_minor:      availableMinor,
      pending_minor:        pendingMinor,
      booked_minor:         bookedMinor,
      source:               BALANCE_SOURCES.PROVIDER,
      provider_verified_at: providerVerifiedAt,
    });

  if (error) {
    throw new Error(`[VELTRIX] recordProviderBalanceSnapshot failed: ${error.message}`);
  }
}

/**
 * Format a minor-unit amount to a display string.
 * e.g. formatMinorAmount(10050, 'GBP') → '100.50'
 */
export function formatMinorAmount(amountMinor, currencyCode) {
  const decimalPlaces = { GBP: 2, USD: 2, EUR: 2, CAD: 2, CHF: 2, NGN: 2, AUD: 2, SGD: 2, JPY: 0 };
  const places = decimalPlaces[currencyCode] ?? 2;
  const divisor = Math.pow(10, places);
  return (amountMinor / divisor).toFixed(places);
}
