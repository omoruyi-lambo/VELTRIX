-- =============================================================================
-- VELTRIX — Financial Database & Immutable Ledger Foundation
-- File: supabase/ledger-migration.sql
-- Run AFTER: supabase/migrations.sql
-- How to run: Supabase Dashboard → SQL Editor → New Query → paste → Run
--
-- IMPORTANT: This schema supports a future connection to authorised banking
-- providers. No real money movement is implemented here. Balances come from
-- an authorised banking provider — NOT from these tables.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. HELPERS
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;

-- ---------------------------------------------------------------------------
-- 1. SUPPORTED CURRENCIES
-- Reference table — not editable by customers.
-- Amounts stored as BIGINT (minor units: pence, cents, kobo).
-- Never use FLOAT for financial values.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supported_currencies (
  code           TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  symbol         TEXT NOT NULL,
  decimal_places SMALLINT NOT NULL DEFAULT 2,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.supported_currencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "currencies_select_public" ON public.supported_currencies
  FOR SELECT USING (TRUE);

INSERT INTO public.supported_currencies (code, name, symbol, decimal_places) VALUES
  ('GBP', 'British Pound Sterling', '£',  2),
  ('USD', 'United States Dollar',   '$',  2),
  ('EUR', 'Euro',                   '€',  2),
  ('CAD', 'Canadian Dollar',        'C$', 2),
  ('CHF', 'Swiss Franc',            'Fr', 2),
  ('NGN', 'Nigerian Naira',         '₦',  2),
  ('AUD', 'Australian Dollar',      'A$', 2),
  ('SGD', 'Singapore Dollar',       'S$', 2)
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. INSTITUTIONS
-- A financial institution onboarded onto VELTRIX.
-- Institution data is strictly isolated — customers never cross boundaries.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.institutions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name               TEXT NOT NULL,
  slug               TEXT NOT NULL UNIQUE,
  country_code       TEXT NOT NULL,
  operating_currency TEXT NOT NULL REFERENCES public.supported_currencies(code),
  status             TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','active','suspended','closed')),
  contact_email      TEXT,
  website            TEXT,
  metadata           JSONB NOT NULL DEFAULT '{}',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
-- No SELECT policy = customers cannot read institution records (service-role only)

DROP TRIGGER IF EXISTS institutions_updated_at ON public.institutions;
CREATE TRIGGER institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. INSTITUTION MEMBERS
-- Links auth.users to an institution with a role.
-- Customers cannot assign themselves admin/ops roles.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'institution_role') THEN
    CREATE TYPE public.institution_role AS ENUM
      ('customer','operations','approver','compliance','admin');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.institution_members (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role           public.institution_role NOT NULL DEFAULT 'customer',
  status         TEXT NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active','suspended','removed')),
  joined_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institution_id, user_id)
);
ALTER TABLE public.institution_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members_select_own" ON public.institution_members
  FOR SELECT USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS members_updated_at ON public.institution_members;
CREATE TRIGGER members_updated_at
  BEFORE UPDATE ON public.institution_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_members_user ON public.institution_members (user_id);
CREATE INDEX IF NOT EXISTS idx_members_inst ON public.institution_members (institution_id);

-- ---------------------------------------------------------------------------
-- 4. FINANCIAL ACCOUNTS
-- A financial account record within an institution.
-- This record does NOT prove a real bank account exists at a licensed bank.
-- Real balances come from an authorised banking provider.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.financial_accounts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id      UUID NOT NULL REFERENCES public.institutions(id),
  user_id             UUID NOT NULL REFERENCES auth.users(id),
  account_reference   TEXT NOT NULL UNIQUE,       -- e.g. VLX-00001-GBP
  account_type        TEXT NOT NULL
                        CHECK (account_type IN
                          ('current','savings','investment','escrow','suspense','internal')),
  currency_code       TEXT NOT NULL REFERENCES public.supported_currencies(code),
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','active','suspended','closed','frozen')),
  provider_account_id TEXT,                       -- ID assigned by external banking provider
  provider_reference  TEXT,
  masked_number       TEXT,                       -- display only e.g. ****4321
  display_name        TEXT,
  metadata            JSONB NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fin_accounts_select_own" ON public.financial_accounts
  FOR SELECT USING (auth.uid() = user_id);
