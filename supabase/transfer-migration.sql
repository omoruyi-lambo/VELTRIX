-- =============================================================================
-- VELTRIX — Simulated Transfer System Migration
-- File: supabase/transfer-migration.sql
-- Run AFTER all previous migrations.
--
-- IMPORTANT: This is a SIMULATION ONLY.
-- No real funds are moved. No connection to any external payment provider.
-- All transfers are clearly labelled as simulated in every table and view.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. SIMULATED BALANCES
-- Customer-facing simulated balance for demo purposes.
-- NOT a real bank balance. NOT authoritative for real money.
-- Administrators seed this. Customers cannot edit it directly.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sim_balances (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  financial_account_id UUID NOT NULL UNIQUE REFERENCES public.financial_accounts(id) ON DELETE CASCADE,
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  currency_code        TEXT NOT NULL REFERENCES public.supported_currencies(code),
  balance_minor        BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  is_simulation        BOOLEAN NOT NULL DEFAULT TRUE,
  last_updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by           UUID REFERENCES auth.users(id)
);
ALTER TABLE public.sim_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sim_balances_select_own" ON public.sim_balances
  FOR SELECT USING (auth.uid() = user_id);
-- Customers cannot INSERT, UPDATE or DELETE balance records

COMMENT ON TABLE public.sim_balances IS
  'SIMULATION ONLY. Demonstrates transfer functionality. Not a real bank balance.';

CREATE INDEX IF NOT EXISTS idx_sim_balances_account ON public.sim_balances (financial_account_id);
CREATE INDEX IF NOT EXISTS idx_sim_balances_user ON public.sim_balances (user_id);

