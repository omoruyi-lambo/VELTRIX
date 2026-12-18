-- Allow the server-only transfer service to persist FX snapshot metadata.
GRANT UPDATE (fx_provider, fx_retrieved_at, fx_rate_published_at)
  ON TABLE public.sim_transfers TO service_role;

NOTIFY pgrst, 'reload schema';
