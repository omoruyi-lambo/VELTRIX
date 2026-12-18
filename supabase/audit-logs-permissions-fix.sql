-- Fix service-role access for the server-side immutable audit logger.
-- Safe to run on an existing deployment. No client/customer privileges are added.
GRANT SELECT, INSERT ON TABLE public.audit_logs TO service_role;
