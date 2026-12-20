-- SORELO admin-controlled pending transfer mode.
-- This migration extends the existing sim_transfers ledger; it does not create
-- a second balance or transaction system. All transfers remain simulated.

CREATE TABLE IF NOT EXISTS public.transfer_processing_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  pending_duration_days INTEGER NOT NULL DEFAULT 5 CHECK (pending_duration_days BETWEEN 1 AND 365),
  customer_facing_reason TEXT,
  customer_reason TEXT NOT NULL DEFAULT 'Your transfer is undergoing additional processing and verification. Please allow up to 5 days for the review process to be completed.',
  transfer_scope TEXT NOT NULL DEFAULT 'all' CHECK (transfer_scope IN ('all','international','external','internal')),
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.transfer_processing_controls (id)
SELECT gen_random_uuid()
WHERE NOT EXISTS (SELECT 1 FROM public.transfer_processing_controls);

ALTER TABLE public.transfer_processing_controls
  ADD COLUMN IF NOT EXISTS customer_facing_reason TEXT;

UPDATE public.transfer_processing_controls
SET customer_facing_reason = COALESCE(customer_facing_reason, customer_reason)
WHERE customer_facing_reason IS NULL;

ALTER TABLE public.transfer_processing_controls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_processing_controls FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.transfer_processing_controls TO service_role;

ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS pending_reason TEXT,
  ADD COLUMN IF NOT EXISTS pending_duration_days INTEGER,
  ADD COLUMN IF NOT EXISTS pending_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pending_review_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pending_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pending_reviewed_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS pending_action_reason TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

ALTER TABLE public.sim_transfers DROP CONSTRAINT IF EXISTS sim_transfers_status_check;
ALTER TABLE public.sim_transfers DROP CONSTRAINT IF EXISTS sim_transfers_transfer_type_check;
ALTER TABLE public.sim_transfers ADD CONSTRAINT sim_transfers_status_check
  CHECK (status IN ('pending','processing','review_required','completed','failed','cancelled','rejected','reversed','sent_to_intermediary','received_by_destination','compliance_review','returned'));
ALTER TABLE public.sim_transfers ADD CONSTRAINT sim_transfers_transfer_type_check
  CHECK (transfer_type IN ('internal','external','international'));

CREATE INDEX IF NOT EXISTS idx_transfer_controls_pending ON public.sim_transfers (status, pending_review_at);

