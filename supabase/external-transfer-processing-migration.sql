-- SORELO simulated external-transfer processing workflow.
-- Run after transfer-pending-mode-migration.sql and the other transfer fixes.
-- This is an internal simulation only; no external bank instruction is sent.

CREATE TABLE IF NOT EXISTS public.transfer_processing_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  pending_duration_days INTEGER NOT NULL DEFAULT 30,
  processing_duration_seconds INTEGER NOT NULL DEFAULT 8
    CHECK (processing_duration_seconds BETWEEN 1 AND 86400),
  customer_reason TEXT NOT NULL DEFAULT 'Your transfer is undergoing additional processing and verification. Please allow up to 30 days for the review process to be completed.',
  customer_facing_reason TEXT NOT NULL DEFAULT 'Your transfer is undergoing additional processing and verification. Please allow up to 30 days for the review process to be completed.',
  transfer_scope TEXT NOT NULL DEFAULT 'all' CHECK (transfer_scope IN ('all','international','external','internal')),
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.transfer_processing_controls
  ADD COLUMN IF NOT EXISTS processing_duration_seconds INTEGER NOT NULL DEFAULT 8;
ALTER TABLE public.transfer_processing_controls
  ALTER COLUMN pending_duration_days SET DEFAULT 30;
ALTER TABLE public.transfer_processing_controls
  DROP CONSTRAINT IF EXISTS transfer_processing_controls_processing_duration_seconds_check;
ALTER TABLE public.transfer_processing_controls
  ADD CONSTRAINT transfer_processing_controls_processing_duration_seconds_check
  CHECK (processing_duration_seconds BETWEEN 1 AND 86400);

INSERT INTO public.transfer_processing_controls (processing_duration_seconds)
SELECT 8 WHERE NOT EXISTS (SELECT 1 FROM public.transfer_processing_controls);

-- Convert the original migration's untouched five-day defaults. Deliberate
-- administrator settings are preserved.
UPDATE public.transfer_processing_controls
SET pending_duration_days = 30,
    customer_reason = replace(customer_reason, 'up to 5 days', 'up to 30 days'),
    customer_facing_reason = replace(customer_facing_reason, 'up to 5 days', 'up to 30 days')
WHERE pending_duration_days = 5
  AND (customer_reason LIKE '%up to 5 days%' OR customer_facing_reason LIKE '%up to 5 days%');

ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_due_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_duration_seconds INTEGER,
  ADD COLUMN IF NOT EXISTS processing_attempted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_sim_transfers_processing_due
  ON public.sim_transfers (status, processing_due_at)
  WHERE status = 'processing';

