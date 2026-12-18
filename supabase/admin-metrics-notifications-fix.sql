-- SORELO metrics and customer notification permissions.
-- Support unread state is stored on support_messages, not support_conversations.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON TABLE public.support_conversations, public.support_messages TO service_role;

GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read) ON TABLE public.notifications TO authenticated;
REVOKE INSERT, DELETE ON TABLE public.notifications FROM authenticated;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "notifications_update_read_own" ON public.notifications;
CREATE POLICY "notifications_update_read_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
