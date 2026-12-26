import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import {
  executeInternalSimTransfer,
  executeInternationalSimTransfer,
  getCustomerTransfers,
  getSimBalance,
} from '@/lib/db/simTransfers';
import { generateIdempotencyKey } from '@/lib/db/idempotency';
import { ensureTransactionReceipt } from '@/lib/receipts';
import { INTERNATIONAL_DESTINATIONS, getRecipientRequirements, validateIbanForCountry, validateRecipientBankDetails } from '@/lib/internationalTransfers';
import { buildBeneficiarySnapshot, isUsableBeneficiary } from '@/lib/beneficiaries';
import { normalizeIban } from '@/lib/iban';
import { sendSoreloEmail } from '@/lib/email/resendService';
import { transactionTemplate } from '@/lib/email/templates';
import { isSupportedCurrency } from '@/lib/currencies';
import { getBankById } from '@/lib/services/bankDirectory';

async function getUser(supabase, request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data: { user }, error } = await supabase.auth.getUser(token);
  return error ? null : user;
}

async function ensureReceiptForTransfer(supabase, transferId) {
  if (!transferId) return null;
  try {
    const { data: transfer } = await supabase.from('sim_transfers').select('id, reference').eq('id', transferId).maybeSingle();
    return transfer ? await ensureTransactionReceipt(supabase, transfer) : null;
  } catch (error) {
    console.error('[SORELO] Receipt record creation failed after transfer commit:', error.message);
    return null;
  }
}

async function getTransferSnapshot(supabase, transferId) {
  const { data, error } = await supabase.from('sim_transfers').select('*').eq('id', transferId).maybeSingle();
  if (error || !data) throw new Error('Transfer was committed but its saved status could not be retrieved.');
  return data;
}

async function persistBeneficiarySnapshot(supabase, transferId, fields) {
  const { error } = await supabase.from('sim_transfers').update(fields).eq('id', transferId);
  if (error) throw new Error(`Unable to save beneficiary snapshot: ${error.message}`);
}

