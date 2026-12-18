-- SORELO admin metrics permissions fix.
-- Run this once in Supabase SQL Editor if the admin dashboard reports
-- "permission denied for table sim_transfers".
-- The service role remains server-only and no customer permissions are added.

GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON TABLE
  public.sim_transfers,
  public.sim_balances,
  public.financial_accounts,
  public.support_conversations,
  public.balance_adjustments,
  public.transaction_references
TO service_role;
