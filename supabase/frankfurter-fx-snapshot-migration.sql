-- SORELO Frankfurter reference-rate audit fields.
-- Rates are reference rates only; this does not create a bank settlement rail.
ALTER TABLE public.sim_transfers
  ADD COLUMN IF NOT EXISTS fx_rate_published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_sim_transfers_fx_snapshot
  ON public.sim_transfers (fx_provider, fx_rate_published_at DESC);
