-- SORELO support permissions fix.
-- Customer support reads remain protected by the existing ownership RLS policies.
-- Privileged support operations run through server-only service-role API routes.

GRANT USAGE ON SCHEMA public TO authenticated, service_role;

-- Required by customer-side realtime and any authenticated support reads that use
-- the existing conversations_select_own/messages_select_own_conv policies.
GRANT SELECT ON TABLE public.support_conversations, public.support_messages TO authenticated;
GRANT INSERT ON TABLE public.support_conversations, public.support_messages TO authenticated;

-- API routes use the service client and must be able to create, read and update
-- support records. The service key is never sent to the browser.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.support_conversations, public.support_messages TO service_role;

ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "conversations_select_own" ON public.support_conversations;
CREATE POLICY "conversations_select_own" ON public.support_conversations
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "conversations_insert_own" ON public.support_conversations;
CREATE POLICY "conversations_insert_own" ON public.support_conversations
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "messages_select_own_conv" ON public.support_messages;
CREATE POLICY "messages_select_own_conv" ON public.support_messages
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.support_conversations c
    WHERE c.id = conversation_id AND c.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "messages_insert_own_conv" ON public.support_messages;
CREATE POLICY "messages_insert_own_conv" ON public.support_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND sender_type = 'customer'
    AND EXISTS (
      SELECT 1 FROM public.support_conversations c
      WHERE c.id = conversation_id AND c.user_id = auth.uid()
    )
  );

NOTIFY pgrst, 'reload schema';
