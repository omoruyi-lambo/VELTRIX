-- SORELO internal transfer RPC compatibility fix.
-- The application sends p_exchange_rate; replace the older pre-multi-currency
-- function signature so PostgREST can resolve the named RPC arguments.

ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS fx_provider TEXT,
  ADD COLUMN IF NOT EXISTS fx_retrieved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS fx_rate_published_at TIMESTAMPTZ;

-- The server persists the immutable FX snapshot immediately after the atomic RPC.
GRANT UPDATE (fx_provider, fx_retrieved_at, fx_rate_published_at)
  ON TABLE public.sim_transfers TO service_role;

DROP FUNCTION IF EXISTS public.execute_sim_internal_transfer(
  TEXT, TEXT, UUID, UUID, UUID, TEXT, BIGINT, UUID, UUID, TEXT,
  TEXT, BIGINT, BIGINT, BIGINT, TEXT, TEXT, UUID
);

CREATE OR REPLACE FUNCTION public.execute_sim_internal_transfer(
  p_idempotency_key TEXT,
  p_reference TEXT,
  p_institution_id UUID,
  p_sender_user_id UUID,
  p_sender_account_id UUID,
  p_sender_currency TEXT,
  p_debit_amount_minor BIGINT,
  p_recipient_user_id UUID,
  p_recipient_account_id UUID,
  p_recipient_name TEXT,
  p_destination_currency TEXT,
  p_credit_amount_minor BIGINT,
  p_exchange_rate NUMERIC,
  p_fee_minor BIGINT,
  p_total_debit_minor BIGINT,
  p_description TEXT,
  p_transfer_reference TEXT,
  p_beneficiary_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_transfer_id UUID;
  v_sender_balance BIGINT;
  v_recipient_balance BIGINT;
  v_sender RECORD;
  v_recipient RECORD;
BEGIN
  SELECT id INTO v_transfer_id
  FROM public.sim_transfers
  WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  SELECT * INTO v_sender
  FROM public.financial_accounts
  WHERE id = p_sender_account_id
    AND user_id = p_sender_user_id
  FOR UPDATE;
  IF v_sender IS NULL
     OR v_sender.currency_code <> p_sender_currency
     OR v_sender.status NOT IN ('active', 'pending') THEN
    RAISE EXCEPTION 'Sender account is not valid for this transfer.';
  END IF;

  SELECT * INTO v_recipient
  FROM public.financial_accounts
  WHERE id = p_recipient_account_id
  FOR UPDATE;
  IF v_recipient IS NULL THEN RAISE EXCEPTION 'Recipient account was not found.'; END IF;
  IF v_recipient.user_id <> p_recipient_user_id THEN RAISE EXCEPTION 'Recipient account ownership could not be verified.'; END IF;
  IF v_recipient.currency_code <> p_destination_currency THEN
    RAISE EXCEPTION 'Recipient account accepts %, not %.', v_recipient.currency_code, p_destination_currency;
  END IF;
  IF v_recipient.status IN ('closed', 'frozen', 'suspended') THEN
    RAISE EXCEPTION 'Recipient account cannot receive transfers in its current status.';
  END IF;

  SELECT balance_minor INTO v_sender_balance
  FROM public.sim_balances
  WHERE financial_account_id = p_sender_account_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sender balance not found.'; END IF;
  IF v_sender_balance < p_total_debit_minor THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', v_sender_balance, p_total_debit_minor;
  END IF;

  SELECT balance_minor INTO v_recipient_balance
  FROM public.sim_balances
  WHERE financial_account_id = p_recipient_account_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recipient balance not found.'; END IF;

  UPDATE public.sim_balances
  SET balance_minor = balance_minor - p_total_debit_minor, last_updated_at = NOW()
  WHERE financial_account_id = p_sender_account_id;
  UPDATE public.sim_balances
  SET balance_minor = balance_minor + p_credit_amount_minor, last_updated_at = NOW()
  WHERE financial_account_id = p_recipient_account_id;

  INSERT INTO public.sim_transfers (
    idempotency_key, reference, transfer_type, status, institution_id,
    sender_user_id, sender_account_id, sender_currency, debit_amount_minor,
    recipient_name, recipient_account_id, recipient_user_id,
    destination_currency, credit_amount_minor, exchange_rate_minor,
    fee_minor, total_debit_minor, description, transfer_reference,
    beneficiary_id, is_simulation, completed_at
  ) VALUES (
    p_idempotency_key, p_reference, 'internal', 'completed', p_institution_id,
    p_sender_user_id, p_sender_account_id, p_sender_currency, p_debit_amount_minor,
    p_recipient_name, p_recipient_account_id, p_recipient_user_id,
    p_destination_currency, p_credit_amount_minor, p_exchange_rate,
    p_fee_minor, p_total_debit_minor, p_description, p_transfer_reference,
    p_beneficiary_id, TRUE, NOW()
  ) RETURNING id INTO v_transfer_id;

  RETURN v_transfer_id;
END;
$$;

REVOKE ALL ON FUNCTION public.execute_sim_internal_transfer(
  TEXT, TEXT, UUID, UUID, UUID, TEXT, BIGINT, UUID, UUID, TEXT,
  TEXT, BIGINT, NUMERIC, BIGINT, BIGINT, TEXT, TEXT, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sim_internal_transfer(
  TEXT, TEXT, UUID, UUID, UUID, TEXT, BIGINT, UUID, UUID, TEXT,
  TEXT, BIGINT, NUMERIC, BIGINT, BIGINT, TEXT, TEXT, UUID
) TO service_role;

NOTIFY pgrst, 'reload schema';
