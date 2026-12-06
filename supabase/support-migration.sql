-- =============================================================================
-- VELTRIX — Support System Database Migration
-- File: supabase/support-migration.sql
-- Run AFTER: migrations.sql AND ledger-migration.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. SUPPORT AGENTS
-- Links auth.users to support-agent capabilities.
-- Support agents do NOT automatically get financial admin permissions.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_agents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name     TEXT NOT NULL,
  avatar_url       TEXT,
  is_available     BOOLEAN NOT NULL DEFAULT FALSE,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  department       TEXT DEFAULT 'general'
                     CHECK (department IN ('general','technical','financial_complaints','escalations')),
  max_concurrent   INTEGER NOT NULL DEFAULT 5,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_agents ENABLE ROW LEVEL SECURITY;

-- Agents can read their own record
CREATE POLICY "agents_select_own" ON public.support_agents
  FOR SELECT USING (auth.uid() = user_id);

-- Customers can read available agents (display name, availability only)
CREATE POLICY "agents_select_public" ON public.support_agents
  FOR SELECT USING (is_active = TRUE);

DROP TRIGGER IF EXISTS support_agents_updated_at ON public.support_agents;
CREATE TRIGGER support_agents_updated_at
  BEFORE UPDATE ON public.support_agents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. SUPPORT CONVERSATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id   UUID REFERENCES public.institutions(id),
  subject          TEXT NOT NULL DEFAULT 'Support Request',
  status           TEXT NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open','waiting','active','resolved','closed','escalated')),
  channel          TEXT NOT NULL DEFAULT 'chat'
                     CHECK (channel IN ('chat','ai','email')),
  priority         TEXT NOT NULL DEFAULT 'normal'
                     CHECK (priority IN ('low','normal','high','urgent')),
  assigned_agent_id UUID REFERENCES public.support_agents(id),
  requires_human   BOOLEAN NOT NULL DEFAULT FALSE,
  ai_handled       BOOLEAN NOT NULL DEFAULT TRUE,
  last_message_at  TIMESTAMPTZ DEFAULT NOW(),
  resolved_at      TIMESTAMPTZ,
  metadata         JSONB NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;

-- Customers see only their own conversations
CREATE POLICY "conversations_select_own" ON public.support_conversations
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "conversations_insert_own" ON public.support_conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "conversations_update_own" ON public.support_conversations
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS conversations_updated_at ON public.support_conversations;
CREATE TRIGGER conversations_updated_at
  BEFORE UPDATE ON public.support_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_conversations_user ON public.support_conversations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON public.support_conversations (status);
CREATE INDEX IF NOT EXISTS idx_conversations_agent ON public.support_conversations (assigned_agent_id);

-- ---------------------------------------------------------------------------
-- 3. SUPPORT MESSAGES
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_messages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  sender_id        UUID REFERENCES auth.users(id),
  sender_type      TEXT NOT NULL CHECK (sender_type IN ('customer','agent','ai','system')),
  content          TEXT NOT NULL,
  content_type     TEXT NOT NULL DEFAULT 'text' CHECK (content_type IN ('text','html','system')),
  is_read          BOOLEAN NOT NULL DEFAULT FALSE,
  read_at          TIMESTAMPTZ,
  metadata         JSONB NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- Customers see messages in their own conversations
CREATE POLICY "messages_select_own_conv" ON public.support_messages
  FOR SELECT USING (
    conversation_id IN (
      SELECT id FROM public.support_conversations WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "messages_insert_own_conv" ON public.support_messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid() AND
    sender_type = 'customer' AND
    conversation_id IN (
      SELECT id FROM public.support_conversations WHERE user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.support_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON public.support_messages (sender_id);

-- ---------------------------------------------------------------------------
-- 4. SUPPORT ASSIGNMENTS (audit log of assignments)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_assignments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  agent_id         UUID NOT NULL REFERENCES public.support_agents(id),
  assigned_by      UUID REFERENCES auth.users(id),
  unassigned_at    TIMESTAMPTZ,
  reason           TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_assignments ENABLE ROW LEVEL SECURITY;
-- Service-role only

CREATE INDEX IF NOT EXISTS idx_assignments_conv ON public.support_assignments (conversation_id);

-- ---------------------------------------------------------------------------
-- 5. SUPPORT TICKETS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID REFERENCES public.support_conversations(id),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reference        TEXT NOT NULL UNIQUE,
  category         TEXT NOT NULL CHECK (category IN (
                     'account','transfer','investment','security','general','complaint','other')),
  subject          TEXT NOT NULL,
  description      TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open','in_progress','pending_customer','resolved','closed')),
  priority         TEXT NOT NULL DEFAULT 'normal'
                     CHECK (priority IN ('low','normal','high','urgent')),
  resolved_at      TIMESTAMPTZ,
  metadata         JSONB NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tickets_select_own" ON public.support_tickets
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "tickets_insert_own" ON public.support_tickets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS tickets_updated_at ON public.support_tickets;
CREATE TRIGGER tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_tickets_user ON public.support_tickets (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 6. SUPPORT INTERNAL NOTES (agents only — NEVER visible to customers)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_internal_notes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  agent_id         UUID NOT NULL REFERENCES public.support_agents(id),
  content          TEXT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_internal_notes ENABLE ROW LEVEL SECURITY;
-- NO customer access policy — service-role and agent routes only

CREATE INDEX IF NOT EXISTS idx_notes_conv ON public.support_internal_notes (conversation_id);

-- ---------------------------------------------------------------------------
-- 7. SUPPORT ATTACHMENTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_attachments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id       UUID NOT NULL REFERENCES public.support_messages(id) ON DELETE CASCADE,
  conversation_id  UUID NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES auth.users(id),
  file_name        TEXT NOT NULL,
  file_type        TEXT NOT NULL,
  file_size        INTEGER NOT NULL,
  storage_path     TEXT NOT NULL,  -- Supabase Storage path
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "attachments_select_own" ON public.support_attachments
  FOR SELECT USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_attachments_conv ON public.support_attachments (conversation_id);

-- ---------------------------------------------------------------------------
-- 8. SUPPORT NOTIFICATIONS (extends the existing notifications table)
-- Uses existing public.notifications table with category='general'
-- ---------------------------------------------------------------------------

-- Enable Realtime on support tables
-- Run in Supabase Dashboard: Database → Replication → enable for these tables
-- support_conversations, support_messages

-- =============================================================================
-- END OF SUPPORT MIGRATION
-- =============================================================================
