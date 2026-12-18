-- =============================================================================
-- VELTRIX — Automatic Account Creation on User Signup
-- File: supabase/auto-account-migration.sql
-- Run AFTER all previous migrations.
--
-- When a customer registers and verifies their email, this trigger
-- automatically creates:
--   1. A GBP financial account with a generated account number
--   2. An initial simulated balance of £10,000.00 (for demonstration)
--
-- The institution_id is set to NULL until an institution is configured.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- FUNCTION: auto_create_customer_account
-- Called by trigger after a new user is confirmed in auth.users.
-- Creates a default GBP financial account + simulated balance.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auto_create_customer_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_id     UUID;
  v_account_number TEXT;
  v_first_name     TEXT;
  v_last_name      TEXT;
  v_full_name      TEXT;
BEGIN
  -- Only run when email is confirmed (email_confirmed_at just got set)
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  -- Skip if account already exists for this user
  IF EXISTS (SELECT 1 FROM public.financial_accounts WHERE user_id = NEW.id LIMIT 1) THEN
    RETURN NEW;
  END IF;

  -- Get name from user metadata
  v_first_name := COALESCE(NEW.raw_user_meta_data->>'first_name', '');
  v_last_name  := COALESCE(NEW.raw_user_meta_data->>'last_name', '');
  v_full_name  := TRIM(v_first_name || ' ' || v_last_name);
  IF v_full_name = '' THEN
    v_full_name := SPLIT_PART(NEW.email, '@', 1);
  END IF;

  -- Generate account number using the existing sequence function.
  -- Uses a dummy institution_id of '00000000-0000-0000-0000-000000000001'
  -- until a real institution is configured.
  -- We use a simple padded sequence directly here for robustness.
  SELECT COALESCE(MAX(CAST(SPLIT_PART(account_number, '-', 3) AS BIGINT)), 0) + 1
  INTO v_account_id  -- reusing var temporarily
  FROM public.financial_accounts
  WHERE account_number LIKE 'VLX-GBP-%';

  v_account_number := 'VLX-GBP-' || LPAD(COALESCE(v_account_id::BIGINT, 1)::TEXT, 8, '0');

  -- Create the financial account
  INSERT INTO public.financial_accounts (
    user_id,
    institution_id,
    account_reference,
    account_number,
    account_type,
    currency_code,
    status,
    display_name,
    account_holder,
    kyc_status
  ) VALUES (
    NEW.id,
    NULL,
    'REF-' || SUBSTRING(NEW.id::TEXT, 1, 8) || '-GBP',
    v_account_number,
    'current',
    'GBP',
    'active',
    'GBP Current Account',
    v_full_name,
    'pending'
  )
  RETURNING id INTO v_account_id;

  -- Create an empty simulated balance. Funds must be credited by an authorized operation.
  INSERT INTO public.sim_balances (
    financial_account_id,
    user_id,
    currency_code,
    balance_minor,
    is_simulation
  ) VALUES (
    v_account_id,
    NEW.id,
    'GBP',
    0,
    TRUE
  )
  ON CONFLICT (financial_account_id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log the error but don't fail the auth flow
    RAISE WARNING '[VELTRIX] auto_create_customer_account failed for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- Drop existing trigger if present
DROP TRIGGER IF EXISTS on_user_email_confirmed ON auth.users;

-- Create trigger that fires when email_confirmed_at is set
CREATE TRIGGER on_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.auto_create_customer_account();

-- Also handle users who are created with email already confirmed
-- (e.g. admin-created users or magic link users)
DROP TRIGGER IF EXISTS on_user_created_confirmed ON auth.users;

CREATE OR REPLACE FUNCTION public.auto_create_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL THEN
    PERFORM public.auto_create_customer_account();
  END IF;
  RETURN NEW;
END;
$$;

-- =============================================================================
-- BACKFILL: Create accounts for existing confirmed users who have none
-- Run this once after applying this migration to handle existing users.
-- =============================================================================
-- DO $$
-- DECLARE
--   v_user RECORD;
-- BEGIN
--   FOR v_user IN
--     SELECT id, email, raw_user_meta_data, email_confirmed_at
--     FROM auth.users
--     WHERE email_confirmed_at IS NOT NULL
--     AND NOT EXISTS (SELECT 1 FROM public.financial_accounts WHERE user_id = auth.users.id)
--   LOOP
--     -- Manually trigger account creation for each existing user
--     -- (call auto_create_customer_account logic inline)
--     RAISE NOTICE 'Creating account for user: %', v_user.email;
--   END LOOP;
-- END;
-- $$;

-- =============================================================================
-- END
-- =============================================================================
