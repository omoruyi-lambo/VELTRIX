/**
 * VELTRIX — Idempotency Key Service
 * Prevents duplicate financial operations from being processed twice.
 * Server-side only.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { randomUUID } from 'crypto';

/**
 * Generates a new idempotency key.
 * Callers should store and reuse this key for retries of the same operation.
 */
export function generateIdempotencyKey(prefix = 'VLX') {
  const ts = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  return `${prefix}-${ts}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * Checks whether an idempotency key has already been processed.
 * Returns the existing transaction record if it has, or null if it is new.
 *
 * @param {string} idempotencyKey
 * @returns {object|null} existing transaction_references row or null
 */
export async function checkIdempotency(idempotencyKey) {
  if (!idempotencyKey) {
    throw new Error('[VELTRIX] idempotencyKey is required.');
  }

  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('transaction_references')
    .select('*')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (error) {
    throw new Error(`Idempotency check failed: ${error.message}`);
  }

  return data; // null means key is new and safe to process
}

/**
 * Generates a sequential-style human reference for display.
 * e.g. TXN-20260101-A1B2C3
 */
export function generateReference(prefix = 'TXN') {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = randomUUID().slice(0, 6).toUpperCase();
  return `${prefix}-${date}-${suffix}`;
}