CREATE TABLE IF NOT EXISTS public.transfer_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id UUID NOT NULL REFERENCES public.sim_transfers(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID REFERENCES auth.users(id),
  change_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.transfer_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_status_history FROM anon, authenticated;
GRANT SELECT, INSERT ON public.transfer_status_history TO service_role;

-- Existing completed-transfer protection must still allow administrators to
-- review pending rows, but never modify a completed row directly.
CREATE OR REPLACE FUNCTION public.prevent_completed_transfer_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('completed','reversed') AND OLD.status <> NEW.status THEN
    RAISE EXCEPTION '[SORELO] Completed or reversed transfers cannot be modified directly. Use an auditable reversal.';
  END IF;
  RETURN NEW;
END; $$;

-- Returns the current control record to trusted server-side callers.
CREATE OR REPLACE FUNCTION public.get_transfer_processing_controls()
RETURNS public.transfer_processing_controls
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ SELECT * FROM public.transfer_processing_controls ORDER BY updated_at DESC LIMIT 1 $$;
REVOKE ALL ON FUNCTION public.get_transfer_processing_controls() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_transfer_processing_controls() TO service_role;

-- Replace the current internal RPC with pending-aware behavior while keeping
-- its verified PostgREST signature.
CREATE OR REPLACE FUNCTION public.execute_sim_internal_transfer(
  p_idempotency_key TEXT, p_reference TEXT, p_institution_id UUID,
  p_sender_user_id UUID, p_sender_account_id UUID, p_sender_currency TEXT,
  p_debit_amount_minor BIGINT, p_recipient_user_id UUID, p_recipient_account_id UUID,
  p_recipient_name TEXT, p_destination_currency TEXT, p_credit_amount_minor BIGINT,
  p_exchange_rate NUMERIC, p_fee_minor BIGINT, p_total_debit_minor BIGINT,
  p_description TEXT, p_transfer_reference TEXT, p_beneficiary_id UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_transfer_id UUID; v_sender_balance BIGINT; v_recipient_balance BIGINT;
  v_sender RECORD; v_recipient RECORD; v_control RECORD; v_pending BOOLEAN;
BEGIN
  SELECT id INTO v_transfer_id FROM public.sim_transfers WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  SELECT * INTO v_control FROM public.transfer_processing_controls ORDER BY updated_at DESC LIMIT 1;
  v_pending := COALESCE(v_control.enabled, FALSE)
    AND COALESCE(v_control.transfer_scope, 'all') IN ('all','internal');

  SELECT * INTO v_sender FROM public.financial_accounts
    WHERE id = p_sender_account_id AND user_id = p_sender_user_id
      AND currency_code = p_sender_currency AND status IN ('active','pending') FOR UPDATE;
  IF v_sender IS NULL THEN RAISE EXCEPTION 'Sender account is not valid for this transfer.'; END IF;

  SELECT * INTO v_recipient FROM public.financial_accounts WHERE id = p_recipient_account_id FOR UPDATE;
  IF v_recipient IS NULL OR v_recipient.user_id <> p_recipient_user_id
     OR v_recipient.currency_code <> p_destination_currency
     OR v_recipient.status IN ('closed','frozen','suspended') THEN
    RAISE EXCEPTION 'Recipient account is not valid for this transfer.';
  END IF;

  SELECT balance_minor INTO v_sender_balance FROM public.sim_balances
    WHERE financial_account_id = p_sender_account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sender balance not found.'; END IF;
  IF v_sender_balance < p_total_debit_minor THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', v_sender_balance, p_total_debit_minor;
  END IF;

  IF NOT v_pending THEN
    SELECT balance_minor INTO v_recipient_balance FROM public.sim_balances
      WHERE financial_account_id = p_recipient_account_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Recipient balance not found.'; END IF;
  END IF;

  UPDATE public.sim_balances SET balance_minor = balance_minor - p_total_debit_minor, last_updated_at = NOW()
    WHERE financial_account_id = p_sender_account_id;
  IF NOT v_pending THEN
    UPDATE public.sim_balances SET balance_minor = balance_minor + p_credit_amount_minor, last_updated_at = NOW()
      WHERE financial_account_id = p_recipient_account_id;
  END IF;

  INSERT INTO public.sim_transfers (
    idempotency_key, reference, transfer_type, status, institution_id,
    sender_user_id, sender_account_id, sender_currency, debit_amount_minor,
    recipient_name, recipient_account_id, recipient_user_id, destination_currency,
    credit_amount_minor, exchange_rate_minor, fee_minor, total_debit_minor,
    description, transfer_reference, beneficiary_id, is_simulation,
    pending_reason, pending_duration_days, pending_started_at, pending_review_at,
    completed_at
  ) VALUES (
    p_idempotency_key, p_reference, 'internal', CASE WHEN v_pending THEN 'pending' ELSE 'completed' END,
    p_institution_id, p_sender_user_id, p_sender_account_id, p_sender_currency,
    p_debit_amount_minor, p_recipient_name, p_recipient_account_id, p_recipient_user_id,
    p_destination_currency, p_credit_amount_minor, p_exchange_rate, p_fee_minor,
    p_total_debit_minor, p_description, p_transfer_reference, p_beneficiary_id, TRUE,
    CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason) END,
    CASE WHEN v_pending THEN v_control.pending_duration_days END,
    CASE WHEN v_pending THEN NOW() END,
    CASE WHEN v_pending THEN NOW() + make_interval(days => v_control.pending_duration_days) END,
    CASE WHEN v_pending THEN NULL ELSE NOW() END
  ) RETURNING id INTO v_transfer_id;

  INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, changed_by, change_reason)
  VALUES (v_transfer_id, NULL, CASE WHEN v_pending THEN 'pending' ELSE 'completed' END,
    p_sender_user_id, CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason) ELSE 'Internal simulated transfer completed' END);
  RETURN v_transfer_id;
END; $$;