/** GET /api/transfers */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const requestedLimit = Number.parseInt(searchParams.get('limit') || '50', 10);
    const requestedOffset = Number.parseInt(searchParams.get('offset') || '0', 10);
    const limit = Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 50));
    const offset = Math.min(100000, Math.max(0, Number.isFinite(requestedOffset) ? requestedOffset : 0));
    const search = (searchParams.get('search') || '').trim().slice(0, 100);
    const status = (searchParams.get('status') || '').trim().toLowerCase();

    const rows = await getCustomerTransfers(user.id, limit + 1, offset, { search, status });
    return NextResponse.json({ transfers: rows.slice(0, limit), hasMore: rows.length > limit, limit, offset });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** POST /api/transfers */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    let {
      transferType,
      senderAccountId,
      amountMinor,
      destinationCurrency,
      description,
      transferReference,
      beneficiaryId,
      recipientAccountId,
      recipientName,
      recipientAccountNumber,
      recipientBankName,
      recipientCountry,
      recipientIban,
      recipientBic,
      recipientRoutingCode,
      recipientInstitutionNumber,
      recipientTransitNumber,
      recipientRoutingType,
      recipientBankAddress,
      recipientCity,
      recipientPostalCode,
      recipientCountryCode,
      beneficiaryDirectoryId,
      recipientBankCountry,
      bankIdentification,
      bankDirectoryId,
      paymentMethod,
      idempotencyKey,
    } = body;

    if (!senderAccountId) return NextResponse.json({ error: 'senderAccountId required' }, { status: 400 });
    if (!amountMinor || !Number.isInteger(amountMinor) || amountMinor <= 0) {
      return NextResponse.json({ error: 'amountMinor must be a positive integer' }, { status: 400 });
    }
    if (destinationCurrency && !isSupportedCurrency(destinationCurrency)) {
      return NextResponse.json({ error: 'Unsupported destination currency.' }, { status: 400 });
    }
    if (!['internal','external','international'].includes(transferType)) {
      return NextResponse.json({ error: 'transferType must be internal, external or international' }, { status: 400 });
    }

    // Verify sender account ownership
    const { data: senderAccount } = await supabase
      .from('financial_accounts')
      .select('id, user_id, currency_code, status, account_number')
      .eq('id', senderAccountId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!senderAccount) return NextResponse.json({ error: 'Sender account not found' }, { status: 404 });
    if (!['active','pending'].includes(senderAccount.status)) {
      return NextResponse.json({ error: `Account is ${senderAccount.status} and cannot be used for transfers` }, { status: 400 });
    }

    // Verify balance exists
    const bal = await getSimBalance(senderAccountId);
    if (!bal) return NextResponse.json({ error: 'No balance found for this account. Contact support.' }, { status: 400 });

    const iKey = idempotencyKey || generateIdempotencyKey('TXN');

    if (transferType === 'internal') {
      if (!recipientAccountId) return NextResponse.json({ error: 'recipientAccountId required' }, { status: 400 });

      const { data: recipientAccount } = await supabase
        .from('financial_accounts')
        .select('id, user_id, currency_code, status, account_number, account_holder')
        .eq('id', recipientAccountId)
        .maybeSingle();

      if (!recipientAccount) return NextResponse.json({ error: 'Recipient account not found' }, { status: 404 });
      if (['closed','frozen','suspended'].includes(recipientAccount.status)) {
        return NextResponse.json({ error: 'Recipient account cannot receive transfers' }, { status: 400 });
      }
      if (destinationCurrency && destinationCurrency !== recipientAccount.currency_code) {
        return NextResponse.json({ error: `This recipient account accepts ${recipientAccount.currency_code}. Look up the account again before continuing.` }, { status: 400 });
      }

      const result = await executeInternalSimTransfer({
        senderUserId:        user.id,
        senderAccountId,
        senderCurrency:      senderAccount.currency_code,
        amountMinor,
        recipientAccountId,
        recipientUserId:     recipientAccount.user_id,
        recipientName:       recipientName || recipientAccount.account_holder || 'SORELO Customer',
        destinationCurrency: recipientAccount.currency_code,
        description,
        transferReference,
        beneficiaryId,
        idempotencyKey: iKey,
      });

      // Ensure receipt is created for the transfer
      await ensureReceiptForTransfer(supabase, result.transferId);
      await sendTransferStatusNotification(supabase, result.transferId, result.duplicate);

      await sendCommittedTransferEmail(supabase, result.transferId, 'internal');

      return NextResponse.json({ ...result, transfer: await getTransferSnapshot(supabase, result.transferId) });
    }

    // International / external — resolve the beneficiary server-side.
    // Never trust browser-supplied beneficiary details when the IBAN matches a
    // saved directory record or when a directory id is present.
    let directoryBeneficiary = null;
    if (beneficiaryDirectoryId) {
      const { data: dirRow, error: dirError } = await supabase
        .from('beneficiary_directory').select('*').eq('id', beneficiaryDirectoryId).maybeSingle();
      if (dirError) return NextResponse.json({ error: 'The beneficiary directory is unavailable. Please try again later.' }, { status: 503 });
      if (!dirRow) return NextResponse.json({ error: 'The selected beneficiary was not found.' }, { status: 400 });
      if (!isUsableBeneficiary(dirRow)) return NextResponse.json({ error: 'This beneficiary is not available for transfers.' }, { status: 400 });
      directoryBeneficiary = dirRow;
    } else if (recipientIban) {
      const normalizedIban = normalizeIban(recipientIban);
      if (normalizedIban) {
        const { data: dirRow, error: dirError } = await supabase
          .from('beneficiary_directory').select('*').eq('iban_normalized', normalizedIban).maybeSingle();
        if (dirError) return NextResponse.json({ error: 'The beneficiary directory is unavailable. Please try again later.' }, { status: 503 });
        if (dirRow) {
          if (!isUsableBeneficiary(dirRow)) return NextResponse.json({ error: 'This beneficiary is not available for transfers.' }, { status: 400 });
          directoryBeneficiary = dirRow;
        }
      }
    }
    if (directoryBeneficiary) {
      recipientName = directoryBeneficiary.beneficiary_name;
      recipientIban = directoryBeneficiary.iban_normalized;
      recipientBankName = directoryBeneficiary.bank_name;
      recipientBic = directoryBeneficiary.bic_swift;
      recipientBankAddress = directoryBeneficiary.bank_address;
      recipientCity = directoryBeneficiary.city;
      recipientPostalCode = directoryBeneficiary.postal_code;
      recipientCountry = directoryBeneficiary.country;
      recipientBankCountry = directoryBeneficiary.country_code;
      recipientCountryCode = directoryBeneficiary.country_code;
      destinationCurrency = directoryBeneficiary.currency;
      recipientAccountNumber = null;
      beneficiaryId = null;
      bankDirectoryId = null;
      bankIdentification = null;
      paymentMethod = null;
    }
    if (!recipientName?.trim()) return NextResponse.json({ error: 'recipientName required' }, { status: 400 });

    const destinationEntry = Object.entries(INTERNATIONAL_DESTINATIONS).find(([code, config]) =>
      code === String(recipientBankCountry || '').toUpperCase() || code === String(recipientCountry || '').toUpperCase() || config.name === recipientCountry
    );
    const destinationConfig = destinationEntry?.[1];
    if (!destinationConfig) return NextResponse.json({ error: 'Unsupported destination country' }, { status: 400 });
    if (destinationConfig.currency && destinationCurrency !== destinationConfig.currency) {
      return NextResponse.json({ error: `Destination currency must be ${destinationConfig.currency}` }, { status: 400 });
    }
    // External domestic routes may use a local account number plus routing code
    // (for example, a UK account number plus sort code). International routes to
    // IBAN countries still require an IBAN.
    const requirements = getRecipientRequirements(destinationEntry[0], transferType);
    const ibanRequired = requirements.ibanRequired;
    if (ibanRequired && !validateIbanForCountry(recipientIban, destinationEntry[0])) {
      return NextResponse.json({ error: 'A valid recipient IBAN is required' }, { status: 400 });
    }
    if (!bankDirectoryId) {
      const detailError = validateRecipientBankDetails({
        countryCode: destinationEntry[0], transferType,
        accountNumber: recipientAccountNumber, iban: recipientIban, bic: recipientBic,
        routingCode: recipientRoutingCode, institutionNumber: recipientInstitutionNumber,
        transitNumber: recipientTransitNumber, routingType: recipientRoutingType,
      });
      if (detailError) return NextResponse.json({ error: detailError }, { status: 400 });
    }

    // Never trust bank details or identifiers supplied by the browser. If a directory
    // selection is present, resolve it again from the server-side verified directory.
    let resolvedBankIdentification = bankIdentification || null;
    if (bankDirectoryId) {
      const directoryResult = await getBankById(destinationEntry[0], bankDirectoryId);
      if (!directoryResult.available) {
        return NextResponse.json({ error: directoryResult.error || 'The bank directory is unavailable. Enter verified bank details manually.' }, { status: 503 });
      }
      if (!directoryResult.bank) {
        return NextResponse.json({ error: 'The selected bank is no longer available. Please select it again.' }, { status: 400 });
      }
      const bank = directoryResult.bank;
      resolvedBankIdentification = {
        status: 'directory_selected',
        source: bank.provider,
        directoryId: bank.id,
        bankCode: bank.bankCode || null,
        paymentMethod: bank.supportedTransferMethods.includes(paymentMethod) ? paymentMethod : (bank.supportedTransferMethods[0] || transferType),
        bank: {
          officialName: bank.name,
          country: bank.countryCode,
          address: bank.branchAddress,
          swiftBic: bank.swiftBic,
          routingInformation: bank.bankCode,
          logoUrl: bank.logoUrl,
        },
        retrievedAt: directoryResult.retrievedAt || null,
      };
      if (bank.bankCode && !recipientRoutingCode) recipientRoutingCode = bank.bankCode;
      if (bank.swiftBic && !recipientBic) recipientBic = bank.swiftBic;
      if (bank.branchAddress && !recipientBankAddress) recipientBankAddress = bank.branchAddress;
    }
    const finalDetailError = validateRecipientBankDetails({
      countryCode: destinationEntry[0], transferType,
      accountNumber: recipientAccountNumber, iban: recipientIban, bic: recipientBic,
      routingCode: recipientRoutingCode, institutionNumber: recipientInstitutionNumber,
      transitNumber: recipientTransitNumber, routingType: recipientRoutingType,
    });
    if (finalDetailError) return NextResponse.json({ error: finalDetailError }, { status: 400 });

    resolvedBankIdentification = {
      ...(resolvedBankIdentification || {}),
      routingDetails: {
        institutionNumber: recipientInstitutionNumber || null,
        transitNumber: recipientTransitNumber || null,
        routingType: recipientRoutingType || null,
      },
    };

    const beneficiarySnapshot = directoryBeneficiary
      ? buildBeneficiarySnapshot(directoryBeneficiary, { source: 'verified_directory' })
      : buildBeneficiarySnapshot({
          beneficiary_name: recipientName.trim(),
          bank_name: recipientBankName || null,
          iban: recipientIban || null,
          account_number: recipientAccountNumber || null,
          bic_swift: recipientBic || null,
          bank_address: recipientBankAddress || null,
          city: recipientCity || null,
          postal_code: recipientPostalCode || null,
          country: destinationEntry?.[1]?.name || recipientCountry || null,
          country_code: destinationEntry?.[0] || recipientBankCountry || null,
          currency: destinationCurrency || senderAccount.currency_code,
        }, { source: 'manual_unverified' });

    const result = await executeInternationalSimTransfer({
      senderUserId:          user.id,
      senderAccountId,
      senderCurrency:        senderAccount.currency_code,
      amountMinor,
      recipientName:         recipientName.trim(),
      recipientAccountNumber: recipientAccountNumber || null,
      recipientBankName:     recipientBankName || null,
      recipientCountry:      destinationEntry?.[1]?.name || recipientCountry || null,
      recipientIban:         recipientIban || null,
      recipientBic:          recipientBic || null,
      recipientRoutingCode:  recipientRoutingCode || null,
      recipientBankAddress:  recipientBankAddress || null,
      recipientBankCountry:  destinationEntry?.[0] || recipientBankCountry || null,
      bankIdentification:    resolvedBankIdentification,
      destinationCurrency:   destinationCurrency || senderAccount.currency_code,
      description,
      transferReference,
      beneficiaryId,
      idempotencyKey: iKey,
      transferType,
    });

    // Save the immutable beneficiary snapshot before the receipt is created.
    if (!result.duplicate) {
      await persistBeneficiarySnapshot(supabase, result.transferId, {
        beneficiary_directory_id: directoryBeneficiary?.id || null,
        recipient_city: directoryBeneficiary?.city || recipientCity || null,
        recipient_postal_code: directoryBeneficiary?.postal_code || recipientPostalCode || null,
        recipient_country_code: destinationEntry?.[0] || directoryBeneficiary?.country_code || recipientBankCountry || recipientCountryCode || null,
        beneficiary_snapshot: beneficiarySnapshot,
      });
    }

    // Ensure receipt is created for the transfer
    await ensureReceiptForTransfer(supabase, result.transferId);
    await sendTransferStatusNotification(supabase, result.transferId, result.duplicate);

    await sendCommittedTransferEmail(supabase, result.transferId, 'international');

    return NextResponse.json({ ...result, transfer: await getTransferSnapshot(supabase, result.transferId) });
  } catch (err) {
    if (err.message.toLowerCase().includes('insufficient')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    if (err.message.toLowerCase().includes('exchange rate unavailable')) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

async function sendTransferStatusNotification(supabase, transferId, duplicate = false) {
  if (duplicate) return;
  try {
    const { data: transfer } = await supabase.from('sim_transfers')
      .select('sender_user_id, reference, status, pending_reason, pending_review_at, debit_amount_minor, sender_currency')
      .eq('id', transferId).maybeSingle();
    if (!transfer) return;
    const pending = transfer.status === 'pending';
    const amount = `${(Number(transfer.debit_amount_minor || 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${transfer.sender_currency}`;
    const body = pending
      ? `${transfer.reference}: ${amount} is pending. ${transfer.pending_reason || 'Your transfer is being reviewed.'}${transfer.pending_review_at ? ` Expected review date: ${new Date(transfer.pending_review_at).toLocaleDateString('en-GB')}.` : ''}`
      : `${transfer.reference}: ${amount} is ${transfer.status.replaceAll('_', ' ')}.`;
    await supabase.from('notifications').insert({
      user_id: transfer.sender_user_id, category: 'transaction',
      title: pending ? 'Transfer pending' : (transfer.status === 'completed' ? 'Transfer completed' : 'Transfer submitted'), body,
    });
  } catch (error) {
    console.error('[SORELO] Transfer notification failed:', error.message);
  }
}

async function sendCommittedTransferEmail(supabase, transferId, type) {
  try {
    const { data: transfer } = await supabase.from('sim_transfers').select('*').eq('id', transferId).maybeSingle();
    if (!transfer || !['completed', 'sent_to_intermediary'].includes(transfer.status)) return;

    const { data: profile } = await supabase.from('profiles').select('first_name,last_name').eq('id', transfer.sender_user_id).maybeSingle();
    const senderAuth = await supabase.auth.admin.getUserById(transfer.sender_user_id);
    const senderEmail = senderAuth?.data?.user?.email;
    if (!senderEmail) return;

    const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || 'Customer';
    const amount = (transfer.debit_amount_minor / 100).toLocaleString('en-GB', { minimumFractionDigits:2, maximumFractionDigits:2 });
    const external = type === 'international';
    const html = transactionTemplate({ name, title: external ? 'External transfer instruction submitted' : 'Transfer completed', reference:transfer.reference,
      amount, currency:transfer.sender_currency, date:new Date(transfer.initiated_at).toLocaleString('en-GB'), status: external ? 'Submitted for processing' : 'Completed', type:transfer.transfer_type, recipient:transfer.recipient_name });
    await sendSoreloEmail({ to:senderEmail, subject:`SORELO ${type === 'international' ? 'international transfer' : 'transfer'} — ${transfer.reference}`, html,
      text:`${transfer.reference}: ${amount} ${transfer.sender_currency}, status completed.`, category:`${type}_transaction`, relatedId:transfer.id });
  } catch (emailError) {
    console.error('[SORELO] Transaction email failed:', emailError.message);
  }
}