-- ---------------------------------------------------------------------------
-- 2. BENEFICIARIES
-- Saved recipients for transfers. Customer-managed, customer-isolated.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.beneficiaries (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname         TEXT NOT NULL,
  recipient_name   TEXT NOT NULL,
  recipient_type   TEXT NOT NULL DEFAULT 'external'
                     CHECK (recipient_type IN ('internal','external')),
  bank_name        TEXT,
  account_number   TEXT,
  sort_code        TEXT,
  iban             TEXT,
  bic              TEXT,
  currency_code    TEXT NOT NULL REFERENCES public.supported_currencies(code),
  country_code     TEXT,
  -- For internal VELTRIX transfers
  veltrix_account_id UUID REFERENCES public.financial_accounts(id),
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  metadata         JSONB NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "beneficiaries_select_own" ON public.beneficiaries
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "beneficiaries_insert_own" ON public.beneficiaries
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "beneficiaries_update_own" ON public.beneficiaries
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "beneficiaries_delete_own" ON public.beneficiaries
  FOR DELETE USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS beneficiaries_updated_at ON public.beneficiaries;
CREATE TRIGGER beneficiaries_updated_at
  BEFORE UPDATE ON public.beneficiaries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_beneficiaries_user ON public.beneficiaries (user_id);

-- ---------------------------------------------------------------------------
-- 3. SIMULATED TRANSFERS
-- Core transfer record. Immutable once posted.
-- Always labelled is_simulation = TRUE.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sim_transfers (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id           UUID REFERENCES public.institutions(id),
  idempotency_key          TEXT NOT NULL UNIQUE,
  reference                TEXT NOT NULL UNIQUE,
  transfer_type            TEXT NOT NULL CHECK (transfer_type IN ('internal','international')),
  status                   TEXT NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending','processing','completed','failed','cancelled','reversed')),

  -- Sender
  sender_user_id           UUID NOT NULL REFERENCES auth.users(id),
  sender_account_id        UUID NOT NULL REFERENCES public.financial_accounts(id),
  sender_currency          TEXT NOT NULL REFERENCES public.supported_currencies(code),
  debit_amount_minor       BIGINT NOT NULL CHECK (debit_amount_minor > 0),

  -- Recipient
  recipient_name           TEXT NOT NULL,
  recipient_account_number TEXT,
  recipient_bank_name      TEXT,
  recipient_country        TEXT,
  recipient_iban           TEXT,
  recipient_bic            TEXT,
  beneficiary_id           UUID REFERENCES public.beneficiaries(id),
  -- For internal transfers
  recipient_account_id     UUID REFERENCES public.financial_accounts(id),
  recipient_user_id        UUID REFERENCES auth.users(id),

  -- FX & fees (all simulated)
  destination_currency     TEXT NOT NULL REFERENCES public.supported_currencies(code),
  credit_amount_minor      BIGINT NOT NULL CHECK (credit_amount_minor > 0),
  exchange_rate_minor      NUMERIC(20,8) NOT NULL DEFAULT 1.0,
  fee_minor                BIGINT NOT NULL DEFAULT 0,
  total_debit_minor        BIGINT NOT NULL CHECK (total_debit_minor > 0),

  -- Description
  description              TEXT,
  transfer_reference       TEXT,

  -- Ledger link
  journal_entry_id         UUID REFERENCES public.journal_entries(id),

  -- Reversal
  reversed_by_id           UUID REFERENCES public.sim_transfers(id),

  -- Admin notes
  admin_note               TEXT,

  -- Simulation flag — ALWAYS TRUE
  is_simulation            BOOLEAN NOT NULL DEFAULT TRUE,

  -- Timestamps
  initiated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at             TIMESTAMPTZ,
  completed_at             TIMESTAMPTZ,
  failed_at                TIMESTAMPTZ,
  cancelled_at             TIMESTAMPTZ,
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.sim_transfers ENABLE ROW LEVEL SECURITY;

-- Customers see only their own transfers (as sender or internal recipient)
CREATE POLICY "sim_transfers_select_own" ON public.sim_transfers
  FOR SELECT USING (
    auth.uid() = sender_user_id OR auth.uid() = recipient_user_id
  );
-- Customers cannot INSERT, UPDATE or DELETE transfer records directly

-- Immutability after completion
CREATE OR REPLACE FUNCTION public.prevent_completed_transfer_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('completed','reversed') AND
     NEW.status NOT IN ('reversed') AND
     OLD.status <> NEW.status THEN
    RAISE EXCEPTION '[VELTRIX] Completed simulated transfers cannot be modified. Use a reversal.';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS sim_transfers_immutability ON public.sim_transfers;
CREATE TRIGGER sim_transfers_immutability
  BEFORE UPDATE ON public.sim_transfers
  FOR EACH ROW EXECUTE FUNCTION public.prevent_completed_transfer_modification();

DROP TRIGGER IF EXISTS sim_transfers_updated_at ON public.sim_transfers;
CREATE TRIGGER sim_transfers_updated_at
  BEFORE UPDATE ON public.sim_transfers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_sim_transfers_sender ON public.sim_transfers (sender_user_id, initiated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sim_transfers_recipient ON public.sim_transfers (recipient_user_id, initiated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sim_transfers_ref ON public.sim_transfers (reference);
CREATE INDEX IF NOT EXISTS idx_sim_transfers_idempotency ON public.sim_transfers (idempotency_key);
CREATE INDEX IF NOT EXISTS idx_sim_transfers_inst ON public.sim_transfers (institution_id, initiated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sim_transfers_status ON public.sim_transfers (status);

-- ---------------------------------------------------------------------------
-- 4. ATOMIC SIMULATED TRANSFER FUNCTION
-- Executes a simulated internal transfer atomically:
--   1. Checks sender simulated balance
--   2. Debits sender
--   3. Credits recipient (internal only)
--   4. Creates transfer record
-- Called by the server-side transfer service only.
-- Customers never call this directly.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.execute_sim_internal_transfer(
  p_idempotency_key     TEXT,
  p_reference           TEXT,
  p_institution_id      UUID,
  p_sender_user_id      UUID,
  p_sender_account_id   UUID,
  p_sender_currency     TEXT,
  p_debit_amount_minor  BIGINT,
  p_recipient_user_id   UUID,
  p_recipient_account_id UUID,
  p_recipient_name      TEXT,
  p_destination_currency TEXT,
  p_credit_amount_minor  BIGINT,
  p_fee_minor           BIGINT,
  p_total_debit_minor   BIGINT,
  p_description         TEXT,
  p_transfer_reference  TEXT,
  p_beneficiary_id      UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_transfer_id UUID;
  v_sender_balance BIGINT;
  v_recipient_balance BIGINT;
BEGIN
  -- Idempotency check
  SELECT id INTO v_transfer_id FROM public.sim_transfers
  WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN RETURN v_transfer_id; END IF;

  -- Lock and check sender balance
  SELECT balance_minor INTO v_sender_balance
  FROM public.sim_balances
  WHERE financial_account_id = p_sender_account_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '[VELTRIX_SIM] Sender simulated balance not found.';
  END IF;

  IF v_sender_balance < p_total_debit_minor THEN
    RAISE EXCEPTION '[VELTRIX_SIM] Insufficient simulated balance. Available: %, Required: %',
      v_sender_balance, p_total_debit_minor;
  END IF;

  -- Debit sender
  UPDATE public.sim_balances
  SET balance_minor   = balance_minor - p_total_debit_minor,
      last_updated_at = NOW()
  WHERE financial_account_id = p_sender_account_id;

  -- Credit recipient
  UPDATE public.sim_balances
  SET balance_minor   = balance_minor + p_credit_amount_minor,
      last_updated_at = NOW()
  WHERE financial_account_id = p_recipient_account_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION '[VELTRIX_SIM] Recipient simulated balance not found.';
  END IF;

  -- Create transfer record
  INSERT INTO public.sim_transfers (
    idempotency_key, reference, transfer_type, status,
    institution_id,
    sender_user_id, sender_account_id, sender_currency, debit_amount_minor,
    recipient_name, recipient_account_id, recipient_user_id,
    destination_currency, credit_amount_minor, exchange_rate_minor,
    fee_minor, total_debit_minor,
    description, transfer_reference, beneficiary_id,
    is_simulation, completed_at
  ) VALUES (
    p_idempotency_key, p_reference, 'internal', 'completed',
    p_institution_id,
    p_sender_user_id, p_sender_account_id, p_sender_currency, p_debit_amount_minor,
    p_recipient_name, p_recipient_account_id, p_recipient_user_id,
    p_destination_currency, p_credit_amount_minor, 1.0,
    p_fee_minor, p_total_debit_minor,
    p_description, p_transfer_reference, p_beneficiary_id,
    TRUE, NOW()
  ) RETURNING id INTO v_transfer_id;

  RETURN v_transfer_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. SIMULATED FX RATES (demo values only)
-- These are illustrative rates for the simulation.
-- Never claim these are real market rates.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sim_fx_rates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency   TEXT NOT NULL REFERENCES public.supported_currencies(code),
  quote_currency  TEXT NOT NULL REFERENCES public.supported_currencies(code),
  rate            NUMERIC(20,8) NOT NULL,
  fee_percent     NUMERIC(5,2) NOT NULL DEFAULT 1.5,
  is_simulation   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (base_currency, quote_currency)
);
ALTER TABLE public.sim_fx_rates ENABLE ROW LEVEL SECURITY;
-- Customers can read FX rates (display only)
CREATE POLICY "sim_fx_rates_select" ON public.sim_fx_rates FOR SELECT USING (TRUE);

-- Seed demo FX rates (clearly simulated)
INSERT INTO public.sim_fx_rates (base_currency, quote_currency, rate, fee_percent) VALUES
  ('GBP','USD', 1.27000000, 1.5),
  ('GBP','EUR', 1.17000000, 1.5),
  ('GBP','CAD', 1.72000000, 1.5),
  ('GBP','NGN', 2050.00000000, 2.0),
  ('USD','GBP', 0.78700000, 1.5),
  ('USD','EUR', 0.92000000, 1.5),
  ('USD','CAD', 1.36000000, 1.5),
  ('EUR','GBP', 0.85500000, 1.5),
  ('EUR','USD', 1.08700000, 1.5),
  ('EUR','CAD', 1.48000000, 1.5),
  ('CAD','GBP', 0.58000000, 1.5),
  ('CAD','USD', 0.73500000, 1.5)
ON CONFLICT (base_currency, quote_currency) DO NOTHING;

-- =============================================================================
-- END OF TRANSFER MIGRATION
-- =============================================================================
