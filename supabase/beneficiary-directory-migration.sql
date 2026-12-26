-- =============================================================================
-- SORELO — Saved Beneficiary Directory Migration
-- File: supabase/beneficiary-directory-migration.sql
--
-- Run this in the Supabase SQL Editor after the existing migrations.
-- Idempotent: safe to run more than once.
--
-- Notes:
--   * SORELO transfers remain simulated. This table stores genuine beneficiary
--     banking details for lookup only. It does not initiate real bank payments.
--   * The existing public.beneficiaries table holds customer-managed recipients
--     and is intentionally kept separate from this admin-managed directory.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. IBAN checksum helper (MOD-97) and field normalization
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.beneficiary_iban_valid(p_iban TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_value TEXT;
  v_digits TEXT := '';
  v_char TEXT;
  v_remainder INTEGER := 0;
  i INTEGER;
BEGIN
  IF p_iban IS NULL OR p_iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN
    RETURN FALSE;
  END IF;
  v_value := substr(p_iban, 5) || substr(p_iban, 1, 4);
  FOR i IN 1..length(v_value) LOOP
    v_char := substr(v_value, i, 1);
    IF v_char ~ '[A-Z]' THEN
      v_digits := v_digits || (ascii(v_char) - 55)::TEXT;
    ELSE
      v_digits := v_digits || v_char;
    END IF;
  END LOOP;
  FOR i IN 1..length(v_digits) LOOP
    v_remainder := (v_remainder * 10 + substr(v_digits, i, 1)::INTEGER) % 97;
  END LOOP;
  RETURN v_remainder = 1;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Central beneficiary directory
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.beneficiary_directory (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_name    TEXT NOT NULL,
  bank_name           TEXT NOT NULL,
  iban                TEXT NOT NULL,
  iban_normalized     TEXT NOT NULL UNIQUE,
  bic_swift           TEXT,
  bank_address        TEXT,
  city                TEXT,
  postal_code         TEXT,
  country             TEXT NOT NULL,
  country_code        TEXT NOT NULL CHECK (char_length(country_code) = 2),
  currency            TEXT NOT NULL CHECK (char_length(currency) = 3),
  verification_status TEXT NOT NULL DEFAULT 'awaiting_verification'
                        CHECK (verification_status IN ('awaiting_verification', 'verified')),
  verification_source TEXT,
  verified_at         TIMESTAMPTZ,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT beneficiary_directory_iban_checksum CHECK (public.beneficiary_iban_valid(iban_normalized)),
  CONSTRAINT beneficiary_directory_iban_normalized_check CHECK (iban_normalized = upper(regexp_replace(iban, '[[:space:]]', '', 'g')))
);

CREATE INDEX IF NOT EXISTS idx_beneficiary_directory_name ON public.beneficiary_directory (lower(beneficiary_name));
CREATE INDEX IF NOT EXISTS idx_beneficiary_directory_bank ON public.beneficiary_directory (lower(bank_name));
CREATE INDEX IF NOT EXISTS idx_beneficiary_directory_status ON public.beneficiary_directory (is_active, verification_status);

CREATE OR REPLACE FUNCTION public.normalize_beneficiary_directory_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.iban_normalized := upper(regexp_replace(COALESCE(NEW.iban, ''), '[[:space:]]', '', 'g'));
  NEW.iban := NEW.iban_normalized;
  NEW.country_code := upper(trim(COALESCE(NEW.country_code, '')));
  NEW.currency := upper(trim(COALESCE(NEW.currency, '')));
  NEW.bic_swift := NULLIF(upper(regexp_replace(trim(COALESCE(NEW.bic_swift, '')), '[[:space:]]', '', 'g')), '');
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS beneficiary_directory_normalize ON public.beneficiary_directory;
CREATE TRIGGER beneficiary_directory_normalize
  BEFORE INSERT OR UPDATE ON public.beneficiary_directory
  FOR EACH ROW EXECUTE FUNCTION public.normalize_beneficiary_directory_fields();

-- ---------------------------------------------------------------------------
-- 3. Row Level Security
--    Customers have NO direct table access. The lookup endpoint runs
--    server-side after authentication. Direct admin reads/writes are limited
--    by RLS to active institution administrators.
-- ---------------------------------------------------------------------------
ALTER TABLE public.beneficiary_directory ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.beneficiary_directory FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beneficiary_directory TO service_role;
GRANT SELECT ON public.beneficiary_directory TO authenticated;

DROP POLICY IF EXISTS "beneficiary_directory_admin_select" ON public.beneficiary_directory;
CREATE POLICY "beneficiary_directory_admin_select" ON public.beneficiary_directory
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.institution_members im
      WHERE im.user_id = auth.uid()
        AND im.status = 'active'
        AND im.role::text IN ('super_admin', 'admin', 'operations', 'compliance', 'approver')
    )
  );

