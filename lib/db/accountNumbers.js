/**
 * VELTRIX — Account Number Generation Service
 * Server-side only. Never import in client components.
 *
 * Rules:
 *   - Account numbers are generated server-side via a DB function
 *   - Each institution + currency has its own atomic sequence
 *   - Customers never choose or edit their own account numbers
 *   - Internal UUIDs are never used as account numbers
 *   - IBANs and sort codes are only set by authorised banking providers
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { writeAuditLog } from './auditLog';

/**
 * Generate and assign a unique account number to a financial account.
 * Calls the database function generate_account_number() which uses
 * a locked sequence counter to guarantee uniqueness.
 *
 * @param {object} params
 * @param {string} params.accountId       UUID of the financial_account
 * @param {string} params.institutionId   UUID of the institution
 * @param {string} params.currencyCode    ISO 4217 e.g. 'GBP'
 * @param {string} params.accountHolder   Full name of account holder
 * @param {string} params.generatedBy     UUID of admin user initiating this
 * @param {string} [params.prefix]        Account number prefix e.g. 'VLX'
 * @returns {{ accountNumber: string }}
 */
export async function generateAndAssignAccountNumber({
  accountId,
  institutionId,
  currencyCode,
  accountHolder,
  generatedBy,
  prefix = 'VLX',
}) {
  if (!accountId || !institutionId || !currencyCode || !generatedBy) {
    throw new Error('[VELTRIX] generateAndAssignAccountNumber: all required fields must be provided.');
  }

  const supabase = getSupabaseServiceClient();

  // Check if account already has a number
  const { data: existing } = await supabase
    .from('financial_accounts')
    .select('account_number, account_reference')
    .eq('id', accountId)
    .single();

  if (existing?.account_number) {
    throw new Error(
      `[VELTRIX] Account ${existing.account_reference} already has an account number assigned. ` +
      'Account number changes require a controlled migration process.'
    );
  }

  // Call the database function to get the next sequential number atomically
  const { data: numData, error: numError } = await supabase
    .rpc('generate_account_number', {
      p_institution_id: institutionId,
      p_currency_code:  currencyCode,
      p_prefix:         prefix,
    });

  if (numError) {
    throw new Error(`[VELTRIX] Account number generation failed: ${numError.message}`);
  }

  const accountNumber = numData;

  // Assign to the financial account
  const { error: updateError } = await supabase
    .from('financial_accounts')
    .update({
      account_number: accountNumber,
      account_holder: accountHolder || null,
    })
    .eq('id', accountId);

  if (updateError) {
    throw new Error(`[VELTRIX] Failed to assign account number: ${updateError.message}`);
  }

  await writeAuditLog({
    institutionId,
    eventType:   'account.number_assigned',
    entityType:  'financial_account',
    entityId:    accountId,
    actorId:     generatedBy,
    source:      'admin',
    description: `Account number ${accountNumber} assigned to account ${accountId}`,
    afterState:  { accountNumber, accountHolder, currencyCode },
  });

  return { accountNumber };
}

/**
 * Set provider-issued details (IBAN, sort code, BIC) on an account.
 * Only called when an authorised banking provider confirms the account.
 * VELTRIX never generates IBANs or sort codes itself.
 *
 * @param {object} params
 * @param {string} params.accountId
 * @param {string} [params.iban]
 * @param {string} [params.sortCode]
 * @param {string} [params.bic]
 * @param {string} [params.providerAccountId]
 * @param {string} [params.providerReference]
 * @param {string} params.updatedBy
 */
export async function setProviderAccountDetails({
  accountId,
  iban,
  sortCode,
  bic,
  providerAccountId,
  providerReference,
  updatedBy,
}) {
  const supabase = getSupabaseServiceClient();

  const updates = {};
  if (iban)              updates.iban               = iban;
  if (sortCode)          updates.sort_code           = sortCode;
  if (bic)               updates.bic                = bic;
  if (providerAccountId) updates.provider_account_id = providerAccountId;
  if (providerReference) updates.provider_reference  = providerReference;

  if (Object.keys(updates).length === 0) {
    throw new Error('[VELTRIX] No provider details provided to update.');
  }

  const { data: before } = await supabase
    .from('financial_accounts')
    .select('account_reference, iban, sort_code')
    .eq('id', accountId)
    .single();

  const { error } = await supabase
    .from('financial_accounts')
    .update(updates)
    .eq('id', accountId);

  if (error) throw new Error(`[VELTRIX] setProviderAccountDetails failed: ${error.message}`);

  await writeAuditLog({
    eventType:   'account.provider_details_set',
    entityType:  'financial_account',
    entityId:    accountId,
    actorId:     updatedBy,
    source:      'provider',
    description: `Provider details set for account ${before?.account_reference}`,
    beforeState: { iban: before?.iban, sortCode: before?.sort_code },
    afterState:  updates,
  });
}