-- Customers cannot INSERT, UPDATE or DELETE accounts

DROP TRIGGER IF EXISTS fin_accounts_updated_at ON public.financial_accounts;
CREATE TRIGGER fin_accounts_updated_at
  BEFORE UPDATE ON public.financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_fin_accounts_user ON public.financial_accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_fin_accounts_inst ON public.financial_accounts (institution_id);

-- ---------------------------------------------------------------------------
-- 5. ACCOUNT PERMISSIONS
-- Fine-grained access — e.g. a joint account signatory.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.account_permissions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id   UUID NOT NULL REFERENCES public.financial_accounts(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  can_view     BOOLEAN NOT NULL DEFAULT TRUE,
  can_initiate BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve  BOOLEAN NOT NULL DEFAULT FALSE,
  granted_by   UUID REFERENCES auth.users(id),
  granted_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, user_id)
);
ALTER TABLE public.account_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "account_permissions_select_own" ON public.account_permissions
  FOR SELECT USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. LEDGER ACCOUNTS (Chart of Accounts)
-- Every financial_account maps to one or more ledger_accounts.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ledger_accounts (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id       UUID NOT NULL REFERENCES public.institutions(id),
  financial_account_id UUID REFERENCES public.financial_accounts(id),
  account_code         TEXT NOT NULL,
  account_name         TEXT NOT NULL,
  account_type         TEXT NOT NULL
                         CHECK (account_type IN
                           ('asset','liability','equity','revenue','expense')),
  currency_code        TEXT NOT NULL REFERENCES public.supported_currencies(code),
  is_control           BOOLEAN NOT NULL DEFAULT FALSE,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institution_id, account_code, currency_code)
);
ALTER TABLE public.ledger_accounts ENABLE ROW LEVEL SECURITY;
-- No customer access — service-role only

CREATE INDEX IF NOT EXISTS idx_ledger_accounts_inst ON public.ledger_accounts (institution_id);

-- ---------------------------------------------------------------------------
-- 7. JOURNAL ENTRIES (immutable after posting)
-- Once status = 'posted' the row cannot be changed.
-- Corrections require a reversal entry — never silent edits.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id),
  reference      TEXT NOT NULL UNIQUE,            -- e.g. JNL-20260101-00001
  description    TEXT NOT NULL,
  currency_code  TEXT NOT NULL REFERENCES public.supported_currencies(code),
  status         TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft','posted','reversed','void')),
  entry_type     TEXT NOT NULL DEFAULT 'standard'
                   CHECK (entry_type IN ('standard','reversal','correction','system')),
  reversal_of    UUID REFERENCES public.journal_entries(id),
  value_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  posted_at      TIMESTAMPTZ,
  posted_by      UUID REFERENCES auth.users(id),
  created_by     UUID REFERENCES auth.users(id),
  metadata       JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
-- No customer access — service-role only

CREATE OR REPLACE FUNCTION public.prevent_posted_journal_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'posted' AND NEW.status <> 'reversed' THEN
    RAISE EXCEPTION
      '[VELTRIX] Posted journal entries are immutable. Create a reversal entry.';
  END IF;
  IF OLD.status IN ('reversed','void') THEN
    RAISE EXCEPTION
      '[VELTRIX] Reversed or void journal entries cannot be modified.';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS journal_entries_immutability ON public.journal_entries;
CREATE TRIGGER journal_entries_immutability
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.prevent_posted_journal_modification();

