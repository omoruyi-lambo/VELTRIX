-- SORELO: zero opening balance policy.
-- Run after account-sequence-fix.sql and before provisioning new customers.
-- This migration changes provisioning only. It does not update existing
-- sim_balances rows, transactions, deposits, or ledger entries.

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
  v_seq BIGINT;
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.financial_accounts WHERE user_id = NEW.id LIMIT 1) THEN RETURN NEW; END IF;

  v_full_name := TRIM(
    COALESCE(NEW.raw_user_meta_data->>'first_name', '') || ' ' ||
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  IF v_full_name = '' OR v_full_name IS NULL THEN
    v_full_name := SPLIT_PART(NEW.email, '@', 1);
  END IF;

  v_seq := NEXTVAL('public.gbp_account_seq');
  v_account_number := 'VLX-GBP-' || LPAD(v_seq::TEXT, 8, '0');

  INSERT INTO public.financial_accounts (
    user_id, institution_id, account_reference, account_number,
    account_type, currency_code, status, display_name, account_holder, kyc_status
  ) VALUES (
    NEW.id, NULL, 'REF-' || SUBSTRING(NEW.id::TEXT, 1, 8) || '-GBP',
    v_account_number, 'current', 'GBP', 'active', 'GBP Current Account',
    v_full_name, 'pending'
  ) RETURNING id INTO v_account_id;

  INSERT INTO public.sim_balances (
    financial_account_id, user_id, currency_code, balance_minor, is_simulation
  ) VALUES (v_account_id, NEW.id, 'GBP', 0, TRUE)
  ON CONFLICT (financial_account_id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    RAISE WARNING '[SORELO] Account already exists for user %, skipping.', NEW.id;
    RETURN NEW;
  WHEN OTHERS THEN
    RAISE WARNING '[SORELO] auto_create_customer_account failed for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- Recreate the confirmation trigger so it uses the replacement function.
DROP TRIGGER IF EXISTS on_user_email_confirmed ON auth.users;
CREATE TRIGGER on_user_email_confirmed
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
  EXECUTE FUNCTION public.auto_create_customer_account();

-- The account provisioning RPC is also explicitly guarded against automatic
-- funding. Existing accounts and balances are intentionally untouched.
CREATE OR REPLACE FUNCTION public.provision_account_for_user(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_number TEXT;
  v_account_id UUID;
  v_seq BIGINT;
  v_user auth.users;
  v_full_name TEXT;
BEGIN
  SELECT * INTO v_user FROM auth.users WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;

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

  v_seq := NEXTVAL('public.gbp_account_seq');
  v_account_number := 'VLX-GBP-' || LPAD(v_seq::TEXT, 8, '0');

  INSERT INTO public.financial_accounts (
    user_id, institution_id, account_reference, account_number,
    account_type, currency_code, status, display_name, account_holder, kyc_status
  ) VALUES (
    p_user_id, NULL, 'REF-' || SUBSTRING(p_user_id::TEXT, 1, 8) || '-GBP',
    v_account_number, 'current', 'GBP', 'active', 'GBP Current Account',
    v_full_name, 'pending'
  ) RETURNING id INTO v_account_id;

  INSERT INTO public.sim_balances (
    financial_account_id, user_id, currency_code, balance_minor, is_simulation
  ) VALUES (v_account_id, p_user_id, 'GBP', 0, TRUE)
  ON CONFLICT (financial_account_id) DO NOTHING;

  RETURN v_account_number;
END;
$$;

REVOKE ALL ON FUNCTION public.provision_account_for_user(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_account_for_user(UUID) TO service_role;

NOTIFY pgrst, 'reload schema';
