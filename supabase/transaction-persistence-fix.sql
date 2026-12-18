-- SORELO transaction persistence permissions.
-- Transfer RPCs remain the only path that mutates simulated transfer balances.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT ON TABLE public.sim_transfers TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sim_balances TO service_role;
GRANT SELECT, INSERT ON TABLE public.transfer_status_history TO service_role;
GRANT SELECT, INSERT ON TABLE public.transaction_receipts TO service_role;

-- RPC EXECUTE grants are applied by the versioned transfer migrations after
-- each function signature is installed.