DROP TRIGGER IF EXISTS journal_entries_updated_at ON public.journal_entries;
CREATE TRIGGER journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_journal_entries_inst ON public.journal_entries (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_entries_status ON public.journal_entries (status);
CREATE INDEX IF NOT EXISTS idx_journal_entries_ref ON public.journal_entries (reference);

-- ---------------------------------------------------------------------------
-- 8. JOURNAL POSTINGS (always immutable)
-- Every posting is a debit or credit line.
-- SUM(debit amounts) must equal SUM(credit amounts) per journal entry.
-- This balance check is enforced at the application layer (ledger.js).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.journal_postings (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id     UUID NOT NULL REFERENCES public.journal_entries(id) ON DELETE RESTRICT,
  ledger_account_id    UUID NOT NULL REFERENCES public.ledger_accounts(id),
  financial_account_id UUID REFERENCES public.financial_accounts(id),
  entry_side           TEXT NOT NULL CHECK (entry_side IN ('debit','credit')),
  amount_minor         BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code        TEXT NOT NULL REFERENCES public.supported_currencies(code),
  description          TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.journal_postings ENABLE ROW LEVEL SECURITY;
-- No customer access — service-role only

CREATE OR REPLACE FUNCTION public.prevent_posting_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '[VELTRIX] Journal postings are immutable.';
END; $$;

DROP TRIGGER IF EXISTS journal_postings_immutable ON public.journal_postings;
CREATE TRIGGER journal_postings_immutable
  BEFORE UPDATE OR DELETE ON public.journal_postings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_posting_modification();

CREATE INDEX IF NOT EXISTS idx_postings_entry ON public.journal_postings (journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_postings_ledger ON public.journal_postings (ledger_account_id);
CREATE INDEX IF NOT EXISTS idx_postings_fin_account ON public.journal_postings (financial_account_id);

-- ---------------------------------------------------------------------------
-- 9. TRANSACTION REFERENCES (lifecycle + idempotency)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transaction_references (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id    UUID NOT NULL REFERENCES public.institutions(id),
  idempotency_key   TEXT NOT NULL UNIQUE,
  reference         TEXT NOT NULL UNIQUE,          -- e.g. TXN-20260101-00001
  transaction_type  TEXT NOT NULL
                      CHECK (transaction_type IN (
                        'deposit','withdrawal','transfer','fee',
                        'interest','adjustment','reversal','payment')),
  status            TEXT NOT NULL DEFAULT 'initiated'
                      CHECK (status IN (
                        'initiated','pending','processing',
                        'posted','failed','cancelled','reversed')),
  currency_code     TEXT NOT NULL REFERENCES public.supported_currencies(code),
  amount_minor      BIGINT NOT NULL CHECK (amount_minor > 0),
  source_account_id UUID REFERENCES public.financial_accounts(id),
  dest_account_id   UUID REFERENCES public.financial_accounts(id),
  journal_entry_id  UUID REFERENCES public.journal_entries(id),
  initiated_by      UUID REFERENCES auth.users(id),
  provider_ref      TEXT,
  provider_status   TEXT,
  failure_reason    TEXT,
  metadata          JSONB NOT NULL DEFAULT '{}',
  initiated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at      TIMESTAMPTZ,
  posted_at         TIMESTAMPTZ,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.transaction_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY "txn_references_select_own" ON public.transaction_references
  FOR SELECT USING (auth.uid() = initiated_by);
-- Customers cannot INSERT, UPDATE or DELETE transaction records

CREATE OR REPLACE FUNCTION public.validate_txn_state_transition()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE valid_next TEXT[];
BEGIN
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;
  valid_next := CASE OLD.status
    WHEN 'initiated'   THEN ARRAY['pending','cancelled','failed']
    WHEN 'pending'     THEN ARRAY['processing','cancelled','failed']
    WHEN 'processing'  THEN ARRAY['posted','failed']
    WHEN 'posted'      THEN ARRAY['reversed']
    ELSE ARRAY[]::TEXT[]
  END;
  IF NOT (NEW.status = ANY(valid_next)) THEN
    RAISE EXCEPTION '[VELTRIX] Invalid transaction state transition: % → %',
      OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS txn_state_guard ON public.transaction_references;
CREATE TRIGGER txn_state_guard
  BEFORE UPDATE OF status ON public.transaction_references
  FOR EACH ROW EXECUTE FUNCTION public.validate_txn_state_transition();

DROP TRIGGER IF EXISTS txn_updated_at ON public.transaction_references;
CREATE TRIGGER txn_updated_at
  BEFORE UPDATE ON public.transaction_references
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_txn_idempotency ON public.transaction_references (idempotency_key);
CREATE INDEX IF NOT EXISTS idx_txn_inst ON public.transaction_references (institution_id, initiated_at DESC);
CREATE INDEX IF NOT EXISTS idx_txn_source ON public.transaction_references (source_account_id);

-- ---------------------------------------------------------------------------
-- 10. APPROVAL REQUESTS (maker-checker workflow)
-- The person creating a request cannot approve their own request.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.approval_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id       UUID NOT NULL REFERENCES public.institutions(id),
  request_type         TEXT NOT NULL
                         CHECK (request_type IN (
                           'manual_adjustment','account_creation','account_closure',
                           'limit_change','reversal','fee_waiver','other')),
  status               TEXT NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','approved','rejected','expired','cancelled')),
  title                TEXT NOT NULL,
  description          TEXT NOT NULL,
  amount_minor         BIGINT,
  currency_code        TEXT REFERENCES public.supported_currencies(code),
  financial_account_id UUID REFERENCES public.financial_accounts(id),
  supporting_ref       TEXT,
  requested_by         UUID NOT NULL REFERENCES auth.users(id),
  reviewed_by          UUID REFERENCES auth.users(id),
  reviewed_at          TIMESTAMPTZ,
  expires_at           TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '48 hours'),
  metadata             JSONB NOT NULL DEFAULT '{}',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
-- No customer access — ops/approvers via service-role only

CREATE OR REPLACE FUNCTION public.validate_maker_checker()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reviewed_by IS NOT NULL AND NEW.reviewed_by = NEW.requested_by THEN
    RAISE EXCEPTION
      '[VELTRIX] Maker-checker violation: a request cannot be approved by its creator.';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS approval_maker_checker ON public.approval_requests;
CREATE TRIGGER approval_maker_checker
  BEFORE INSERT OR UPDATE ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.validate_maker_checker();

DROP TRIGGER IF EXISTS approval_requests_updated_at ON public.approval_requests;
CREATE TRIGGER approval_requests_updated_at
  BEFORE UPDATE ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 11. APPROVAL ACTIONS (immutable log of every approval step)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.approval_actions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id UUID NOT NULL REFERENCES public.approval_requests(id),
  action              TEXT NOT NULL
                        CHECK (action IN ('submitted','approved','rejected','cancelled','expired')),
  performed_by        UUID NOT NULL REFERENCES auth.users(id),
  note                TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.approval_actions ENABLE ROW LEVEL SECURITY;
-- No customer access

CREATE OR REPLACE FUNCTION public.prevent_approval_action_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '[VELTRIX] Approval actions are immutable.'; END; $$;

DROP TRIGGER IF EXISTS approval_actions_immutable ON public.approval_actions;
CREATE TRIGGER approval_actions_immutable
  BEFORE UPDATE OR DELETE ON public.approval_actions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_approval_action_modification();

CREATE INDEX IF NOT EXISTS idx_approval_actions_req ON public.approval_actions (approval_request_id);

-- ---------------------------------------------------------------------------
-- 12. AUDIT LOGS (immutable event trail)
-- Written by server-side service-role operations only.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID REFERENCES public.institutions(id),
  event_type     TEXT NOT NULL,
  entity_type    TEXT,
  entity_id      UUID,
  actor_id       UUID REFERENCES auth.users(id),
  actor_role     TEXT,
  source         TEXT NOT NULL DEFAULT 'system'
                   CHECK (source IN ('system','provider','user','admin','scheduler')),
  description    TEXT NOT NULL,
  before_state   JSONB,
  after_state    JSONB,
  ip_address     TEXT,
  user_agent     TEXT,
  metadata       JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
-- No customer access — compliance/service-role only
GRANT SELECT, INSERT ON TABLE public.audit_logs TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_audit_modification()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '[VELTRIX] Audit logs are immutable.'; END; $$;

DROP TRIGGER IF EXISTS audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_modification();

CREATE INDEX IF NOT EXISTS idx_audit_inst ON public.audit_logs (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON public.audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_event ON public.audit_logs (event_type, created_at DESC);

-- ---------------------------------------------------------------------------
-- 13. RECONCILIATION RECORDS
-- Tracks periodic reconciliation between internal ledger and provider data.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reconciliation_records (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id         UUID NOT NULL REFERENCES public.institutions(id),
  financial_account_id   UUID NOT NULL REFERENCES public.financial_accounts(id),
  currency_code          TEXT NOT NULL REFERENCES public.supported_currencies(code),
  reconciliation_date    DATE NOT NULL,
  ledger_balance_minor   BIGINT,
  provider_balance_minor BIGINT,
  status                 TEXT NOT NULL DEFAULT 'open'
                           CHECK (status IN ('open','matched','discrepancy','resolved')),
  notes                  TEXT,
  performed_by           UUID REFERENCES auth.users(id),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.reconciliation_records ENABLE ROW LEVEL SECURITY;
-- Service-role access only

CREATE INDEX IF NOT EXISTS idx_recon_inst ON public.reconciliation_records (institution_id, reconciliation_date DESC);

-- ---------------------------------------------------------------------------
-- 14. PROVIDER INTEGRATION REGISTRY
-- Non-sensitive config only. Credentials stored in Supabase Vault or
-- an external secret manager — NEVER in this table.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.provider_integrations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id    UUID NOT NULL REFERENCES public.institutions(id),
  provider_type     TEXT NOT NULL
                      CHECK (provider_type IN
                        ('banking','payment','trading','market_data','investment','kyc')),
  provider_name     TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','testing','active','disabled','error')),
  base_url          TEXT,
  webhook_secret_ref TEXT,  -- reference to a Vault secret — NOT the secret itself
  config            JSONB NOT NULL DEFAULT '{}',
  last_health_check TIMESTAMPTZ,
  health_status     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.provider_integrations ENABLE ROW LEVEL SECURITY;
-- Service-role access only

DROP TRIGGER IF EXISTS provider_integrations_updated_at ON public.provider_integrations;
CREATE TRIGGER provider_integrations_updated_at
  BEFORE UPDATE ON public.provider_integrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 15. BALANCE SNAPSHOTS
-- Cached balances from authorised providers.
-- Only populated by server-side operations after provider verification.
-- Customers cannot modify this table.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.balance_snapshots (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  financial_account_id UUID NOT NULL REFERENCES public.financial_accounts(id) ON DELETE CASCADE,
  currency_code        TEXT NOT NULL REFERENCES public.supported_currencies(code),
  available_minor      BIGINT,
  pending_minor        BIGINT,
  booked_minor         BIGINT,
  source               TEXT NOT NULL DEFAULT 'provider'
                         CHECK (source IN ('provider','ledger','manual')),
  provider_verified_at TIMESTAMPTZ,
  snapshot_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.balance_snapshots ENABLE ROW LEVEL SECURITY;

-- Customers can read their own balance snapshots
CREATE POLICY "balance_snapshots_select_own" ON public.balance_snapshots
  FOR SELECT USING (
    auth.uid() IN (
      SELECT user_id FROM public.financial_accounts
      WHERE id = balance_snapshots.financial_account_id
    )
  );
-- Customers cannot INSERT, UPDATE or DELETE balance snapshots

CREATE INDEX IF NOT EXISTS idx_balance_snapshots_account ON public.balance_snapshots (financial_account_id, snapshot_at DESC);

-- =============================================================================
-- SCHEMA COMPLETE
--
-- Tables created:
--   supported_currencies, institutions, institution_members,
--   financial_accounts, account_permissions,
--   ledger_accounts, journal_entries, journal_postings,
--   transaction_references,
--   approval_requests, approval_actions,
--   audit_logs, reconciliation_records,
--   provider_integrations, balance_snapshots
--
-- Immutability enforced on:
--   journal_entries (after posting), journal_postings,
--   approval_actions, audit_logs
--
-- State machines enforced on:
--   transaction_references (initiated→pending→processing→posted→reversed)
--   journal_entries (draft→posted→reversed)
--
-- Maker-checker enforced on: approval_requests
-- RLS enabled on: all 15 tables
-- =============================================================================
