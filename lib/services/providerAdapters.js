/**
 * VELTRIX — Provider Adapter Interfaces
 * Server-side only. Never import in client components.
 *
 * This file defines the interface contracts that all provider integrations
 * must implement. Each provider (banking, payment, trading, etc.) gets its
 * own concrete adapter in lib/services/providers/ once integration begins.
 *
 * Architecture:
 *   - Each adapter implements a standard interface.
 *   - The calling service (ledger, transactions, etc.) never talks to a
 *     provider directly — it always goes through the adapter.
 *   - This allows providers to be swapped without rewriting business logic.
 *   - No real API credentials or connections are established here.
 */

// ---------------------------------------------------------------------------
// BANKING PROVIDER INTERFACE
// Implement this to connect a core banking provider (e.g. ClearBank, Modulr).
// ---------------------------------------------------------------------------
export class BankingProviderAdapter {
  /**
   * @param {object} config  Non-sensitive config from provider_integrations table.
   */
  constructor(config) {
    this.config = config;
    this.name   = config.provider_name || 'unknown';
  }

  /**
   * Retrieve the verified balance for a customer account from the provider.
   * @param {string} providerAccountId  The ID assigned by the external provider.
   * @param {string} currencyCode
   * @returns {Promise<{ availableMinor: number, pendingMinor: number, bookedMinor: number, verifiedAt: string }>}
   */
  async getBalance(providerAccountId, currencyCode) {
    throw new Error(
      `[VELTRIX] BankingProviderAdapter.getBalance() not implemented for provider: ${this.name}`
    );
  }

  /**
   * Initiate an outbound payment to an external bank account.
   * @param {object} paymentDetails
   * @returns {Promise<{ providerRef: string, status: string }>}
   */
  async initiatePayment(paymentDetails) {
    throw new Error(
      `[VELTRIX] BankingProviderAdapter.initiatePayment() not implemented for provider: ${this.name}`
    );
  }

  /**
   * Verify the status of a previously initiated payment.
   * @param {string} providerRef
   * @returns {Promise<{ status: string, details: object }>}
   */
  async getPaymentStatus(providerRef) {
    throw new Error(
      `[VELTRIX] BankingProviderAdapter.getPaymentStatus() not implemented for provider: ${this.name}`
    );
  }

  /**
   * Retrieve recent transactions for an account from the provider.
   * @param {string} providerAccountId
   * @param {object} options  { from: Date, to: Date, limit: number }
   * @returns {Promise<Array>}
   */
  async getTransactions(providerAccountId, options = {}) {
    throw new Error(
      `[VELTRIX] BankingProviderAdapter.getTransactions() not implemented for provider: ${this.name}`
    );
  }

  /**
   * Health check — confirm the provider connection is active.
   * @returns {Promise<{ healthy: boolean, message: string }>}
   */
  async healthCheck() {
    return { healthy: false, message: `Provider ${this.name} is not yet integrated.` };
  }
}

// ---------------------------------------------------------------------------
// PAYMENT PROVIDER INTERFACE
// For card processing, direct debits, etc. (e.g. Stripe, GoCardless).
// ---------------------------------------------------------------------------
export class PaymentProviderAdapter {
  constructor(config) {
    this.config = config;
    this.name   = config.provider_name || 'unknown';
  }

  async createPaymentIntent(params) {
    throw new Error(`[VELTRIX] PaymentProviderAdapter.createPaymentIntent() not implemented for: ${this.name}`);
  }

  async confirmPayment(paymentIntentId) {
    throw new Error(`[VELTRIX] PaymentProviderAdapter.confirmPayment() not implemented for: ${this.name}`);
  }

  async refundPayment(paymentIntentId, amountMinor) {
    throw new Error(`[VELTRIX] PaymentProviderAdapter.refundPayment() not implemented for: ${this.name}`);
  }

  async healthCheck() {
    return { healthy: false, message: `Payment provider ${this.name} is not yet integrated.` };
  }
}

// ---------------------------------------------------------------------------
// TRADING PROVIDER INTERFACE
// For share trading (e.g. Alpaca, DriveWealth).
// ---------------------------------------------------------------------------
export class TradingProviderAdapter {
  constructor(config) {
    this.config = config;
    this.name   = config.provider_name || 'unknown';
  }

  async getMarketPrice(symbol) {
    throw new Error(`[VELTRIX] TradingProviderAdapter.getMarketPrice() not implemented for: ${this.name}`);
  }

  async placeOrder(orderParams) {
    throw new Error(`[VELTRIX] TradingProviderAdapter.placeOrder() not implemented for: ${this.name}`);
  }

  async getPortfolio(accountId) {
    throw new Error(`[VELTRIX] TradingProviderAdapter.getPortfolio() not implemented for: ${this.name}`);
  }

  async healthCheck() {
    return { healthy: false, message: `Trading provider ${this.name} is not yet integrated.` };
  }
}

// ---------------------------------------------------------------------------
// MARKET DATA PROVIDER INTERFACE
// For live prices and market data (e.g. Polygon.io, Alpha Vantage).
// ---------------------------------------------------------------------------
export class MarketDataProviderAdapter {
  constructor(config) {
    this.config = config;
    this.name   = config.provider_name || 'unknown';
  }

  async getQuote(symbol) {
    throw new Error(`[VELTRIX] MarketDataProviderAdapter.getQuote() not implemented for: ${this.name}`);
  }

  async getHistoricalPrices(symbol, from, to) {
    throw new Error(`[VELTRIX] MarketDataProviderAdapter.getHistoricalPrices() not implemented for: ${this.name}`);
  }

  async healthCheck() {
    return { healthy: false, message: `Market data provider ${this.name} is not yet integrated.` };
  }
}

// ---------------------------------------------------------------------------
// KYC PROVIDER INTERFACE
// For identity verification (e.g. Onfido, Sumsub).
// ---------------------------------------------------------------------------
export class KycProviderAdapter {
  constructor(config) {
    this.config = config;
    this.name   = config.provider_name || 'unknown';
  }

  async initiateCheck(applicantData) {
    throw new Error(`[VELTRIX] KycProviderAdapter.initiateCheck() not implemented for: ${this.name}`);
  }

  async getCheckResult(checkId) {
    throw new Error(`[VELTRIX] KycProviderAdapter.getCheckResult() not implemented for: ${this.name}`);
  }

  async healthCheck() {
    return { healthy: false, message: `KYC provider ${this.name} is not yet integrated.` };
  }
}

// ---------------------------------------------------------------------------
// PROVIDER REGISTRY
// Returns a provider adapter instance by type, using config from the DB.
// When a real provider is integrated, add its concrete adapter class here.
// ---------------------------------------------------------------------------
export function getProviderAdapter(providerType, config) {
  switch (providerType) {
    case 'banking':     return new BankingProviderAdapter(config);
    case 'payment':     return new PaymentProviderAdapter(config);
    case 'trading':     return new TradingProviderAdapter(config);
    case 'market_data': return new MarketDataProviderAdapter(config);
    case 'kyc':         return new KycProviderAdapter(config);
    default:
      throw new Error(`[VELTRIX] Unknown provider type: ${providerType}`);
  }
}
