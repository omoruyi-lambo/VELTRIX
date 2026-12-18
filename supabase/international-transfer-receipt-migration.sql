-- SORELO international transfer and receipt extension
-- Extends existing sim_transfers; no real external banking connection is created.

ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS recipient_routing_code TEXT,
  ADD COLUMN IF NOT EXISTS recipient_bank_address TEXT,
  ADD COLUMN IF NOT EXISTS recipient_bank_country TEXT,
  ADD COLUMN IF NOT EXISTS bank_identification_status TEXT DEFAULT 'not_requested',
  ADD COLUMN IF NOT EXISTS bank_identification_source TEXT,
  ADD COLUMN IF NOT EXISTS bank_identification_metadata JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS fx_provider TEXT,
  ADD COLUMN IF NOT EXISTS fx_retrieved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS estimated_processing TEXT,
  ADD COLUMN IF NOT EXISTS compliance_status TEXT DEFAULT 'not_applicable',
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

ALTER TABLE public.sim_transfers DROP CONSTRAINT IF EXISTS sim_transfers_status_check;
ALTER TABLE public.sim_transfers ADD CONSTRAINT sim_transfers_status_check
  CHECK (status IN ('pending','processing','compliance_review','sent_to_intermediary','received_by_destination','completed','failed','rejected','cancelled','returned','reversed'));

CREATE TABLE IF NOT EXISTS public.transfer_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id UUID NOT NULL REFERENCES public.sim_transfers(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID REFERENCES auth.users(id),
  change_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transfer_status_history_transfer ON public.transfer_status_history(transfer_id, created_at DESC);
ALTER TABLE public.transfer_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transfer_status_history_select_own" ON public.transfer_status_history;
CREATE POLICY "transfer_status_history_select_own" ON public.transfer_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sim_transfers t
      WHERE t.id = transfer_id
        AND (t.sender_user_id = auth.uid() OR t.recipient_user_id = auth.uid())
    )
  );

CREATE TABLE IF NOT EXISTS public.transaction_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id UUID NOT NULL UNIQUE REFERENCES public.sim_transfers(id) ON DELETE CASCADE,
  receipt_reference TEXT NOT NULL UNIQUE,
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transaction_receipts_transfer ON public.transaction_receipts(transfer_id);
ALTER TABLE public.transaction_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "transaction_receipts_select_own" ON public.transaction_receipts;
CREATE POLICY "transaction_receipts_select_own" ON public.transaction_receipts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.sim_transfers t
      WHERE t.id = transfer_id
        AND (t.sender_user_id = auth.uid() OR t.recipient_user_id = auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION public.execute_sim_international_transfer(
  p_idempotency_key TEXT, p_reference TEXT, p_institution_id UUID,
  p_sender_user_id UUID, p_sender_account_id UUID, p_sender_currency TEXT,
  p_debit_amount_minor BIGINT, p_recipient_name TEXT,
  p_recipient_account_number TEXT, p_recipient_bank_name TEXT,
  p_recipient_country TEXT, p_recipient_iban TEXT, p_recipient_bic TEXT,
  p_recipient_routing_code TEXT, p_recipient_bank_address TEXT,
  p_recipient_bank_country TEXT, p_destination_currency TEXT,
  p_credit_amount_minor BIGINT, p_exchange_rate NUMERIC,
  p_fx_provider TEXT, p_fx_retrieved_at TIMESTAMPTZ,
  p_fee_minor BIGINT, p_total_debit_minor BIGINT,
  p_description TEXT, p_transfer_reference TEXT, p_beneficiary_id UUID,
  p_bank_identification_status TEXT, p_bank_identification_source TEXT,
  p_bank_identification_metadata JSONB, p_estimated_processing TEXT
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_transfer_id UUID;
  v_sender_balance BIGINT;
BEGIN
  SELECT id INTO v_transfer_id FROM public.sim_transfers WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  SELECT balance_minor INTO v_sender_balance
  FROM public.sim_balances
  WHERE financial_account_id = p_sender_account_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Sender simulated balance not found.'; END IF;
  IF v_sender_balance < p_total_debit_minor THEN
    RAISE EXCEPTION 'Insufficient simulated balance. Available: %, Required: %', v_sender_balance, p_total_debit_minor;
  END IF;

  UPDATE public.sim_balances
  SET balance_minor = balance_minor - p_total_debit_minor, last_updated_at = NOW()
  WHERE financial_account_id = p_sender_account_id;

  INSERT INTO public.sim_transfers (
    idempotency_key, reference, transfer_type, status, institution_id,
    sender_user_id, sender_account_id, sender_currency, debit_amount_minor,
    recipient_name, recipient_account_number, recipient_bank_name,
    recipient_country, recipient_iban, recipient_bic,
    recipient_routing_code, recipient_bank_address, recipient_bank_country,
    beneficiary_id, destination_currency, credit_amount_minor,
    exchange_rate_minor, fx_provider, fx_retrieved_at, fee_minor, total_debit_minor,
    description, transfer_reference, is_simulation, estimated_processing,
    bank_identification_status, bank_identification_source, bank_identification_metadata,
    processed_at, completed_at
  ) VALUES (
    p_idempotency_key, p_reference, 'international', 'sent_to_intermediary', p_institution_id,
    p_sender_user_id, p_sender_account_id, p_sender_currency, p_debit_amount_minor,
    p_recipient_name, p_recipient_account_number, p_recipient_bank_name,
    p_recipient_country, p_recipient_iban, p_recipient_bic,
    p_recipient_routing_code, p_recipient_bank_address, p_recipient_bank_country,
    p_beneficiary_id, p_destination_currency, p_credit_amount_minor,
    p_exchange_rate, p_fx_provider, p_fx_retrieved_at, p_fee_minor, p_total_debit_minor,
    p_description, p_transfer_reference, TRUE, p_estimated_processing,
    p_bank_identification_status, p_bank_identification_source, p_bank_identification_metadata,
    NOW(), NOW()
  ) RETURNING id INTO v_transfer_id;

  INSERT INTO public.transfer_status_history
    (transfer_id, previous_status, new_status, changed_by, change_reason)
  VALUES (v_transfer_id, NULL, 'sent_to_intermediary', p_sender_user_id, 'External transfer instruction submitted');

  RETURN v_transfer_id;
END;
$$;