-- Replace the external RPC so creation, debit reservation, status, and due time
-- happen in the same database transaction. Pending Mode still wins.
CREATE OR REPLACE FUNCTION public.execute_sim_international_transfer(
  p_idempotency_key TEXT, p_reference TEXT, p_institution_id UUID,
  p_sender_user_id UUID, p_sender_account_id UUID, p_sender_currency TEXT,
  p_debit_amount_minor BIGINT, p_recipient_name TEXT, p_recipient_account_number TEXT,
  p_recipient_bank_name TEXT, p_recipient_country TEXT, p_recipient_iban TEXT,
  p_recipient_bic TEXT, p_recipient_routing_code TEXT, p_recipient_bank_address TEXT,
  p_recipient_bank_country TEXT, p_destination_currency TEXT, p_credit_amount_minor BIGINT,
  p_exchange_rate NUMERIC, p_fx_provider TEXT, p_fx_retrieved_at TIMESTAMPTZ,
  p_fee_minor BIGINT, p_total_debit_minor BIGINT, p_description TEXT,
  p_transfer_reference TEXT, p_beneficiary_id UUID, p_bank_identification_status TEXT,
  p_bank_identification_source TEXT, p_bank_identification_metadata JSONB,
  p_estimated_processing TEXT, p_transfer_type TEXT
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_transfer_id UUID; v_sender_balance BIGINT; v_sender RECORD;
  v_control RECORD; v_pending BOOLEAN; v_duration INTEGER;
BEGIN
  IF p_transfer_type NOT IN ('external','international') THEN
    RAISE EXCEPTION 'Invalid external transfer type.';
  END IF;
  IF p_total_debit_minor IS NULL OR p_total_debit_minor <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be positive.';
  END IF;
  SELECT id INTO v_transfer_id FROM public.sim_transfers
    WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  SELECT * INTO v_control FROM public.transfer_processing_controls
    ORDER BY updated_at DESC LIMIT 1;
  IF v_control IS NULL THEN RAISE EXCEPTION 'Transfer processing controls are not configured.'; END IF;
  v_pending := COALESCE(v_control.enabled, FALSE)
    AND COALESCE(v_control.transfer_scope, 'all') IN ('all', p_transfer_type);
  v_duration := GREATEST(1, COALESCE(v_control.processing_duration_seconds, 8));

  SELECT * INTO v_sender FROM public.financial_accounts
    WHERE id = p_sender_account_id AND user_id = p_sender_user_id
      AND currency_code = p_sender_currency AND status IN ('active','pending') FOR UPDATE;
  IF v_sender IS NULL THEN RAISE EXCEPTION 'Sender account is not valid for this transfer.'; END IF;
  SELECT balance_minor INTO v_sender_balance FROM public.sim_balances
    WHERE financial_account_id = p_sender_account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sender balance not found.'; END IF;
  IF v_sender_balance < p_total_debit_minor THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', v_sender_balance, p_total_debit_minor;
  END IF;
  UPDATE public.sim_balances SET balance_minor = balance_minor - p_total_debit_minor, last_updated_at = NOW()
    WHERE financial_account_id = p_sender_account_id;

  INSERT INTO public.sim_transfers (
    idempotency_key, reference, transfer_type, status, institution_id, sender_user_id,
    sender_account_id, sender_currency, debit_amount_minor, recipient_name,
    recipient_account_number, recipient_bank_name, recipient_country, recipient_iban,
    recipient_bic, recipient_routing_code, recipient_bank_address, recipient_bank_country,
    beneficiary_id, destination_currency, credit_amount_minor, exchange_rate_minor,
    fx_provider, fx_retrieved_at, fee_minor, total_debit_minor, description,
    transfer_reference, is_simulation, estimated_processing, bank_identification_status,
    bank_identification_source, bank_identification_metadata, pending_reason,
    pending_duration_days, pending_started_at, pending_review_at, processed_at, completed_at,
    processing_started_at, processing_due_at, processing_duration_seconds
  ) VALUES (
    p_idempotency_key, p_reference, p_transfer_type,
    CASE WHEN v_pending THEN 'pending' ELSE 'processing' END,
    p_institution_id, p_sender_user_id, p_sender_account_id, p_sender_currency,
    p_debit_amount_minor, p_recipient_name, p_recipient_account_number, p_recipient_bank_name,
    p_recipient_country, p_recipient_iban, p_recipient_bic, p_recipient_routing_code,
    p_recipient_bank_address, p_recipient_bank_country, p_beneficiary_id, p_destination_currency,
    p_credit_amount_minor, p_exchange_rate, p_fx_provider, p_fx_retrieved_at, p_fee_minor,
    p_total_debit_minor, p_description, p_transfer_reference, TRUE, p_estimated_processing,
    COALESCE(p_bank_identification_status, 'not_requested'), p_bank_identification_source,
    COALESCE(p_bank_identification_metadata, '{}'::jsonb),
    CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason) END,
    CASE WHEN v_pending THEN v_control.pending_duration_days END,
    CASE WHEN v_pending THEN NOW() END,
    CASE WHEN v_pending THEN NOW() + make_interval(days => v_control.pending_duration_days) END,
    CASE WHEN v_pending THEN NULL ELSE NOW() END,
    NULL,
    CASE WHEN v_pending THEN NULL ELSE NOW() END,
    CASE WHEN v_pending THEN NULL ELSE NOW() + make_interval(secs => v_duration) END,
    CASE WHEN v_pending THEN NULL ELSE v_duration END
  ) RETURNING id INTO v_transfer_id;

  INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, changed_by, change_reason)
  VALUES (v_transfer_id, NULL, CASE WHEN v_pending THEN 'pending' ELSE 'processing' END,
    p_sender_user_id, CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason)
      ELSE 'Simulated external transfer is processing; no external bank payment was sent.' END);
  RETURN v_transfer_id;
