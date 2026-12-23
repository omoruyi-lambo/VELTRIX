-- SORELO: EUR is the default currency for newly provisioned customer accounts.
-- Existing financial_accounts, sim_balances, deposits and ledger rows are not modified.
-- Run after account-sequence-fix.sql and zero-opening-balance-migration.sql.

CREATE SEQUENCE IF NOT EXISTS public.eur_account_seq
  START WITH 1 INCREMENT BY 1 NO MAXVALUE NO CYCLE;

DO $$
DECLARE v_max BIGINT;
BEGIN
  SELECT COALESCE(MAX(CAST(SPLIT_PART(account_number, '-', 3) AS BIGINT)), 0)
    INTO v_max
    FROM public.financial_accounts
   WHERE account_number LIKE 'VLX-EUR-%'
     AND SPLIT_PART(account_number, '-', 3) ~ '^\d+$';
  IF v_max > 0 THEN PERFORM setval('public.eur_account_seq', v_max); END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_create_customer_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id UUID;
  v_account_number TEXT;
  v_full_name TEXT;
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.financial_accounts WHERE user_id = NEW.id LIMIT 1) THEN RETURN NEW; END IF;

  v_full_name := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'first_name', '') || ' ' || COALESCE(NEW.raw_user_meta_data->>'last_name', '')), '');
  v_full_name := COALESCE(v_full_name, SPLIT_PART(NEW.email, '@', 1));
  v_account_number := 'VLX-EUR-' || LPAD(NEXTVAL('public.eur_account_seq')::TEXT, 8, '0');

  INSERT INTO public.financial_accounts (
    user_id, institution_id, account_reference, account_number, account_type,
    currency_code, status, display_name, account_holder, kyc_status
  ) VALUES (
    NEW.id, NULL, 'REF-' || SUBSTRING(NEW.id::TEXT, 1, 8) || '-EUR',
    v_account_number, 'current', 'EUR', 'active', 'EUR Current Account', v_full_name, 'pending'
  ) RETURNING id INTO v_account_id;

  INSERT INTO public.sim_balances (financial_account_id, user_id, currency_code, balance_minor, is_simulation)
  VALUES (v_account_id, NEW.id, 'EUR', 0, TRUE)
  ON CONFLICT (financial_account_id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN unique_violation THEN
  RAISE WARNING '[SORELO] EUR account already exists for user %, skipping.', NEW.id;
  RETURN NEW;
WHEN OTHERS THEN
  RAISE WARNING '[SORELO] auto_create_customer_account failed for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_email_confirmed ON auth.users;
CREATE TRIGGER on_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.auto_create_customer_account();

-- Idempotent provisioning. The optional currency argument permits a separate
-- supported currency account to be added without changing an existing GBP account.
DROP FUNCTION IF EXISTS public.provision_account_for_user(UUID);
CREATE OR REPLACE FUNCTION public.provision_account_for_user(
  p_user_id UUID, p_currency_code TEXT DEFAULT 'EUR'
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_number TEXT;
  v_account_id UUID;
  v_user auth.users;
  v_full_name TEXT;
  v_currency TEXT := UPPER(COALESCE(p_currency_code, 'EUR'));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.supported_currencies WHERE code = v_currency) THEN
    RAISE EXCEPTION 'Unsupported currency: %', v_currency;
  END IF;
  SELECT * INTO v_user FROM auth.users WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;

  SELECT account_number INTO v_account_number
    FROM public.financial_accounts
   WHERE user_id = p_user_id AND currency_code = v_currency
   ORDER BY created_at ASC LIMIT 1;
  IF v_account_number IS NOT NULL THEN RETURN v_account_number; END IF;

  IF v_currency <> 'EUR' THEN
    RAISE EXCEPTION 'Additional currency provisioning is not enabled for %', v_currency;
  END IF;

  v_full_name := NULLIF(TRIM(COALESCE(v_user.raw_user_meta_data->>'first_name', '') || ' ' || COALESCE(v_user.raw_user_meta_data->>'last_name', '')), '');
  v_full_name := COALESCE(v_full_name, SPLIT_PART(v_user.email, '@', 1));
  v_account_number := 'VLX-EUR-' || LPAD(NEXTVAL('public.eur_account_seq')::TEXT, 8, '0');
  INSERT INTO public.financial_accounts (
    user_id, institution_id, account_reference, account_number, account_type,
    currency_code, status, display_name, account_holder, kyc_status
  ) VALUES (
    p_user_id, NULL, 'REF-' || SUBSTRING(p_user_id::TEXT, 1, 8) || '-EUR',
    v_account_number, 'current', 'EUR', 'active', 'EUR Current Account', v_full_name, 'pending'
  ) RETURNING id INTO v_account_id;
  INSERT INTO public.sim_balances (financial_account_id, user_id, currency_code, balance_minor, is_simulation)
  VALUES (v_account_id, p_user_id, 'EUR', 0, TRUE)
  ON CONFLICT (financial_account_id) DO NOTHING;
  RETURN v_account_number;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_account_for_user(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_account_for_user(UUID, TEXT) TO service_role;
NOTIFY pgrst, 'reload schema';