DROP POLICY IF EXISTS "beneficiary_directory_admin_insert" ON public.beneficiary_directory;
CREATE POLICY "beneficiary_directory_admin_insert" ON public.beneficiary_directory
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institution_members im
      WHERE im.user_id = auth.uid()
        AND im.status = 'active'
        AND im.role::text IN ('super_admin', 'admin')
    )
  );

DROP POLICY IF EXISTS "beneficiary_directory_admin_update" ON public.beneficiary_directory;
CREATE POLICY "beneficiary_directory_admin_update" ON public.beneficiary_directory
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.institution_members im
      WHERE im.user_id = auth.uid()
        AND im.status = 'active'
        AND im.role::text IN ('super_admin', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.institution_members im
      WHERE im.user_id = auth.uid()
        AND im.status = 'active'
        AND im.role::text IN ('super_admin', 'admin')
    )
  );

DROP POLICY IF EXISTS "beneficiary_directory_admin_delete" ON public.beneficiary_directory;
CREATE POLICY "beneficiary_directory_admin_delete" ON public.beneficiary_directory
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.institution_members im
      WHERE im.user_id = auth.uid()
        AND im.status = 'active'
        AND im.role::text IN ('super_admin', 'admin')
    )
  );

-- Ensure the server-only client can continue to manage customer-saved
-- recipients in public.beneficiaries (existing APIs use the service client).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beneficiaries TO service_role;

-- ---------------------------------------------------------------------------
-- 4. Transfer snapshot columns
--    These columns hold an immutable copy of the beneficiary details used at
--    the time of the transfer. Later directory edits do not change them.
-- ---------------------------------------------------------------------------
ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS beneficiary_directory_id UUID REFERENCES public.beneficiary_directory(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recipient_city TEXT,
  ADD COLUMN IF NOT EXISTS recipient_postal_code TEXT,
  ADD COLUMN IF NOT EXISTS recipient_country_code TEXT,
  ADD COLUMN IF NOT EXISTS beneficiary_snapshot JSONB;

GRANT UPDATE (
  beneficiary_directory_id,
  recipient_city,
  recipient_postal_code,
  recipient_country_code,
  beneficiary_snapshot,
  recipient_name,
  recipient_bank_name,
  recipient_iban,
  recipient_bic,
  recipient_bank_address,
  recipient_country,
  recipient_bank_country
) ON public.sim_transfers TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Initial verified-configuration record (awaiting verification)
--    Details are stored exactly as supplied. The IBAN length and MOD-97
--    checksum are validated before the row is accepted. This does NOT prove
--    account ownership or account activity.
-- ---------------------------------------------------------------------------
INSERT INTO public.beneficiary_directory (
  beneficiary_name, bank_name, iban, iban_normalized, bic_swift,
  bank_address, city, postal_code, country, country_code, currency,
  verification_status, verification_source, verified_at, is_active
) VALUES (
  'Okosun Godstime', 'Wise Europe SA', 'BE75905582654351', 'BE75905582654351', 'TRWIBEB1XXX',
  'RUE DU TRONE 100', 'BRUSSELS', '1050', 'Belgium', 'BE', 'EUR',
  'awaiting_verification', NULL, NULL, TRUE
)
ON CONFLICT (iban_normalized) DO NOTHING;

NOTIFY pgrst, 'reload schema';
