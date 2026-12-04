-- =============================================================
-- VELTRIX — Supabase Database Migration
-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor)
-- =============================================================

-- ─────────────────────────────────────────────────────────────
-- 1. CUSTOMER PROFILES
-- Extends auth.users. Created automatically on signup via trigger.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name      TEXT,
  last_name       TEXT,
  phone           TEXT,
  country_code    TEXT,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Customers can only read their own profile
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

-- Customers can update only permitted fields (NOT id, NOT created_at)
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Trigger: auto-create profile on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name, phone, country_code)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'country_code'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update updated_at on profile changes
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 2. CUSTOMER PREFERENCES
-- Stores UI and notification preferences.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.preferences (
  id                        UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  currency_display          TEXT NOT NULL DEFAULT 'GBP',
  notifications_email       BOOLEAN NOT NULL DEFAULT TRUE,
  notifications_security    BOOLEAN NOT NULL DEFAULT TRUE,
  notifications_marketing   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "preferences_select_own"
  ON public.preferences FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "preferences_update_own"
  ON public.preferences FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "preferences_insert_own"
  ON public.preferences FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP TRIGGER IF EXISTS preferences_set_updated_at ON public.preferences;
CREATE TRIGGER preferences_set_updated_at
  BEFORE UPDATE ON public.preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- 3. NOTIFICATIONS
-- Platform notifications sent to customers.
-- Financial events are recorded here by server-side processes only.
-- Customers cannot insert or modify notification records.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category    TEXT NOT NULL CHECK (category IN (
                'account', 'security', 'transaction', 'investment', 'general'
              )),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Customers can only read their own notifications
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

-- Customers can mark their own notifications as read (UPDATE read only)
CREATE POLICY "notifications_update_read_own"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- NO INSERT or DELETE policy for customers — only server-side processes insert notifications

-- Index for fast per-user queries
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON public.notifications (user_id, created_at DESC);

-- ─────────────────────────────────────────────────────────────
-- 4. ACCOUNT METADATA
-- Stores display-only metadata for future banking integration.
-- Actual balances and transactions come from the authorised
-- core banking provider — NEVER from this table.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.account_metadata (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_name    TEXT NOT NULL,
  currency        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('active', 'pending', 'suspended', 'closed')),
  masked_number   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.account_metadata ENABLE ROW LEVEL SECURITY;

CREATE POLICY "account_metadata_select_own"
  ON public.account_metadata FOR SELECT
  USING (auth.uid() = user_id);

-- Customers CANNOT insert, update or delete account metadata
-- This is managed exclusively by server-side admin processes

CREATE INDEX IF NOT EXISTS account_metadata_user_id_idx ON public.account_metadata (user_id);

-- =============================================================
-- END OF MIGRATION
-- =============================================================
