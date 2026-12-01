-- 001_schema.sql
-- TSL Season 3 Live Cricket Auction Platform
-- All monetary values are stored in integer rupees (BIGINT) to avoid floating-point errors
-- and 32-bit integer overflow (6 teams * 100 Cr = 6,000,000,000 rupees).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Teams
CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL UNIQUE,
  captain_name text NOT NULL,
  logo_url text,
  primary_color text DEFAULT '#38bdf8',
  starting_purse bigint NOT NULL DEFAULT 1000000000,
  remaining_purse bigint NOT NULL DEFAULT 1000000000,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teams_starting_purse_chk CHECK (starting_purse = 1000000000),
  CONSTRAINT teams_remaining_purse_chk CHECK (remaining_purse >= 0 AND remaining_purse <= starting_purse)
);

-- 2. User Profiles (Admin + 6 Predefined Captains)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  role text NOT NULL CHECK (role IN ('admin', 'captain')),
  team_id uuid REFERENCES public.teams(id) ON DELETE RESTRICT,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_role_team_chk CHECK (
    (role = 'captain' AND team_id IS NOT NULL) OR
    (role = 'admin' AND team_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_one_captain_per_team_idx
  ON public.profiles (team_id)
  WHERE role = 'captain';

-- 3. Players
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  alt_name text,
  department text NOT NULL,
  academic_year text NOT NULL CHECK (academic_year IN ('4th Year', '3rd Year', '2nd Year', '1st Year')),
  cricket_role text NOT NULL,
  category text CHECK (category IN ('A+', 'A', 'B+', 'B') OR category IS NULL),
  photo_url text,
  base_price bigint NOT NULL DEFAULT 10000000 CHECK (base_price > 0),
  auction_status text NOT NULL DEFAULT 'pending'
    CHECK (auction_status IN ('pending', 'active', 'sold', 'unsold', 'skipped')),
  assigned_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  sold_price bigint CHECK (sold_price IS NULL OR sold_price > 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS players_status_idx ON public.players (auction_status);
CREATE INDEX IF NOT EXISTS players_year_category_idx ON public.players (academic_year, category);
CREATE INDEX IF NOT EXISTS players_assigned_team_idx ON public.players (assigned_team_id);

-- 4. Auction Configuration (Singleton)
CREATE TABLE IF NOT EXISTS public.auction_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  default_base_price bigint NOT NULL DEFAULT 10000000 CHECK (default_base_price > 0),
  default_bid_increment bigint NOT NULL DEFAULT 5000000 CHECK (default_bid_increment > 0),
  timer_duration_seconds integer NOT NULL DEFAULT 30 CHECK (timer_duration_seconds >= 5 AND timer_duration_seconds <= 300),
  max_squad_size integer CHECK (max_squad_size IS NULL OR max_squad_size > 0),
  allow_unsold_reauction boolean NOT NULL DEFAULT true,
  auction_phase text NOT NULL DEFAULT 'not_started'
    CHECK (auction_phase IN ('not_started', 'live', 'paused', 'completed')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Live Auction State (Singleton)
CREATE TABLE IF NOT EXISTS public.auction_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  current_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'idle'
    CHECK (status IN ('idle', 'open', 'paused', 'sold', 'unsold', 'completed')),
  current_highest_bid bigint NOT NULL DEFAULT 0 CHECK (current_highest_bid >= 0),
  highest_bid_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  bid_increment bigint NOT NULL DEFAULT 5000000 CHECK (bid_increment > 0),
  timer_ends_at timestamptz,
  version bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Immutable Bid Ledger
CREATE TABLE IF NOT EXISTS public.bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  captain_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount bigint NOT NULL CHECK (amount > 0),
  is_valid boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bids_player_created_idx ON public.bids (player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS bids_team_created_idx ON public.bids (team_id, created_at DESC);

-- 7. Purchases (Supports audited undo without deleting records)
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE RESTRICT,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  final_price bigint NOT NULL CHECK (final_price > 0),
  is_reversed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS purchases_active_player_uidx
  ON public.purchases (player_id)
  WHERE is_reversed = false;

CREATE INDEX IF NOT EXISTS purchases_team_idx
  ON public.purchases (team_id)
  WHERE is_reversed = false;

-- 8. Immutable Audit Trail
CREATE TABLE IF NOT EXISTS public.auction_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  actor_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  reason text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auction_events_created_idx ON public.auction_events (created_at DESC);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_players_updated_at ON public.players;
CREATE TRIGGER trg_players_updated_at
  BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_auction_config_updated_at ON public.auction_config;
CREATE TRIGGER trg_auction_config_updated_at
  BEFORE UPDATE ON public.auction_config
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_auction_state_updated_at ON public.auction_state;
CREATE TRIGGER trg_auction_state_updated_at
  BEFORE UPDATE ON public.auction_state
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Enable Supabase Realtime replication on live tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE
        public.teams,
        public.players,
        public.auction_config,
        public.auction_state,
        public.bids,
        public.purchases,
        public.auction_events;
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END;
$$;
