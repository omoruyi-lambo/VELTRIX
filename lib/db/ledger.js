/**
 * VELTRIX — Double-Entry Ledger Service
 * Server-side only. Never import in client components.
 *
 * Rules enforced here:
 *   1. Every journal must balance: SUM(debits) = SUM(credits) per currency.
 *   2. All postings for a journal are written atomically.
 *   3. Posted journals are immutable (also enforced at DB trigger level).
 *   4. Corrections use controlled reversal entries — never silent edits.
 *   5. Currency mixing within a single journal entry is prohibited.
 *   6. Amounts are always BIGINT minor units (pence, cents, kobo).
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';
import { generateReference } from './idempotency';

/**
 * Post a balanced double-entry journal.
 *
 * @param {object} params
 * @param {string}   params.institutionId
 * @param {string}   params.description
 * @param {string}   params.currencyCode       ISO 4217 e.g. 'GBP'
 * @param {string}   params.entryType          'standard'|'reversal'|'correction'|'system'
 * @param {string}   [params.reversalOf]       UUID of the journal being reversed
 * @param {string}   [params.valueDate]        YYYY-MM-DD, defaults to today
 * @param {string}   params.createdBy          User UUID initiating the posting
 * @param {object}   [params.metadata]
 * @param {Array<{
 *   ledgerAccountId: string,
 *   financialAccountId?: string,
 *   side: 'debit'|'credit',
 *   amountMinor: number,
 *   currencyCode: string,
 *   description?: string
 * }>} params.postings
 *
 * @returns {{ journalEntryId: string, reference: string }}
 */
export async function postJournalEntry({
  institutionId,
  description,
  currencyCode,
  entryType = 'standard',
  reversalOf = null,
  valueDate = null,
  createdBy,
  metadata = {},
  postings,
}) {
  // ── Validate inputs ───────────────────────────────────────────────────────
  if (!institutionId) throw new Error('[VELTRIX] institutionId is required.');
  if (!description)   throw new Error('[VELTRIX] description is required.');
  if (!currencyCode)  throw new Error('[VELTRIX] currencyCode is required.');
  if (!createdBy)     throw new Error('[VELTRIX] createdBy (user UUID) is required.');
  if (!Array.isArray(postings) || postings.length < 2) {
    throw new Error('[VELTRIX] A journal entry requires at least two postings.');
  }

  // ── Currency consistency check ────────────────────────────────────────────
  const currencyMismatch = postings.some(p => p.currencyCode !== currencyCode);
  if (currencyMismatch) {
    throw new Error(
      '[VELTRIX] All postings must use the same currency as the journal entry. ' +
      'Multi-currency journals require separate entries per currency.'
    );
  }

  // ── Double-entry balance check ────────────────────────────────────────────
  let totalDebits  = BigInt(0);
  let totalCredits = BigInt(0);

  for (const p of postings) {
    if (!p.ledgerAccountId) throw new Error('[VELTRIX] Each posting requires ledgerAccountId.');
    if (!p.side || !['debit','credit'].includes(p.side)) {
      throw new Error('[VELTRIX] Each posting side must be "debit" or "credit".');
    }
    if (!Number.isInteger(p.amountMinor) || p.amountMinor <= 0) {
      throw new Error('[VELTRIX] amountMinor must be a positive integer (minor currency units).');
    }
    if (p.side === 'debit')  totalDebits  += BigInt(p.amountMinor);
    if (p.side === 'credit') totalCredits += BigInt(p.amountMinor);
  }

  if (totalDebits !== totalCredits) {
    throw new Error(
      `[VELTRIX] Journal does not balance. ` +
      `Debits: ${totalDebits}, Credits: ${totalCredits}.`
    );
  }

  const supabase   = getSupabaseServiceClient();
  const reference  = generateReference('JNL');
  const now        = new Date();
  const vDate      = valueDate || now.toISOString().slice(0, 10);

  // ── Insert journal entry header ───────────────────────────────────────────
  const { data: entry, error: entryError } = await supabase
    .from('journal_entries')
    .insert({
      institution_id: institutionId,
      reference,
      description,
      currency_code:  currencyCode,
      status:         'draft',
      entry_type:     entryType,
      reversal_of:    reversalOf,
      value_date:     vDate,
      created_by:     createdBy,
      metadata,
    })
    .select('id')
    .single();

  if (entryError) {
    throw new Error(`[VELTRIX] Failed to create journal entry: ${entryError.message}`);
  }

  const journalEntryId = entry.id;

  // ── Insert postings ───────────────────────────────────────────────────────
  const postingRows = postings.map(p => ({
    journal_entry_id:     journalEntryId,
    ledger_account_id:    p.ledgerAccountId,
    financial_account_id: p.financialAccountId || null,
    entry_side:           p.side,
    amount_minor:         p.amountMinor,
    currency_code:        p.currencyCode,
    description:          p.description || null,
  }));

  const { error: postingsError } = await supabase
    .from('journal_postings')
    .insert(postingRows);

  if (postingsError) {
    // Roll back — void the draft journal so it cannot be accidentally posted
    await supabase
      .from('journal_entries')
      .update({ status: 'void' })
      .eq('id', journalEntryId);

    throw new Error(`[VELTRIX] Failed to insert postings (journal voided): ${postingsError.message}`);
  }

  // ── Mark journal as posted ────────────────────────────────────────────────
  const { error: postError } = await supabase
    .from('journal_entries')
    .update({
      status:    'posted',
      posted_at: now.toISOString(),
      posted_by: createdBy,
    })
    .eq('id', journalEntryId);

  if (postError) {
    throw new Error(`[VELTRIX] Failed to post journal entry: ${postError.message}`);
  }

  // ── Write audit log ───────────────────────────────────────────────────────
  await writeAuditLog({
    institutionId,
    eventType:   'journal.posted',
    entityType:  'journal_entry',
    entityId:    journalEntryId,
    actorId:     createdBy,
    source:      'system',
    description: `Journal posted: ${reference} — ${description}`,
    afterState:  { reference, totalDebits: totalDebits.toString(), totalCredits: totalCredits.toString() },
  });

  return { journalEntryId, reference };
}

