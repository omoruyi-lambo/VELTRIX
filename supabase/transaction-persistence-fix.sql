-- SORELO transaction persistence permissions.
-- Transfer RPCs remain the only path that mutates simulated transfer balances.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT ON TABLE public.sim_transfers TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sim_balances TO service_role;
GRANT SELECT, INSERT ON TABLE public.transfer_status_history TO service_role;
GRANT SELECT, INSERT ON TABLE public.transaction_receipts TO service_role;

GRANT EXECUTE ON FUNCTION public.execute_sim_internal_transfer(
  TEXT, TEXT, UUID, UUID, UUID, TEXT, BIGINT, UUID, UUID, TEXT, TEXT,
  BIGINT, BIGINT, BIGINT, TEXT, TEXT, UUID
) TO service_role;

GRANT EXECUTE ON FUNCTION public.execute_sim_international_transfer(
  TEXT, TEXT, UUID, UUID, UUID, TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, NUMERIC, TEXT, TIMESTAMPTZ,
  BIGINT, BIGINT, TEXT, TEXT, UUID, TEXT, TEXT, JSONB, TEXT
) TO service_role;
