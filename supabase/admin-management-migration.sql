-- SORELO Admin Management and Atomic Balance Adjustment migration
-- Run in Supabase SQL Editor after existing migrations.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'institution_role') THEN
    ALTER TYPE public.institution_role ADD VALUE IF NOT EXISTS 'super_admin';
  END IF;
END $$;

ALTER TABLE public.balance_adjustments
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS posted_by UUID REFERENCES auth.users(id);

CREATE UNIQUE INDEX IF NOT EXISTS balance_adjustments_idempotency_unique
  ON public.balance_adjustments(idempotency_key)
  WHERE idempotency_key IS NOT NULL;
GRANT SELECT ON TABLE public.balance_adjustments TO service_role;
GRANT SELECT ON TABLE public.transaction_references TO service_role;

CREATE TABLE IF NOT EXISTS public.admin_role_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  acting_user_id UUID NOT NULL REFERENCES auth.users(id),
  affected_user_id UUID NOT NULL REFERENCES auth.users(id),
  previous_role TEXT,
  new_role TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('promote','revoke','change')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.admin_role_audit ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_admin_role_audit_affected ON public.admin_role_audit(affected_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_sorelo_admin_role(
  p_actor_id UUID,
  p_actor_authorized BOOLEAN,
  p_target_user_id UUID,
  p_new_role TEXT,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_inst UUID;
  v_previous TEXT;
  v_action TEXT;
  v_member_id UUID;
  v_actor_role TEXT;
  v_super_admin_count INTEGER;
BEGIN
  IF NOT COALESCE(p_actor_authorized, FALSE) THEN
    RAISE EXCEPTION 'Only a verified super administrator may change administrator roles.';
  END IF;
  IF p_actor_id IS NULL OR p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'Actor and target users are required.';
  END IF;
  IF p_actor_id = p_target_user_id THEN
    RAISE EXCEPTION 'A super administrator cannot change their own role.';
  END IF;
  IF p_new_role NOT IN ('customer','operations','approver','compliance','admin','super_admin') THEN
    RAISE EXCEPTION 'Invalid administrator role.';
  END IF;

  SELECT id INTO v_inst FROM public.institutions ORDER BY created_at ASC LIMIT 1;
  IF v_inst IS NULL THEN
    RAISE EXCEPTION 'No institution is configured.';
  END IF;

  SELECT role::TEXT INTO v_actor_role
  FROM public.institution_members
  WHERE institution_id = v_inst AND user_id = p_actor_id AND status = 'active';
  IF v_actor_role IS DISTINCT FROM 'super_admin' AND NOT COALESCE(p_actor_authorized, FALSE) THEN
    RAISE EXCEPTION 'Only a verified super administrator may change administrator roles.';
  END IF;

  SELECT role::TEXT, id INTO v_previous, v_member_id
  FROM public.institution_members
  WHERE institution_id = v_inst AND user_id = p_target_user_id;

  IF p_new_role = 'customer' THEN
    IF v_previous = 'super_admin' THEN
      SELECT COUNT(*) INTO v_super_admin_count
      FROM public.institution_members
      WHERE institution_id = v_inst AND role = 'super_admin' AND status = 'active';
      IF v_super_admin_count <= 1 THEN
        RAISE EXCEPTION 'The last super administrator cannot be demoted.';
      END IF;
    END IF;
    IF v_member_id IS NOT NULL THEN
      UPDATE public.institution_members SET role = 'customer', status = 'removed', updated_at = NOW()
      WHERE id = v_member_id;
    END IF;
    v_action := 'revoke';
  ELSE
    IF v_previous = 'super_admin' AND p_new_role <> 'super_admin' THEN
      SELECT COUNT(*) INTO v_super_admin_count
      FROM public.institution_members
      WHERE institution_id = v_inst AND role = 'super_admin' AND status = 'active';
      IF v_super_admin_count <= 1 THEN
        RAISE EXCEPTION 'The last super administrator cannot be demoted.';
      END IF;
    END IF;
    INSERT INTO public.institution_members (institution_id, user_id, role, status)
    VALUES (v_inst, p_target_user_id, p_new_role::public.institution_role, 'active')
    ON CONFLICT (institution_id, user_id)
    DO UPDATE SET role = EXCLUDED.role, status = 'active', updated_at = NOW()
    RETURNING id INTO v_member_id;
    v_action := CASE WHEN v_previous IS NULL OR v_previous = 'customer' THEN 'promote' ELSE 'change' END;
  END IF;

  INSERT INTO public.admin_role_audit
    (acting_user_id, affected_user_id, previous_role, new_role, action, reason)
  VALUES (p_actor_id, p_target_user_id, v_previous, p_new_role, v_action, NULLIF(p_reason,''));

  RETURN jsonb_build_object('success', true, 'affectedUserId', p_target_user_id,
    'previousRole', v_previous, 'newRole', p_new_role, 'action', v_action);
END;
$$;

REVOKE ALL ON FUNCTION public.set_sorelo_admin_role(UUID, BOOLEAN, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_sorelo_admin_role(UUID, BOOLEAN, UUID, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.execute_admin_balance_adjustment(
  p_idempotency_key TEXT,
  p_actor_id UUID,
  p_actor_authorized BOOLEAN,
  p_financial_account_id UUID,
  p_operation TEXT,
  p_amount_minor BIGINT,
  p_currency_code TEXT,
  p_reason TEXT,
  p_admin_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing UUID;
  v_existing_ref TEXT;
  v_account RECORD;
  v_balance BIGINT;
  v_new_balance BIGINT;
  v_inst UUID;
  v_control_ledger UUID;
  v_customer_ledger UUID;
  v_journal UUID;
  v_adjustment UUID;
  v_journal_ref TEXT;
  v_adj_ref TEXT;
  v_tx_ref TEXT;
  v_duplicate JSONB;
BEGIN
  IF NOT COALESCE(p_actor_authorized, FALSE) THEN
    RAISE EXCEPTION 'Unauthorized balance adjustment.';
  END IF;
  IF NULLIF(TRIM(p_idempotency_key), '') IS NULL THEN RAISE EXCEPTION 'Idempotency key required.'; END IF;
  IF p_operation NOT IN ('credit','debit') THEN RAISE EXCEPTION 'Operation must be credit or debit.'; END IF;
  IF p_amount_minor IS NULL OR p_amount_minor <= 0 THEN RAISE EXCEPTION 'Amount must be a positive integer.'; END IF;
  IF NULLIF(TRIM(p_reason),'') IS NULL THEN RAISE EXCEPTION 'A mandatory reason is required.'; END IF;

  SELECT id, reference INTO v_existing, v_existing_ref
  FROM public.balance_adjustments WHERE idempotency_key = p_idempotency_key;
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('duplicate', true, 'adjustmentId', v_existing,
      'reference', v_existing_ref, 'status', 'posted');
  END IF;

  SELECT * INTO v_account FROM public.financial_accounts WHERE id = p_financial_account_id;
  IF v_account IS NULL THEN RAISE EXCEPTION 'Financial account not found.'; END IF;
  IF v_account.currency_code <> p_currency_code THEN RAISE EXCEPTION 'Currency does not match the account.'; END IF;
  IF v_account.status IN ('closed','frozen') THEN RAISE EXCEPTION 'Account cannot accept balance adjustments.'; END IF;

  v_inst := v_account.institution_id;
  IF v_inst IS NULL THEN
    SELECT id INTO v_inst FROM public.institutions ORDER BY created_at ASC LIMIT 1;
  END IF;
  IF v_inst IS NULL THEN RAISE EXCEPTION 'No institution is configured.'; END IF;

  SELECT balance_minor INTO v_balance FROM public.sim_balances
  WHERE financial_account_id = p_financial_account_id FOR UPDATE;
  v_balance := COALESCE(v_balance, 0);

  IF p_operation = 'debit' AND v_balance < p_amount_minor THEN
    RAISE EXCEPTION 'Insufficient available balance.';
  END IF;
  v_new_balance := CASE WHEN p_operation = 'credit' THEN v_balance + p_amount_minor ELSE v_balance - p_amount_minor END;

  INSERT INTO public.sim_balances
    (financial_account_id, user_id, currency_code, balance_minor, is_simulation, last_updated_at, updated_by)
  VALUES (p_financial_account_id, v_account.user_id, p_currency_code, v_new_balance, TRUE, NOW(), p_actor_id)
  ON CONFLICT (financial_account_id)
  DO UPDATE SET balance_minor = v_new_balance, currency_code = p_currency_code,
    last_updated_at = NOW(), updated_by = p_actor_id;

  INSERT INTO public.ledger_accounts
    (institution_id, account_code, account_name, account_type, currency_code, is_control, is_active)
  VALUES (v_inst, 'ADMIN-ADJUSTMENT', 'Administrative Adjustment Control', 'equity', p_currency_code, TRUE, TRUE)
  ON CONFLICT (institution_id, account_code, currency_code) DO NOTHING;

  SELECT id INTO v_control_ledger FROM public.ledger_accounts
  WHERE institution_id = v_inst AND account_code = 'ADMIN-ADJUSTMENT' AND currency_code = p_currency_code;

  INSERT INTO public.ledger_accounts
    (institution_id, financial_account_id, account_code, account_name, account_type, currency_code, is_control, is_active)
  VALUES (v_inst, p_financial_account_id,
    'CUSTOMER-' || REPLACE(p_financial_account_id::TEXT, '-', ''),
    COALESCE(v_account.account_holder, v_account.account_number, 'Customer account'),
    'liability', p_currency_code, FALSE, TRUE)
  ON CONFLICT (institution_id, account_code, currency_code) DO NOTHING;

  SELECT id INTO v_customer_ledger FROM public.ledger_accounts
  WHERE institution_id = v_inst
    AND account_code = 'CUSTOMER-' || REPLACE(p_financial_account_id::TEXT, '-', '')
    AND currency_code = p_currency_code;

  v_journal_ref := 'JNL-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 8);
  v_adj_ref := 'ADJ-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 8);
  v_tx_ref := 'ADJ-TX-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(gen_random_uuid()::TEXT, 1, 8);

  INSERT INTO public.journal_entries
    (institution_id, reference, description, currency_code, status, entry_type, posted_at, posted_by, created_by, metadata)
  VALUES (v_inst, v_journal_ref, 'Administrative balance ' || p_operation || ': ' || p_reason,
    p_currency_code, 'posted', 'system', NOW(), p_actor_id, p_actor_id,
    jsonb_build_object('adjustmentReference', v_adj_ref, 'adminReference', p_admin_reference,
      'financialAccountId', p_financial_account_id, 'idempotencyKey', p_idempotency_key))
  RETURNING id INTO v_journal;

  INSERT INTO public.journal_postings
    (journal_entry_id, ledger_account_id, financial_account_id, entry_side, amount_minor, currency_code, description)
  VALUES
    (v_journal, CASE WHEN p_operation='credit' THEN v_control_ledger ELSE v_customer_ledger END,
      CASE WHEN p_operation='debit' THEN p_financial_account_id ELSE NULL END,
      'debit', p_amount_minor, p_currency_code, 'Administrative adjustment control'),
    (v_journal, CASE WHEN p_operation='credit' THEN v_customer_ledger ELSE v_control_ledger END,
      CASE WHEN p_operation='credit' THEN p_financial_account_id ELSE NULL END,
      'credit', p_amount_minor, p_currency_code, p_reason);

  INSERT INTO public.balance_adjustments
    (institution_id, financial_account_id, reference, operation, amount_minor, currency_code, reason,
     status, journal_entry_id, requested_by, approved_by, approved_at, posted_at,
     idempotency_key, posted_by, metadata)
  VALUES
    (v_inst, p_financial_account_id, v_adj_ref, p_operation, p_amount_minor, p_currency_code, p_reason,
     'posted', v_journal, p_actor_id, NULL, NULL, NOW(),
     p_idempotency_key, p_actor_id,
     jsonb_build_object('prevBalance', v_balance, 'newBalance', v_new_balance,
       'adminReference', p_admin_reference, 'journalReference', v_journal_ref))
  RETURNING id INTO v_adjustment;

  INSERT INTO public.transaction_references
    (institution_id, idempotency_key, reference, transaction_type, status,
     currency_code, amount_minor, source_account_id, journal_entry_id, initiated_by,
     posted_at, processed_at, metadata)
  VALUES
    (v_inst, 'balance-adjustment-' || p_idempotency_key, v_tx_ref, 'adjustment', 'posted',
     p_currency_code, p_amount_minor, p_financial_account_id, v_journal, v_account.user_id,
     NOW(), NOW(), jsonb_build_object('adjustmentId', v_adjustment,
       'adjustmentReference', v_adj_ref, 'operation', p_operation,
       'reason', p_reason, 'adminReference', p_admin_reference, 'administratorId', p_actor_id,
       'previousBalance', v_balance, 'newBalance', v_new_balance));

  INSERT INTO public.notifications (user_id, category, title, body, read)
  VALUES (v_account.user_id, 'account',
    CASE WHEN p_operation='credit' THEN 'Account Credited' ELSE 'Account Debited' END,
    p_currency_code || ' ' || (p_amount_minor/100)::TEXT || ' administrative ' || p_operation || '. Ref: ' || v_adj_ref || '. ' || p_reason,
    FALSE);

  INSERT INTO public.audit_logs
    (institution_id, event_type, entity_type, entity_id, actor_id, actor_role, source,
     description, before_state, after_state, metadata)
  VALUES
    (v_inst, 'balance_adjustment.posted', 'balance_adjustment', v_adjustment,
     p_actor_id, 'admin', 'admin',
     'Administrative ' || p_operation || ' of ' || p_amount_minor || ' ' || p_currency_code ||
       ' for account ' || COALESCE(v_account.account_number, p_financial_account_id::TEXT),
     jsonb_build_object('balance', v_balance),
     jsonb_build_object('balance', v_new_balance, 'reference', v_adj_ref, 'journalReference', v_journal_ref),
     jsonb_build_object('reason', p_reason, 'adminReference', p_admin_reference, 'idempotencyKey', p_idempotency_key));

  RETURN jsonb_build_object('duplicate', false, 'adjustmentId', v_adjustment,
    'reference', v_adj_ref, 'journalReference', v_journal_ref, 'transactionReference', v_tx_ref,
    'previousBalance', v_balance, 'newBalance', v_new_balance, 'status', 'posted');
EXCEPTION
  WHEN unique_violation THEN
    SELECT jsonb_build_object('duplicate', true, 'adjustmentId', id, 'reference', reference, 'status', status)
      INTO v_duplicate
    FROM public.balance_adjustments
    WHERE idempotency_key = p_idempotency_key;
    IF v_duplicate IS NOT NULL THEN
      RETURN v_duplicate;
    END IF;
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.execute_admin_balance_adjustment(TEXT, UUID, BOOLEAN, UUID, TEXT, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_admin_balance_adjustment(TEXT, UUID, BOOLEAN, UUID, TEXT, BIGINT, TEXT, TEXT, TEXT) TO service_role;

GRANT SELECT, INSERT ON TABLE public.admin_role_audit TO service_role;
