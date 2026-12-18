-- =============================================================================
-- VELTRIX — Atomic Account Number Sequence Fix
-- File: supabase/account-sequence-fix.sql
-- Run in Supabase SQL Editor AFTER all previous migrations.
--
-- Problem: The previous MAX()+1 approach is NOT atomic.
-- Two concurrent signups can read the same MAX and get duplicate numbers.
-- Solution: Use a PostgreSQL SEQUENCE (atomic, guaranteed unique).
-- =============================================================================

-- 1. Create a dedicated sequence for GBP account numbers
CREATE SEQUENCE IF NOT EXISTS public.gbp_account_seq
  START WITH 1
  INCREMENT BY 1
  NO MAXVALUE
  NO CYCLE;

-- 2. Seed the sequence to match the highest existing account number
-- This prevents collisions with existing accounts.
DO $$
DECLARE
  v_max BIGINT;
BEGIN
  SELECT COALESCE(
    MAX(CAST(SPLIT_PART(account_number, '-', 3) AS BIGINT)),
    0
  ) INTO v_max
  FROM public.financial_accounts
  WHERE account_number LIKE 'VLX-GBP-%'
    AND SPLIT_PART(account_number, '-', 3) ~ '^\d+$';

  IF v_max > 0 THEN
    PERFORM setval('public.gbp_account_seq', v_max);
  END IF;
END;
$$;

-- 3. Replace the trigger function to use the sequence (fully atomic)
CREATE OR REPLACE FUNCTION public.auto_create_customer_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_id     UUID;
  v_account_number TEXT;
  v_full_name      TEXT;
  v_seq            BIGINT;
BEGIN
  -- Only run when email is confirmed
  IF NEW.email_confirmed_at IS NULL THEN
    RETURN NEW;
  END IF;

  -- Skip if account already exists
  IF EXISTS (
    SELECT 1 FROM public.financial_accounts WHERE user_id = NEW.id LIMIT 1
  ) THEN
    RETURN NEW;
  END IF;

  -- Build display name from metadata
  v_full_name := TRIM(
    COALESCE(NEW.raw_user_meta_data->>'first_name', '') || ' ' ||
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  IF v_full_name = '' OR v_full_name IS NULL THEN
    v_full_name := SPLIT_PART(NEW.email, '@', 1);
  END IF;

  -- Get next sequence value (atomic — no race conditions)
  v_seq            := NEXTVAL('public.gbp_account_seq');
  v_account_number := 'VLX-GBP-' || LPAD(v_seq::TEXT, 8, '0');

  -- Create financial account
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
  WHEN unique_violation THEN
    -- Another concurrent request created this account — safe to ignore
    RAISE WARNING '[VELTRIX] Account already exists for user %, skipping.', NEW.id;
    RETURN NEW;
  WHEN OTHERS THEN
    RAISE WARNING '[VELTRIX] auto_create_customer_account failed for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- 4. Recreate trigger (drop and re-add to pick up new function body)
DROP TRIGGER IF EXISTS on_user_email_confirmed ON auth.users;
CREATE TRIGGER on_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.auto_create_customer_account();

-- 5. Update the /api/account/setup function equivalent in SQL
--    This covers users who sign up without email confirmation
--    (e.g. when email confirmation is disabled in Supabase Auth settings)
CREATE OR REPLACE FUNCTION public.provision_account_for_user(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account_number TEXT;
  v_account_id     UUID;
  v_seq            BIGINT;
  v_user           auth.users;
  v_full_name      TEXT;
BEGIN
  -- Fetch user
  SELECT * INTO v_user FROM auth.users WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;

  -- Skip if account exists
  IF EXISTS (SELECT 1 FROM public.financial_accounts WHERE user_id = p_user_id LIMIT 1) THEN
    SELECT account_number INTO v_account_number
    FROM public.financial_accounts WHERE user_id = p_user_id LIMIT 1;
    RETURN v_account_number;
  END IF;

  v_full_name := TRIM(
    COALESCE(v_user.raw_user_meta_data->>'first_name', '') || ' ' ||
    COALESCE(v_user.raw_user_meta_data->>'last_name', '')
  );
  IF v_full_name = '' OR v_full_name IS NULL THEN
    v_full_name := SPLIT_PART(v_user.email, '@', 1);
  END IF;

  v_seq            := NEXTVAL('public.gbp_account_seq');
  v_account_number := 'VLX-GBP-' || LPAD(v_seq::TEXT, 8, '0');

  INSERT INTO public.financial_accounts (
    user_id, institution_id, account_reference, account_number,
    account_type, currency_code, status, display_name, account_holder, kyc_status
  ) VALUES (
    p_user_id, NULL,
    'REF-' || SUBSTRING(p_user_id::TEXT, 1, 8) || '-GBP',
    v_account_number, 'current', 'GBP', 'active',
    'GBP Current Account', v_full_name, 'pending'
  )
  RETURNING id INTO v_account_id;

  INSERT INTO public.sim_balances (financial_account_id, user_id, currency_code, balance_minor, is_simulation)
  VALUES (v_account_id, p_user_id, 'GBP', 0, TRUE)
  ON CONFLICT (financial_account_id) DO NOTHING;

  RETURN v_account_number;
END;
$$;

-- 6. BACKFILL: Create accounts for existing confirmed users who have none
-- Un-comment and run this block ONCE to fix existing users:
-- DO $$
-- DECLARE v_user RECORD;
-- BEGIN
--   FOR v_user IN
--     SELECT u.id FROM auth.users u
--     WHERE u.email_confirmed_at IS NOT NULL
--       AND NOT EXISTS (
--         SELECT 1 FROM public.financial_accounts fa WHERE fa.user_id = u.id
--       )
--   LOOP
--     PERFORM public.provision_account_for_user(v_user.id);
--     RAISE NOTICE 'Provisioned account for user: %', v_user.id;
--   END LOOP;
-- END;
-- $$;

-- =============================================================================
-- END
-- =============================================================================
