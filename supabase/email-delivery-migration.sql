-- SORELO email delivery audit and duplicate-prevention log
CREATE TABLE IF NOT EXISTS public.email_delivery_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL,
  provider_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent','failed','skipped')),
  error_message TEXT,
  related_record_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category, related_record_id, recipient_email)
);

ALTER TABLE public.email_delivery_log ENABLE ROW LEVEL SECURITY;

-- Customers do not need direct access. Administrative access is server-only through the service-role API.
CREATE INDEX IF NOT EXISTS idx_email_delivery_log_created ON public.email_delivery_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_delivery_log_recipient ON public.email_delivery_log(recipient_email);