-- Replace the current international/external RPC with pending-aware behavior.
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
DECLARE v_transfer_id UUID; v_sender_balance BIGINT; v_sender RECORD; v_control RECORD; v_pending BOOLEAN;
BEGIN
  IF p_transfer_type NOT IN ('external','international') THEN RAISE EXCEPTION 'Invalid external transfer type.'; END IF;
  IF p_total_debit_minor IS NULL OR p_total_debit_minor <= 0 THEN RAISE EXCEPTION 'Transfer amount must be positive.'; END IF;
  SELECT id INTO v_transfer_id FROM public.sim_transfers WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  SELECT * INTO v_control FROM public.transfer_processing_controls ORDER BY updated_at DESC LIMIT 1;
  v_pending := COALESCE(v_control.enabled, FALSE)
    AND COALESCE(v_control.transfer_scope, 'all') IN ('all', p_transfer_type);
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
    pending_duration_days, pending_started_at, pending_review_at, processed_at, completed_at
  ) VALUES (
    p_idempotency_key, p_reference, p_transfer_type, CASE WHEN v_pending THEN 'pending' ELSE 'sent_to_intermediary' END,
    p_institution_id, p_sender_user_id, p_sender_account_id, p_sender_currency, p_debit_amount_minor,
    p_recipient_name, p_recipient_account_number, p_recipient_bank_name, p_recipient_country,
    p_recipient_iban, p_recipient_bic, p_recipient_routing_code, p_recipient_bank_address,
    p_recipient_bank_country, p_beneficiary_id, p_destination_currency, p_credit_amount_minor,
    p_exchange_rate, p_fx_provider, p_fx_retrieved_at, p_fee_minor, p_total_debit_minor,
    p_description, p_transfer_reference, TRUE, p_estimated_processing,
    COALESCE(p_bank_identification_status, 'not_requested'), p_bank_identification_source,
    COALESCE(p_bank_identification_metadata, '{}'::jsonb), CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason) END,
    CASE WHEN v_pending THEN v_control.pending_duration_days END, CASE WHEN v_pending THEN NOW() END,
    CASE WHEN v_pending THEN NOW() + make_interval(days => v_control.pending_duration_days) END,
    CASE WHEN v_pending THEN NULL ELSE NOW() END, NULL
  ) RETURNING id INTO v_transfer_id;
  INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, changed_by, change_reason)
  VALUES (v_transfer_id, NULL, CASE WHEN v_pending THEN 'pending' ELSE 'sent_to_intermediary' END,
    p_sender_user_id, CASE WHEN v_pending THEN COALESCE(v_control.customer_facing_reason, v_control.customer_reason) ELSE 'Simulated external bank instruction submitted' END);
  RETURN v_transfer_id;
END; $$;

REVOKE ALL ON FUNCTION public.execute_sim_internal_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,UUID,UUID,TEXT,TEXT,BIGINT,NUMERIC,BIGINT,BIGINT,TEXT,TEXT,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sim_internal_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,UUID,UUID,TEXT,TEXT,BIGINT,NUMERIC,BIGINT,BIGINT,TEXT,TEXT,UUID) TO service_role;
REVOKE ALL ON FUNCTION public.execute_sim_international_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT,NUMERIC,TEXT,TIMESTAMPTZ,BIGINT,BIGINT,TEXT,TEXT,UUID,TEXT,TEXT,JSONB,TEXT,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sim_international_transfer(TEXT,TEXT,UUID,UUID,UUID,TEXT,BIGINT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT,NUMERIC,TEXT,TIMESTAMPTZ,BIGINT,BIGINT,TEXT,TEXT,UUID,TEXT,TEXT,JSONB,TEXT,TEXT) TO service_role;