END; $$;

REVOKE ALL ON FUNCTION public.execute_sim_international_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT,NUMERIC,TEXT,TIMESTAMPTZ,BIGINT,BIGINT,TEXT,TEXT,UUID,TEXT,TEXT,JSONB,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sim_international_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT,NUMERIC,TEXT,TIMESTAMPTZ,BIGINT,BIGINT,TEXT,TEXT,UUID,TEXT,TEXT,JSONB,TEXT,TEXT) TO service_role;

-- Completes due rows without a browser or web request. The row lock and status
-- predicate make retries safe and ensure a debit is never applied twice.
CREATE OR REPLACE FUNCTION public.process_due_external_sim_transfers()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_transfer RECORD; v_count INTEGER := 0; v_reason TEXT;
BEGIN
  FOR v_transfer IN
    SELECT * FROM public.sim_transfers
    WHERE transfer_type IN ('external','international') AND status = 'processing'
      AND processing_due_at IS NOT NULL AND processing_due_at <= NOW()
    ORDER BY processing_due_at FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      UPDATE public.sim_transfers SET status = 'completed', processed_at = NOW(), completed_at = NOW(),
        processing_attempted_at = NOW()
        WHERE id = v_transfer.id AND status = 'processing';
      IF FOUND THEN
        INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, change_reason)
        VALUES (v_transfer.id, 'processing', 'completed',
          'Simulated external transfer completed. No external bank payment was sent or settled.');
        INSERT INTO public.notifications(user_id, category, title, body)
        VALUES (v_transfer.sender_user_id, 'transaction', 'Transfer completed',
          format('%s: your simulated transfer completed successfully. No external bank payment was sent or settled.', v_transfer.reference));
        v_count := v_count + 1;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_reason := left(SQLERRM, 500);
      UPDATE public.sim_balances SET balance_minor = balance_minor + v_transfer.total_debit_minor, last_updated_at = NOW()
        WHERE financial_account_id = v_transfer.sender_account_id;
      UPDATE public.sim_transfers SET status = 'failed', failed_at = NOW(), processing_attempted_at = NOW(),
        rejection_reason = v_reason WHERE id = v_transfer.id AND status = 'processing';
      INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, change_reason)
        VALUES (v_transfer.id, 'processing', 'failed', v_reason);
      INSERT INTO public.notifications(user_id, category, title, body)
        VALUES (v_transfer.sender_user_id, 'transaction', 'Transfer failed',
          format('%s: your simulated transfer failed. Any reserved balance was released.', v_transfer.reference));
    END;
  END LOOP;
  RETURN v_count;
END; $$;

REVOKE ALL ON FUNCTION public.process_due_external_sim_transfers() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_due_external_sim_transfers() TO service_role;

-- Supabase pg_cron is the durable worker. It keeps running when the customer
-- closes the browser and is intentionally independent of the Next.js process.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.unschedule('sorelo-process-due-external-transfers')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sorelo-process-due-external-transfers');
SELECT cron.schedule('sorelo-process-due-external-transfers', '5 seconds',
  $$SELECT public.process_due_external_sim_transfers();$$);

NOTIFY pgrst, 'reload schema';
