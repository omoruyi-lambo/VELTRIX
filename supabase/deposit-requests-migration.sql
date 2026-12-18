-- SORELO customer deposit requests.
-- Deposits are requests until an authorized administrator approves them.

CREATE TABLE IF NOT EXISTS public.deposit_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  financial_account_id UUID NOT NULL REFERENCES public.financial_accounts(id),
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code TEXT NOT NULL REFERENCES public.supported_currencies(code),
  funding_method TEXT NOT NULL CHECK (funding_method IN ('bank_transfer','admin_assisted','paystack','flutterwave')),
  payment_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id),
  rejection_reason TEXT,
  transaction_reference TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'
);

ALTER TABLE public.deposit_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "deposit_requests_select_own" ON public.deposit_requests
  FOR SELECT USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_status ON public.deposit_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_deposit_requests_user ON public.deposit_requests(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS deposit_requests_payment_reference_unique
  ON public.deposit_requests(user_id, payment_reference)
  WHERE payment_reference IS NOT NULL AND NULLIF(TRIM(payment_reference), '') IS NOT NULL;
GRANT SELECT ON TABLE public.deposit_requests TO service_role;

CREATE OR REPLACE FUNCTION public.approve_deposit_request(
  p_request_id UUID,
  p_reviewer_id UUID,
  p_reviewer_authorized BOOLEAN,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request RECORD;
  v_result JSONB;
BEGIN
  IF NOT COALESCE(p_reviewer_authorized, FALSE) THEN
    RAISE EXCEPTION 'Only an authorized administrator may approve deposits.';
  END IF;

  SELECT * INTO v_request FROM public.deposit_requests
  WHERE id = p_request_id FOR UPDATE;
  IF v_request IS NULL THEN RAISE EXCEPTION 'Deposit request not found.'; END IF;
  IF v_request.status = 'approved' THEN
    RETURN jsonb_build_object('duplicate', true, 'requestId', v_request.id,
      'reference', v_request.reference, 'transactionReference', v_request.transaction_reference,
      'status', v_request.status);
  END IF;
  IF v_request.status <> 'pending' THEN RAISE EXCEPTION 'Only pending deposits can be approved.'; END IF;

  v_result := public.execute_admin_balance_adjustment(
    'deposit-' || v_request.id::TEXT,
    p_reviewer_id,
    TRUE,
    v_request.financial_account_id,
    'credit',
    v_request.amount_minor,
    v_request.currency_code,
    'Approved customer deposit ' || v_request.reference,
    v_request.payment_reference
  );

  UPDATE public.deposit_requests
  SET status = 'approved', reviewed_at = NOW(), reviewed_by = p_reviewer_id,
      transaction_reference = v_result->>'transactionReference',
      metadata = metadata || jsonb_build_object('reviewNote', p_note, 'adjustment', v_result)
  WHERE id = p_request_id;

  INSERT INTO public.audit_logs
    (event_type, entity_type, entity_id, actor_id, actor_role, source, description, after_state, metadata)
  VALUES
    ('deposit_request.approved', 'deposit_request', p_request_id, p_reviewer_id, 'admin', 'admin',
     'Approved simulated customer deposit ' || v_request.reference,
     jsonb_build_object('status', 'approved', 'transactionReference', v_result->>'transactionReference'),
     jsonb_build_object('requestReference', v_request.reference, 'note', p_note));

  RETURN v_result || jsonb_build_object('duplicate', false, 'requestId', p_request_id,
    'depositReference', v_request.reference, 'status', 'approved');
END;
$$;

REVOKE ALL ON FUNCTION public.approve_deposit_request(UUID, UUID, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_deposit_request(UUID, UUID, BOOLEAN, TEXT) TO service_role;