-- Atomic admin review. A rejection/cancellation refunds the original debit;
-- completion never debits again and credits an internal recipient once.
CREATE OR REPLACE FUNCTION public.review_pending_sim_transfer(
  p_transfer_id UUID, p_actor_id UUID, p_new_status TEXT, p_reason TEXT
)
RETURNS public.sim_transfers LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_transfer public.sim_transfers; v_recipient_balance BIGINT;
BEGIN
  IF p_new_status NOT IN ('completed','rejected','cancelled') THEN RAISE EXCEPTION 'Invalid pending review status.'; END IF;
  IF NULLIF(trim(p_reason), '') IS NULL THEN RAISE EXCEPTION 'A review reason is required.'; END IF;
  SELECT * INTO v_transfer FROM public.sim_transfers WHERE id = p_transfer_id FOR UPDATE;
  IF v_transfer IS NULL THEN RAISE EXCEPTION 'Transfer not found.'; END IF;
  IF v_transfer.status NOT IN ('pending','review_required') THEN RAISE EXCEPTION 'Only pending transfers can be reviewed. Current status: %', v_transfer.status; END IF;

  IF p_new_status = 'completed' AND v_transfer.transfer_type = 'internal' THEN
    SELECT balance_minor INTO v_recipient_balance FROM public.sim_balances WHERE financial_account_id = v_transfer.recipient_account_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Recipient balance not found.'; END IF;
    UPDATE public.sim_balances SET balance_minor = balance_minor + v_transfer.credit_amount_minor, last_updated_at = NOW()
      WHERE financial_account_id = v_transfer.recipient_account_id;
  ELSIF p_new_status IN ('rejected','cancelled') THEN
    UPDATE public.sim_balances SET balance_minor = balance_minor + v_transfer.total_debit_minor, last_updated_at = NOW()
      WHERE financial_account_id = v_transfer.sender_account_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sender balance not found during refund.'; END IF;
  END IF;

  UPDATE public.sim_transfers SET status = p_new_status,
    pending_reviewed_at = NOW(), pending_reviewed_by = p_actor_id,
    pending_action_reason = trim(p_reason), rejection_reason = CASE WHEN p_new_status = 'rejected' THEN trim(p_reason) ELSE rejection_reason END,
    processed_at = CASE WHEN p_new_status = 'completed' THEN NOW() ELSE processed_at END,
    completed_at = CASE WHEN p_new_status = 'completed' THEN NOW() ELSE NULL END,
    cancelled_at = CASE WHEN p_new_status = 'cancelled' THEN NOW() ELSE cancelled_at END
    WHERE id = p_transfer_id RETURNING * INTO v_transfer;
  INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, changed_by, change_reason)
    VALUES (p_transfer_id, 'pending', p_new_status, p_actor_id, trim(p_reason));
  INSERT INTO public.notifications(user_id, category, title, body)
    VALUES (v_transfer.sender_user_id, 'transaction', 'Transfer status updated',
      format('%s is now %s. %s', v_transfer.reference, upper(replace(p_new_status, '_', ' ')), trim(p_reason)));
  RETURN v_transfer;
END; $$;
REVOKE ALL ON FUNCTION public.review_pending_sim_transfer(UUID,UUID,TEXT,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_pending_sim_transfer(UUID,UUID,TEXT,TEXT) TO service_role;

-- Mark overdue rows for administrator review. This never completes a transfer.
CREATE OR REPLACE FUNCTION public.mark_expired_pending_transfers()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count INTEGER := 0; v_transfer RECORD;
BEGIN
  FOR v_transfer IN
    SELECT id, reference, sender_user_id FROM public.sim_transfers
    WHERE status = 'pending' AND pending_review_at IS NOT NULL AND pending_review_at <= NOW()
    FOR UPDATE
  LOOP
    UPDATE public.sim_transfers SET status = 'review_required'
      WHERE id = v_transfer.id AND status = 'pending';
    IF FOUND THEN
      v_count := v_count + 1;
      INSERT INTO public.transfer_status_history(transfer_id, previous_status, new_status, change_reason)
        VALUES (v_transfer.id, 'pending', 'review_required', 'Pending review date elapsed; administrator action required');
      INSERT INTO public.notifications(user_id, category, title, body)
        SELECT im.user_id, 'transaction', 'Pending transfer needs review',
          format('%s has passed its expected review date and requires administrator action.', v_transfer.reference)
        FROM public.institution_members im
        WHERE im.status = 'active' AND im.role IN ('super_admin', 'admin', 'operations');
    END IF;
  END LOOP;
  RETURN v_count;
END; $$;
REVOKE ALL ON FUNCTION public.mark_expired_pending_transfers() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.mark_expired_pending_transfers() TO service_role;

NOTIFY pgrst, 'reload schema';
