import { Resend } from 'resend';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export async function sendSoreloEmail({ to, subject, html, text, category = 'notification', relatedId = null }) {
  if (!isValidEmail(to)) throw new Error('A valid recipient email address is required.');
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured.');
  if (!from) throw new Error('RESEND_FROM_EMAIL is not configured.');

  try {
    const resend = new Resend(apiKey);
    const result = await resend.emails.send({ from, to: [String(to).trim()], subject, html, text });
    if (result.error) throw new Error(result.error.message || 'Resend rejected the email.');

    const messageId = result.data?.id || null;
    try {
      const supabase = getSupabaseServiceClient();
      await supabase.from('email_delivery_log').insert({
        recipient_email: String(to).trim().toLowerCase(),
        subject,
        category,
        provider_message_id: messageId,
        status: 'sent',
        related_record_id: relatedId,
      });
    } catch (logError) {
      console.error('[SORELO] Email delivery log failed:', logError.message);
    }
    return { messageId, status: 'sent' };
  } catch (error) {
    try {
      const supabase = getSupabaseServiceClient();
      await supabase.from('email_delivery_log').insert({
        recipient_email: String(to).trim().toLowerCase(),
        subject,
        category,
        status: 'failed',
        error_message: error.message,
        related_record_id: relatedId,
      });
    } catch {}
    throw error;
  }
}