/**
 * Create a reversal journal entry for a previously posted journal.
 * Swaps debit/credit sides of all original postings.
 *
 * @param {object} params
 * @param {string} params.originalJournalId
 * @param {string} params.reason
 * @param {string} params.reversedBy  User UUID
 * @returns {{ journalEntryId: string, reference: string }}
 */
export async function reverseJournalEntry({ originalJournalId, reason, reversedBy }) {
  if (!originalJournalId) throw new Error('[VELTRIX] originalJournalId is required.');
  if (!reason)            throw new Error('[VELTRIX] reason is required.');
  if (!reversedBy)        throw new Error('[VELTRIX] reversedBy is required.');

  const supabase = getSupabaseServiceClient();

  // Fetch original journal
  const { data: original, error: fetchError } = await supabase
    .from('journal_entries')
    .select('*, journal_postings(*)')
    .eq('id', originalJournalId)
    .single();

  if (fetchError || !original) {
    throw new Error(`[VELTRIX] Original journal not found: ${fetchError?.message}`);
  }
  if (original.status !== 'posted') {
    throw new Error(`[VELTRIX] Only posted journals can be reversed. Status: ${original.status}`);
  }

  // Build reversed postings (swap debit ↔ credit)
  const reversedPostings = original.journal_postings.map(p => ({
    ledgerAccountId:    p.ledger_account_id,
    financialAccountId: p.financial_account_id,
    side:               p.entry_side === 'debit' ? 'credit' : 'debit',
    amountMinor:        p.amount_minor,
    currencyCode:       p.currency_code,
    description:        `Reversal: ${p.description || ''}`,
  }));

  // Post the reversal journal
  const result = await postJournalEntry({
    institutionId: original.institution_id,
    description:   `REVERSAL of ${original.reference}: ${reason}`,
    currencyCode:  original.currency_code,
    entryType:     'reversal',
    reversalOf:    originalJournalId,
    createdBy:     reversedBy,
    metadata:      { original_reference: original.reference, reason },
    postings:      reversedPostings,
  });

  // Mark original journal as reversed
  await supabase
    .from('journal_entries')
    .update({ status: 'reversed' })
    .eq('id', originalJournalId);

  await writeAuditLog({
    institutionId: original.institution_id,
    eventType:     'journal.reversed',
    entityType:    'journal_entry',
    entityId:      originalJournalId,
    actorId:       reversedBy,
    source:        'admin',
    description:   `Journal ${original.reference} reversed. Reason: ${reason}`,
    afterState:    { reversalJournalId: result.journalEntryId },
  });

  return result;
}

/**
 * Calculate the ledger balance for a financial account
 * by summing all posted journal postings.
 * Returns balance in minor units (BIGINT-safe as number for JS).
 *
 * @param {string} financialAccountId
 * @param {string} currencyCode
 * @returns {{ balanceMinor: number, debitTotal: number, creditTotal: number }}
 */
export async function calculateLedgerBalance(financialAccountId, currencyCode) {
  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('journal_postings')
    .select(`
      entry_side,
      amount_minor,
      journal_entries!inner(status, currency_code)
    `)
    .eq('financial_account_id', financialAccountId)
    .eq('currency_code', currencyCode)
    .eq('journal_entries.status', 'posted');

  if (error) throw new Error(`[VELTRIX] Balance calculation failed: ${error.message}`);

  let debits  = BigInt(0);
  let credits = BigInt(0);

  for (const row of (data || [])) {
    if (row.entry_side === 'debit')  debits  += BigInt(row.amount_minor);
    if (row.entry_side === 'credit') credits += BigInt(row.amount_minor);
  }

  // For an asset account: balance = debits - credits
  // For a liability account: balance = credits - debits
  // The caller determines account type interpretation
  return {
    debitTotal:   Number(debits),
    creditTotal:  Number(credits),
    balanceMinor: Number(debits - credits),
  };
}
