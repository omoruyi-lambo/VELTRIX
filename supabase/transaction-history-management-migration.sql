-- SORELO Admin Transaction History Management migration
-- Run in the Supabase SQL editor after the existing migrations.
--
-- Purpose:
--   Let an authorised administrator hide a customer's transaction history from
--   that customer's history views.
--
-- IMPORTANT:
--   No financial record is deleted, changed or moved.
--   sim_transfers, balance_adjustments, journal_entries, journal_postings,
--   transaction_receipts, notifications and audit_logs stay exactly as they are.
--   Balances (sim_balances) are never read for update and never changed here.
--   Visibility is stored per customer, so hiding a transfer between two
--   SORELO customers never hides it from the other customer.

-- ---------------------------------------------------------------------------
-- 1. Per-customer history visibility records
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_history_hidden_records (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  record_type      TEXT NOT NULL CHECK (record_type IN ('transfer','adjustment')),
  record_id        UUID NOT NULL,
  hidden_by        UUID NOT NULL REFERENCES auth.users(id),
  hidden_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reason           TEXT,
  UNIQUE (customer_user_id, record_type, record_id)
);

ALTER TABLE public.customer_history_hidden_records ENABLE ROW LEVEL SECURITY;

-- No policies are created on purpose: customers must never read or write
-- visibility records. Only the server-side service role can use this table.
REVOKE ALL ON TABLE public.customer_history_hidden_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.customer_history_hidden_records TO service_role;

CREATE INDEX IF NOT EXISTS idx_customer_history_hidden_customer
  ON public.customer_history_hidden_records(customer_user_id, record_type);

-- ---------------------------------------------------------------------------
-- 2. Immutable administrative audit log for history operations
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_transaction_history_audit (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id      UUID NOT NULL REFERENCES auth.users(id),
  customer_user_id   UUID NOT NULL REFERENCES auth.users(id),
  customer_email     TEXT,
  operation          TEXT NOT NULL CHECK (operation IN ('clear_customer_transaction_history')),
  transfers_hidden   INTEGER NOT NULL DEFAULT 0,
  adjustments_hidden INTEGER NOT NULL DEFAULT 0,
  records_hidden     INTEGER NOT NULL DEFAULT 0,
  reason             TEXT,
  metadata           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_transaction_history_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_transaction_history_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.admin_transaction_history_audit TO service_role;

CREATE INDEX IF NOT EXISTS idx_admin_transaction_history_audit_customer
  ON public.admin_transaction_history_audit(customer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_transaction_history_audit_admin
  ON public.admin_transaction_history_audit(admin_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_admin_transaction_history_audit_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Administrative transaction history audit records are immutable.';
END;
$$;

DROP TRIGGER IF EXISTS admin_transaction_history_audit_immutable ON public.admin_transaction_history_audit;
CREATE TRIGGER admin_transaction_history_audit_immutable
  BEFORE UPDATE OR DELETE ON public.admin_transaction_history_audit
  FOR EACH ROW EXECUTE FUNCTION public.prevent_admin_transaction_history_audit_change();

-- ---------------------------------------------------------------------------
-- 3. Atomic, authorised clear-history operation
--    Hides records only. Never deletes and never touches balances.
--    Repeated calls are safe (ON CONFLICT DO NOTHING).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.clear_customer_transaction_history(
  p_actor_id        UUID,
  p_actor_authorized BOOLEAN,
  p_customer_id     UUID,
  p_reason          TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_transfer_count    INTEGER := 0;
  v_adjustment_count  INTEGER := 0;
  v_new_transfers     INTEGER := 0;
  v_new_adjustments   INTEGER := 0;
  v_customer_email    TEXT;
  v_audit_id          UUID;
BEGIN
  -- Server-side authorisation. The API route only passes TRUE after it has
  -- verified an authenticated administrator with the required role.
  IF NOT COALESCE(p_actor_authorized, FALSE) THEN
    RAISE EXCEPTION 'Only an authorised administrator may clear customer transaction history.';
  END IF;

  IF p_actor_id IS NULL OR p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Administrator and customer identifiers are required.';
  END IF;

  IF p_actor_id = p_customer_id THEN
    RAISE EXCEPTION 'An administrator cannot clear their own customer transaction history.';
  END IF;

  SELECT email INTO v_customer_email FROM auth.users WHERE id = p_customer_id;
  IF v_customer_email IS NULL THEN
    RAISE EXCEPTION 'Customer not found.';
  END IF;

  -- Transfers where the customer is the sender or an internal recipient.
  -- One row per customer keeps other customers' histories unchanged.
  INSERT INTO public.customer_history_hidden_records
    (customer_user_id, record_type, record_id, hidden_by, reason)
  SELECT p_customer_id, 'transfer', t.id, p_actor_id, NULLIF(p_reason, '')
  FROM public.sim_transfers t
  WHERE t.sender_user_id = p_customer_id OR t.recipient_user_id = p_customer_id
  ON CONFLICT (customer_user_id, record_type, record_id) DO NOTHING;
  GET DIAGNOSTICS v_new_transfers = ROW_COUNT;

  -- Posted balance adjustments shown in customer history for the customer's accounts.
  INSERT INTO public.customer_history_hidden_records
    (customer_user_id, record_type, record_id, hidden_by, reason)
  SELECT p_customer_id, 'adjustment', a.id, p_actor_id, NULLIF(p_reason, '')
  FROM public.balance_adjustments a
  JOIN public.financial_accounts f ON f.id = a.financial_account_id
  WHERE f.user_id = p_customer_id
  ON CONFLICT (customer_user_id, record_type, record_id) DO NOTHING;
  GET DIAGNOSTICS v_new_adjustments = ROW_COUNT;

  SELECT COUNT(*) INTO v_transfer_count
  FROM public.customer_history_hidden_records
  WHERE customer_user_id = p_customer_id AND record_type = 'transfer';

  SELECT COUNT(*) INTO v_adjustment_count
  FROM public.customer_history_hidden_records
  WHERE customer_user_id = p_customer_id AND record_type = 'adjustment';

  INSERT INTO public.admin_transaction_history_audit
    (admin_user_id, customer_user_id, customer_email, operation,
     transfers_hidden, adjustments_hidden, records_hidden, reason, metadata)
  VALUES
    (p_actor_id, p_customer_id, v_customer_email, 'clear_customer_transaction_history',
     v_new_transfers, v_new_adjustments, v_new_transfers + v_new_adjustments,
     NULLIF(p_reason, ''),
     jsonb_build_object(
       'totalTransfersHidden', v_transfer_count,
       'totalAdjustmentsHidden', v_adjustment_count,
       'balancesChanged', false,
       'financialRecordsDeleted', false
     ))
  RETURNING id INTO v_audit_id;

  RETURN jsonb_build_object(
    'success', true,
    'auditId', v_audit_id,
    'customerId', p_customer_id,
    'customerEmail', v_customer_email,
    'newlyHidden', v_new_transfers + v_new_adjustments,
    'newTransfersHidden', v_new_transfers,
    'newAdjustmentsHidden', v_new_adjustments,
    'transfersHidden', v_transfer_count,
    'adjustmentsHidden', v_adjustment_count);
END;
$$;

REVOKE ALL ON FUNCTION public.clear_customer_transaction_history(UUID, BOOLEAN, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clear_customer_transaction_history(UUID, BOOLEAN, UUID, TEXT) TO service_role;

-- Customers must not be able to call the operation themselves.
-- The function is SECURITY DEFINER but no execute grant is given to
-- anon or authenticated roles, so a direct RPC call is rejected.
