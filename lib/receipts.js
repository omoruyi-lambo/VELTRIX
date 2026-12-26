import { jsPDF } from 'jspdf';
import BRAND from '@/lib/brand';
import { maskAccountIdentifier } from '@/lib/internationalTransfers';

function minorValue(minor, currency) {
  const places = currency === 'JPY' ? 0 : 2;
  const divisor = Math.pow(10, places);
  const value = Number(minor || 0) / divisor;
  return `${currency} ${value.toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places })}`;
}

function receiptStatus(status) {
  const labels = {
    completed: 'SUCCESSFUL',
    processing: 'PROCESSING',
    sent_to_intermediary: 'PROCESSING',
    received_by_destination: 'PROCESSING',
    compliance_review: 'PROCESSING',
    review_required: 'PENDING',
  };
  return labels[status] || String(status || '').replaceAll('_', ' ').toUpperCase();
}

export function buildReceiptPdf({ transfer, receiptReference, senderAccount }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const navy = [20, 40, 61];
  const slate = [38, 59, 80];
  const accent = [59, 130, 160];
  const text = [23, 37, 54];

  doc.setFillColor(...navy);
  doc.rect(0, 0, 210, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(BRAND.name, 18, 17);
  doc.setFontSize(10);
  doc.text('TRANSACTION RECEIPT', 18, 27);

  doc.setTextColor(...text);
  doc.setFontSize(9);
  doc.text(`Reference: ${receiptReference}`, 18, 49);
  doc.text(`Status: ${receiptStatus(transfer.status)}`, 18, 55);
  doc.setDrawColor(...accent);
  doc.line(18, 60, 192, 60);

  const date = transfer.initiated_at ? new Date(transfer.initiated_at) : new Date();
  let y = 71;
  // Historical beneficiary details come from the immutable snapshot saved when
  // the transfer was created, so later directory edits do not alter receipts.
  const snap = transfer.beneficiary_snapshot || {};
  const recipientName = snap.beneficiary_name || transfer.recipient_name || '—';
  const recipientIban = snap.iban || transfer.recipient_iban;
  const recipientIdentifier = maskAccountIdentifier(recipientIban || snap.account_number || transfer.recipient_account_number);
  const receivingBank = snap.bank_name || transfer.recipient_bank_name || 'Not identified / verification required';
  const recipientBic = snap.bic_swift || transfer.recipient_bic || '—';
  const bankAddress = snap.bank_address || transfer.recipient_bank_address || '—';
  const city = snap.city || transfer.recipient_city;
  const postalCode = snap.postal_code || transfer.recipient_postal_code;
  const cityPostal = [city, postalCode].filter(Boolean).join(', ') || '—';
  const destinationCountry = snap.country || transfer.recipient_bank_country || transfer.recipient_country || '—';
  const destinationCountryCode = snap.country_code || transfer.recipient_country_code;
  const destinationCurrency = snap.currency || transfer.destination_currency || '—';
  const beneficiaryRecord = snap.verification_status === 'verified'
    ? 'Saved beneficiary (verified record)'
    : snap.source === 'manual_unverified'
      ? 'Manual entry (unverified)'
      : 'Not recorded';
  const rows = [
    ['Transaction reference', transfer.reference],
    ['Transaction type', ['international', 'external'].includes(transfer.transfer_type) ? 'External bank transfer' : 'Internal transfer'],
    ['Transaction date', date.toLocaleDateString('en-GB')],
    ['Transaction time', date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })],
    ['Sender account', senderAccount?.account_number ? maskAccountIdentifier(senderAccount.account_number) : 'Masked'],
    ['Recipient', recipientName],
    ['Recipient IBAN / account', recipientIdentifier],
    ['Receiving bank', receivingBank],
    ['BIC / SWIFT', recipientBic],
    ['Bank address', bankAddress],
    ['City / postal code', cityPostal],
    ['Destination country', `${destinationCountry}${destinationCountryCode ? ` (${destinationCountryCode})` : ''}`],
    ['Destination currency', destinationCurrency],
    ['Beneficiary record', beneficiaryRecord],
    ...(transfer.status === 'pending' || transfer.status === 'review_required' ? [
      ['Pending reason', transfer.pending_reason || 'Additional processing and verification is required'],
      ['Expected review date', transfer.pending_review_at ? new Date(transfer.pending_review_at).toLocaleDateString('en-GB') : 'To be confirmed'],
    ] : []),
  ];

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...slate);
  doc.setFontSize(11);
  doc.text('Transaction information', 18, y);
  y += 9;
  doc.setFontSize(9);
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(82, 101, 122);
    doc.text(label, 18, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...text);
    const lines = doc.splitTextToSize(String(value || '—'), 105);
    doc.text(lines, 192, y, { align: 'right' });
    y += 6 * Math.max(1, lines.length);
  }

  y += 4;
  doc.setDrawColor(220, 227, 236);
  doc.line(18, y, 192, y);
  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...slate);
  doc.setFontSize(11);
  doc.text('Financial breakdown', 18, y);
  y += 9;

  const financial = [
    ['Transaction amount', minorValue(transfer.debit_amount_minor, transfer.sender_currency)],
    ['Sending currency', transfer.sender_currency],
    ['Receiving currency', transfer.destination_currency],
    ['Exchange rate', transfer.sender_currency === transfer.destination_currency ? '1.000000' : Number(transfer.exchange_rate_minor || 1).toFixed(6)],
    ['Transaction fee', minorValue(transfer.fee_minor, transfer.sender_currency)],
    ['Total amount debited', minorValue(transfer.total_debit_minor, transfer.sender_currency)],
    ['Recipient expected amount', minorValue(transfer.credit_amount_minor, transfer.destination_currency)],
  ];
  doc.setFontSize(9);
  for (const [label, value] of financial) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(82, 101, 122);
    doc.text(label, 18, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...text);
    doc.text(String(value), 192, y, { align: 'right' });
    y += 7;
  }

  y = 254;
  doc.setFillColor(245, 247, 250);
  doc.rect(18, y - 8, 174, 35, 'F');
  doc.setTextColor(...text);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(BRAND.name, 24, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(82, 101, 122);
  doc.setFontSize(8);
  doc.text(`Customer support: ${BRAND.support}`, 24, y + 7);
  doc.text('This receipt records the transaction status in your SORELO account.', 24, y + 13);
  doc.text('External bank settlement is only confirmed by a connected banking partner.', 24, y + 19);
  doc.text(`Verification reference: ${receiptReference}`, 24, y + 25);

  return Buffer.from(doc.output('arraybuffer'));
}

export async function ensureTransactionReceipt(supabase, transfer) {
  if (!transfer?.id) return null;
  const { data: existing } = await supabase
    .from('transaction_receipts')
    .select('id, receipt_reference')
    .eq('transfer_id', transfer.id)
    .maybeSingle();
  if (existing) return existing;

  const receiptReference = `SORELO-${transfer.reference}`;
  const { data, error } = await supabase
    .from('transaction_receipts')
    .insert({ transfer_id: transfer.id, receipt_reference: receiptReference })
    .select('id, receipt_reference')
    .single();
  if (error) {
    throw new Error(`Receipt creation failed after committed transaction: ${error.message}`);
  }
  return data;
}
