-- =============================================================================
-- SORELO — Live Support Chat Migration Addendum
-- File: supabase/live-support-migration.sql
-- Run AFTER: support-migration.sql
--
-- Adds:
--   1. Admin RLS policies (service-role reads all conversations/messages)
--   2. Admin reply INSERT policy
--   3. Unread count helper
--   4. Realtime enablement instructions
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Allow admins (via service-role) to INSERT messages as 'agent'
-- The existing customer INSERT policy only allows sender_type = 'customer'
-- We add a permissive policy that the service-role bypasses anyway,
-- but also allows authenticated admins identified server-side.
-- ---------------------------------------------------------------------------

-- Allow service-role (used by admin API routes) to do anything on these tables
-- This is enforced server-side — the service key is NEVER in browser code.
-- No additional policy needed — service-role bypasses RLS entirely.

-- ---------------------------------------------------------------------------
-- Add 'pending' and 'unread' status support
-- ---------------------------------------------------------------------------
ALTER TABLE public.support_conversations
  DROP CONSTRAINT IF EXISTS support_conversations_status_check;

ALTER TABLE public.support_conversations
  ADD CONSTRAINT support_conversations_status_check
  CHECK (status IN ('open','pending','waiting','active','resolved','closed','escalated','unread'));

-- ---------------------------------------------------------------------------
-- Add unread_by_customer column to messages
-- Set when admin sends a message; cleared when customer reads it
-- ---------------------------------------------------------------------------
ALTER TABLE public.support_messages
  ADD COLUMN IF NOT EXISTS unread_by_customer BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- Add unread_by_admin column to messages
-- Set when customer sends a message; cleared when admin reads it
-- ---------------------------------------------------------------------------
ALTER TABLE public.support_messages
  ADD COLUMN IF NOT EXISTS unread_by_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- ---------------------------------------------------------------------------
-- Function: get unread count for a customer
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_customer_unread_count(p_user_id UUID)
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COUNT(*)
  FROM public.support_messages sm
  JOIN public.support_conversations sc ON sc.id = sm.conversation_id
  WHERE sc.user_id = p_user_id
    AND sm.unread_by_customer = TRUE;
$$;

-- ---------------------------------------------------------------------------
-- Function: get unread count for admin (all unread customer messages)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_unread_count()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COUNT(*)
  FROM public.support_messages
  WHERE unread_by_admin = TRUE
    AND sender_type = 'customer';
$$;

-- ---------------------------------------------------------------------------
-- REALTIME CONFIGURATION
-- Run these in Supabase Dashboard → Database → Replication
-- or via the Supabase CLI:
--
-- Enable realtime for support tables:
--   ALTER PUBLICATION supabase_realtime ADD TABLE public.support_conversations;
--   ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages;
--
-- =============================================================================
-- END
-- =============================================================================
