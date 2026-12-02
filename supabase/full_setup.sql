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
  default_bid_increment bigint NOT NULL DEFAULT 1000000 CHECK (default_bid_increment > 0),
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
  bid_increment bigint NOT NULL DEFAULT 1000000 CHECK (bid_increment > 0),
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

-- 002_rls.sql
-- Strict Row Level Security (RLS) policies + Storage bucket policies

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auction_events ENABLE ROW LEVEL SECURITY;

-- Helper: check whether current auth user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE auth_user_id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Public read-only access for spectators, captains, and admin
CREATE POLICY teams_public_select ON public.teams
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY players_public_select ON public.players
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY auction_config_public_select ON public.auction_config
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY auction_state_public_select ON public.auction_state
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY bids_public_select ON public.bids
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY purchases_public_select ON public.purchases
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY auction_events_public_select ON public.auction_events
  FOR SELECT TO anon, authenticated USING (true);

-- Profiles: users can view their own profile; admins can view all
CREATE POLICY profiles_self_or_admin_select ON public.profiles
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = auth_user_id OR public.is_admin());

-- Admin-only Player Management (captains & public cannot insert/edit/delete players)
CREATE POLICY players_admin_insert ON public.players
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY players_admin_update ON public.players
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY players_admin_delete ON public.players
  FOR DELETE TO authenticated
  USING (
    public.is_admin()
    AND auction_status = 'pending'
    AND NOT EXISTS (SELECT 1 FROM public.bids b WHERE b.player_id = players.id)
    AND NOT EXISTS (SELECT 1 FROM public.purchases p WHERE p.player_id = players.id)
  );

-- Note: Direct INSERT/UPDATE/DELETE on teams, profiles, auction_config, auction_state,
-- bids, purchases, and auction_events are intentionally denied to anon and captain roles.
-- All state transitions execute exclusively through SECURITY DEFINER RPC functions.

-- Storage bucket for player photos (optional photos uploaded by admin)
INSERT INTO storage.buckets (id, name, public)
VALUES ('player-photos', 'player-photos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read player photos" ON storage.objects;
CREATE POLICY "Public read player photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'player-photos');

DROP POLICY IF EXISTS "Admin upload player photos" ON storage.objects;
CREATE POLICY "Admin upload player photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'player-photos' AND public.is_admin());

DROP POLICY IF EXISTS "Admin update player photos" ON storage.objects;
CREATE POLICY "Admin update player photos"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'player-photos' AND public.is_admin());

DROP POLICY IF EXISTS "Admin delete player photos" ON storage.objects;
CREATE POLICY "Admin delete player photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'player-photos' AND public.is_admin());

-- 003_rpc_bidding.sql
-- Atomic, lock-protected PostgreSQL RPCs for bidding, settlement, undo, and admin control.

CREATE OR REPLACE FUNCTION public._require_admin()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED: Login required' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE auth_user_id = auth.uid();

  IF NOT FOUND OR v_profile.role <> 'admin' THEN
    RAISE EXCEPTION 'FORBIDDEN: Administrator role required' USING ERRCODE = 'P0001';
  END IF;

  RETURN v_profile;
END;
$$;

-- 1. Atomic Captain Bid Placement
CREATE OR REPLACE FUNCTION public.place_bid(
  p_player_id uuid,
  p_expected_version bigint,
  p_bid_amount bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles;
  v_state public.auction_state;
  v_config public.auction_config;
  v_player public.players;
  v_team public.teams;
  v_required_min bigint;
  v_squad_count integer;
  v_bid_id uuid;
  v_new_timer timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED: You must be signed in to place a bid' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE auth_user_id = auth.uid();

  IF NOT FOUND OR v_profile.role <> 'captain' OR v_profile.team_id IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN: Only assigned team captains can place bids' USING ERRCODE = 'P0001';
  END IF;

  -- Lock singleton auction_state first (deterministic lock ordering: state -> player -> team)
  SELECT * INTO v_state
  FROM public.auction_state
  WHERE id = 1
  FOR UPDATE;

  IF v_state.status <> 'open' THEN
    RAISE EXCEPTION 'AUCTION_NOT_OPEN: Bidding is not currently open (status: %)', v_state.status USING ERRCODE = 'P0001';
  END IF;

  IF v_state.current_player_id IS NULL OR v_state.current_player_id <> p_player_id THEN
    RAISE EXCEPTION 'PLAYER_MISMATCH: Selected player is not currently on the auction block' USING ERRCODE = 'P0001';
  END IF;

  IF v_state.version <> p_expected_version THEN
    RAISE EXCEPTION 'STALE_BID: Another bid or state change just occurred. Please review the latest price.' USING ERRCODE = 'P0001';
  END IF;

  IF v_state.highest_bid_team_id = v_profile.team_id THEN
    RAISE EXCEPTION 'ALREADY_LEADING: Your team already holds the highest bid' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_player
  FROM public.players
  WHERE id = p_player_id
  FOR UPDATE;

  IF NOT FOUND OR v_player.auction_status <> 'active' THEN
    RAISE EXCEPTION 'PLAYER_NOT_ACTIVE: Player is not active for bidding' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1;

  IF v_state.highest_bid_team_id IS NULL THEN
    v_required_min := v_player.base_price;
  ELSE
    v_required_min := v_state.current_highest_bid + v_state.bid_increment;
  END IF;

  IF p_bid_amount < v_required_min THEN
    RAISE EXCEPTION 'BID_TOO_LOW: Minimum valid bid is % rupees', v_required_min USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_team
  FROM public.teams
  WHERE id = v_profile.team_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM_NOT_FOUND: Assigned team record missing' USING ERRCODE = 'P0001';
  END IF;

  IF v_team.remaining_purse < p_bid_amount THEN
    RAISE EXCEPTION 'INSUFFICIENT_PURSE: Remaining purse (%) is less than bid (%)', v_team.remaining_purse, p_bid_amount USING ERRCODE = 'P0001';
  END IF;

  IF v_config.max_squad_size IS NOT NULL THEN
    SELECT COUNT(*) INTO v_squad_count
    FROM public.purchases
    WHERE team_id = v_team.id AND is_reversed = false;

    IF v_squad_count >= v_config.max_squad_size THEN
      RAISE EXCEPTION 'SQUAD_FULL: Your team has reached the maximum squad size (%)', v_config.max_squad_size USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_new_timer := CASE
    WHEN v_config.timer_duration_seconds IS NOT NULL THEN now() + make_interval(secs => v_config.timer_duration_seconds)
    ELSE NULL
  END;

  INSERT INTO public.bids (player_id, team_id, captain_profile_id, amount, is_valid)
  VALUES (p_player_id, v_team.id, v_profile.id, p_bid_amount, true)
  RETURNING id INTO v_bid_id;

  UPDATE public.auction_state
  SET
    current_highest_bid = p_bid_amount,
    highest_bid_team_id = v_team.id,
    timer_ends_at = v_new_timer,
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, team_id, details)
  VALUES (
    'BID_ACCEPTED',
    v_profile.id,
    p_player_id,
    v_team.id,
    jsonb_build_object(
      'bid_id', v_bid_id,
      'amount', p_bid_amount,
      'previous_highest_bid', v_state.current_highest_bid,
      'previous_team_id', v_state.highest_bid_team_id,
      'version', v_state.version + 1
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'bid_id', v_bid_id,
    'amount', p_bid_amount,
    'team_id', v_team.id,
    'version', v_state.version + 1
  );
END;
$$;

-- 2. Admin: Select Player onto the Stage
CREATE OR REPLACE FUNCTION public.admin_select_player(
  p_player_id uuid,
  p_base_price_override bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_player public.players;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.status = 'open' THEN
    RAISE EXCEPTION 'BIDDING_OPEN: Pause or settle the current player before selecting another' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.status = 'completed' THEN
    RAISE EXCEPTION 'AUCTION_COMPLETED: Auction is already completed' USING ERRCODE = 'P0001';
  END IF;

  -- Return any previous unselected active player back to pending
  IF v_state.current_player_id IS NOT NULL AND v_state.current_player_id <> p_player_id THEN
    UPDATE public.players
    SET auction_status = 'pending'
    WHERE id = v_state.current_player_id AND auction_status = 'active';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND: Player does not exist' USING ERRCODE = 'P0001';
  END IF;
  IF v_player.auction_status = 'sold' THEN
    RAISE EXCEPTION 'ALREADY_SOLD: Player has already been sold' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.players
  SET
    auction_status = 'active',
    base_price = COALESCE(p_base_price_override, base_price)
  WHERE id = p_player_id;

  UPDATE public.auction_state
  SET
    current_player_id = p_player_id,
    status = 'paused',
    current_highest_bid = 0,
    highest_bid_team_id = NULL,
    timer_ends_at = NULL,
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES (
    'PLAYER_SELECTED',
    v_admin.id,
    p_player_id,
    jsonb_build_object('base_price', COALESCE(p_base_price_override, v_player.base_price))
  );

  RETURN jsonb_build_object('ok', true, 'player_id', p_player_id);
END;
$$;

-- 3. Admin: Open / Start Bidding
CREATE OR REPLACE FUNCTION public.admin_open_bidding()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_config public.auction_config;
  v_player public.players;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.current_player_id IS NULL THEN
    RAISE EXCEPTION 'NO_PLAYER_SELECTED: Select a player before starting bidding' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.status IN ('sold', 'unsold', 'completed') THEN
    RAISE EXCEPTION 'INVALID_STATE: Cannot open bidding from status %', v_state.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = v_state.current_player_id FOR UPDATE;
  IF NOT FOUND OR v_player.auction_status <> 'active' THEN
    RAISE EXCEPTION 'PLAYER_NOT_ACTIVE: Selected player is not active' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1 FOR UPDATE;

  UPDATE public.auction_config
  SET auction_phase = 'live'
  WHERE id = 1;

  UPDATE public.auction_state
  SET
    status = 'open',
    timer_ends_at = now() + make_interval(secs => v_config.timer_duration_seconds),
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES ('BIDDING_OPENED', v_admin.id, v_state.current_player_id, jsonb_build_object('version', v_state.version + 1));

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 4. Admin: Pause Bidding
CREATE OR REPLACE FUNCTION public.admin_pause_bidding()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
BEGIN
  v_admin := public._require_admin();
  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;

  IF v_state.status <> 'open' THEN
    RAISE EXCEPTION 'NOT_OPEN: Bidding is not currently open' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.auction_state
  SET status = 'paused', timer_ends_at = NULL, version = version + 1
  WHERE id = 1;

  UPDATE public.auction_config SET auction_phase = 'paused' WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES ('BIDDING_PAUSED', v_admin.id, v_state.current_player_id, jsonb_build_object('highest_bid', v_state.current_highest_bid));

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 5. Admin: Mark Player SOLD (Atomic Purse Deduction + Squad Assignment)
CREATE OR REPLACE FUNCTION public.admin_mark_sold(p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_player public.players;
  v_team public.teams;
  v_config public.auction_config;
  v_purchase_id uuid;
  v_squad_count integer;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.current_player_id IS NULL OR v_state.current_player_id <> p_player_id THEN
    RAISE EXCEPTION 'PLAYER_MISMATCH: Selected player does not match current stage player' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.status NOT IN ('open', 'paused') THEN
    RAISE EXCEPTION 'INVALID_STATE: Bidding must be open or paused to mark SOLD (status: %)', v_state.status USING ERRCODE = 'P0001';
  END IF;
  IF v_state.highest_bid_team_id IS NULL OR v_state.current_highest_bid <= 0 THEN
    RAISE EXCEPTION 'NO_WINNING_BID: Cannot mark SOLD without a valid bid' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND OR v_player.auction_status <> 'active' THEN
    RAISE EXCEPTION 'PLAYER_NOT_ACTIVE: Player is already settled or inactive' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.current_highest_bid < v_player.base_price THEN
    RAISE EXCEPTION 'BELOW_BASE_PRICE: Winning bid is below base price' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_team FROM public.teams WHERE id = v_state.highest_bid_team_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TEAM_NOT_FOUND: Winning team not found' USING ERRCODE = 'P0001';
  END IF;
  IF v_team.remaining_purse < v_state.current_highest_bid THEN
    RAISE EXCEPTION 'INSUFFICIENT_PURSE: Winning team purse (%) cannot cover bid (%)', v_team.remaining_purse, v_state.current_highest_bid USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1;
  IF v_config.max_squad_size IS NOT NULL THEN
    SELECT COUNT(*) INTO v_squad_count
    FROM public.purchases
    WHERE team_id = v_team.id AND is_reversed = false;

    IF v_squad_count >= v_config.max_squad_size THEN
      RAISE EXCEPTION 'SQUAD_FULL: Winning team squad is already full' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.purchases (player_id, team_id, final_price, is_reversed)
  VALUES (p_player_id, v_team.id, v_state.current_highest_bid, false)
  RETURNING id INTO v_purchase_id;

  UPDATE public.teams
  SET remaining_purse = remaining_purse - v_state.current_highest_bid
  WHERE id = v_team.id;

  UPDATE public.players
  SET
    auction_status = 'sold',
    assigned_team_id = v_team.id,
    sold_price = v_state.current_highest_bid
  WHERE id = p_player_id;

  UPDATE public.auction_state
  SET
    status = 'sold',
    timer_ends_at = NULL,
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, team_id, details)
  VALUES (
    'PLAYER_SOLD',
    v_admin.id,
    p_player_id,
    v_team.id,
    jsonb_build_object(
      'purchase_id', v_purchase_id,
      'final_price', v_state.current_highest_bid,
      'remaining_purse_after', v_team.remaining_purse - v_state.current_highest_bid
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'purchase_id', v_purchase_id,
    'team_id', v_team.id,
    'final_price', v_state.current_highest_bid
  );
END;
$$;

-- 6. Admin: Mark Player UNSOLD (Zero Deduction, Preserves Bid History)
CREATE OR REPLACE FUNCTION public.admin_mark_unsold(p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_player public.players;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.current_player_id IS NULL OR v_state.current_player_id <> p_player_id THEN
    RAISE EXCEPTION 'PLAYER_MISMATCH: Selected player does not match current stage player' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.status NOT IN ('open', 'paused') THEN
    RAISE EXCEPTION 'INVALID_STATE: Cannot mark UNSOLD from status %', v_state.status USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  IF NOT FOUND OR v_player.auction_status <> 'active' THEN
    RAISE EXCEPTION 'PLAYER_NOT_ACTIVE: Player is not active' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.players
  SET auction_status = 'unsold'
  WHERE id = p_player_id;

  UPDATE public.auction_state
  SET
    status = 'unsold',
    timer_ends_at = NULL,
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES (
    'PLAYER_UNSOLD',
    v_admin.id,
    p_player_id,
    jsonb_build_object('last_highest_bid', v_state.current_highest_bid)
  );

  RETURN jsonb_build_object('ok', true, 'player_id', p_player_id);
END;
$$;

-- 7. Admin: Skip Current Player
CREATE OR REPLACE FUNCTION public.admin_skip_player(p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_player public.players;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.current_player_id IS NULL OR v_state.current_player_id <> p_player_id THEN
    RAISE EXCEPTION 'PLAYER_MISMATCH: Player is not on stage' USING ERRCODE = 'P0001';
  END IF;
  IF v_state.status NOT IN ('open', 'paused') THEN
    RAISE EXCEPTION 'INVALID_STATE: Only open/paused players can be skipped' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;
  UPDATE public.players SET auction_status = 'skipped' WHERE id = p_player_id;

  UPDATE public.auction_state
  SET
    current_player_id = NULL,
    status = 'idle',
    current_highest_bid = 0,
    highest_bid_team_id = NULL,
    timer_ends_at = NULL,
    version = version + 1
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES ('PLAYER_SKIPPED', v_admin.id, p_player_id, '{}'::jsonb);

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 8. Admin: Return Eligible Unsold / Skipped Player to Pending Queue
CREATE OR REPLACE FUNCTION public.admin_requeue_player(p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_config public.auction_config;
  v_player public.players;
BEGIN
  v_admin := public._require_admin();
  SELECT * INTO v_config FROM public.auction_config WHERE id = 1;
  SELECT * INTO v_player FROM public.players WHERE id = p_player_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAYER_NOT_FOUND: Player not found' USING ERRCODE = 'P0001';
  END IF;
  IF v_player.auction_status = 'unsold' AND NOT v_config.allow_unsold_reauction THEN
    RAISE EXCEPTION 'REAUCTION_DISABLED: Unsold player re-auction is disabled in configuration' USING ERRCODE = 'P0001';
  END IF;
  IF v_player.auction_status NOT IN ('unsold', 'skipped') THEN
    RAISE EXCEPTION 'INVALID_STATUS: Only unsold or skipped players can return to auction' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.players
  SET auction_status = 'pending'
  WHERE id = p_player_id;

  INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, details)
  VALUES ('PLAYER_REQUEUED', v_admin.id, p_player_id, jsonb_build_object('from_status', v_player.auction_status));

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 9. Admin: Compensating Undo of Last Transaction (Sold or Unsold)
CREATE OR REPLACE FUNCTION public.admin_undo_last_transaction(p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_last_event public.auction_events;
  v_purchase public.purchases;
  v_team public.teams;
BEGIN
  v_admin := public._require_admin();

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'REASON_REQUIRED: A non-empty audit reason is required to undo a transaction' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;

  SELECT * INTO v_last_event
  FROM public.auction_events
  WHERE event_type IN ('PLAYER_SOLD', 'PLAYER_UNSOLD')
    AND NOT EXISTS (
      SELECT 1 FROM public.auction_events u
      WHERE u.event_type = 'AUCTION_UNDO'
        AND (u.details->>'reverted_event_id')::uuid = auction_events.id
    )
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOTHING_TO_UNDO: No eligible SOLD or UNSOLD transaction found to undo' USING ERRCODE = 'P0001';
  END IF;

  IF v_last_event.event_type = 'PLAYER_SOLD' THEN
    SELECT * INTO v_purchase
    FROM public.purchases
    WHERE player_id = v_last_event.player_id
      AND is_reversed = false
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PURCHASE_NOT_FOUND: Active purchase record missing' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_team FROM public.teams WHERE id = v_purchase.team_id FOR UPDATE;

    UPDATE public.purchases SET is_reversed = true WHERE id = v_purchase.id;

    UPDATE public.teams
    SET remaining_purse = remaining_purse + v_purchase.final_price
    WHERE id = v_team.id;

    UPDATE public.players
    SET
      auction_status = 'pending',
      assigned_team_id = NULL,
      sold_price = NULL
    WHERE id = v_last_event.player_id;

    UPDATE public.auction_state
    SET
      current_player_id = NULL,
      status = 'idle',
      current_highest_bid = 0,
      highest_bid_team_id = NULL,
      timer_ends_at = NULL,
      version = version + 1
    WHERE id = 1;

    INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, team_id, reason, details)
    VALUES (
      'AUCTION_UNDO',
      v_admin.id,
      v_last_event.player_id,
      v_team.id,
      btrim(p_reason),
      jsonb_build_object(
        'reverted_event_id', v_last_event.id,
        'reverted_event_type', 'PLAYER_SOLD',
        'refunded_amount', v_purchase.final_price,
        'purchase_id', v_purchase.id
      )
    );
  ELSE
    -- Undo PLAYER_UNSOLD
    UPDATE public.players
    SET auction_status = 'pending'
    WHERE id = v_last_event.player_id AND auction_status = 'unsold';

    UPDATE public.auction_state
    SET
      current_player_id = NULL,
      status = 'idle',
      current_highest_bid = 0,
      highest_bid_team_id = NULL,
      timer_ends_at = NULL,
      version = version + 1
    WHERE id = 1;

    INSERT INTO public.auction_events (event_type, actor_profile_id, player_id, reason, details)
    VALUES (
      'AUCTION_UNDO',
      v_admin.id,
      v_last_event.player_id,
      btrim(p_reason),
      jsonb_build_object(
        'reverted_event_id', v_last_event.id,
        'reverted_event_type', 'PLAYER_UNSOLD'
      )
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'reverted_event_id', v_last_event.id);
END;
$$;

-- 10. Admin: Update Auction Rules & Bid Increment
CREATE OR REPLACE FUNCTION public.admin_update_auction_config(
  p_default_base_price bigint DEFAULT NULL,
  p_bid_increment bigint DEFAULT NULL,
  p_timer_duration_seconds integer DEFAULT NULL,
  p_max_squad_size integer DEFAULT NULL,
  p_clear_max_squad_size boolean DEFAULT false,
  p_allow_unsold_reauction boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_config public.auction_config;
BEGIN
  v_admin := public._require_admin();

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1 FOR UPDATE;

  UPDATE public.auction_config
  SET
    default_base_price = COALESCE(p_default_base_price, default_base_price),
    default_bid_increment = COALESCE(p_bid_increment, default_bid_increment),
    timer_duration_seconds = COALESCE(p_timer_duration_seconds, timer_duration_seconds),
    max_squad_size = CASE WHEN p_clear_max_squad_size THEN NULL ELSE COALESCE(p_max_squad_size, max_squad_size) END,
    allow_unsold_reauction = COALESCE(p_allow_unsold_reauction, allow_unsold_reauction)
  WHERE id = 1;

  IF p_bid_increment IS NOT NULL THEN
    UPDATE public.auction_state
    SET bid_increment = p_bid_increment, version = version + 1
    WHERE id = 1;
  END IF;

  INSERT INTO public.auction_events (event_type, actor_profile_id, details)
  VALUES (
    'CONFIG_UPDATED',
    v_admin.id,
    jsonb_build_object(
      'default_base_price', p_default_base_price,
      'bid_increment', p_bid_increment,
      'timer_duration_seconds', p_timer_duration_seconds,
      'max_squad_size', p_max_squad_size,
      'allow_unsold_reauction', p_allow_unsold_reauction
    )
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 11. Admin: Complete Auction
CREATE OR REPLACE FUNCTION public.admin_complete_auction()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
BEGIN
  v_admin := public._require_admin();
  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;

  IF v_state.status = 'open' THEN
    RAISE EXCEPTION 'BIDDING_OPEN: Settle or pause active bidding before completing the auction' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.auction_state
  SET
    current_player_id = NULL,
    status = 'completed',
    current_highest_bid = 0,
    highest_bid_team_id = NULL,
    timer_ends_at = NULL,
    version = version + 1
  WHERE id = 1;

  UPDATE public.auction_config
  SET auction_phase = 'completed'
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, details)
  VALUES ('AUCTION_COMPLETED', v_admin.id, '{}'::jsonb);

  RETURN jsonb_build_object('ok', true);
END;
$$;


-- 12. Admin: Edit Team Identity Details Before Auction Begins
CREATE OR REPLACE FUNCTION public.admin_update_team_details(
  p_team_id uuid,
  p_name text,
  p_captain_name text,
  p_logo_url text DEFAULT NULL,
  p_primary_color text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_config public.auction_config;
BEGIN
  v_admin := public._require_admin();
  SELECT * INTO v_config FROM public.auction_config WHERE id = 1;

  IF v_config.auction_phase <> 'not_started' THEN
    RAISE EXCEPTION 'AUCTION_ALREADY_STARTED: Team details can only be edited before the auction begins' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.teams
  SET
    name = btrim(p_name),
    captain_name = btrim(p_captain_name),
    logo_url = COALESCE(p_logo_url, logo_url),
    primary_color = COALESCE(p_primary_color, primary_color)
  WHERE id = p_team_id;

  INSERT INTO public.auction_events (event_type, actor_profile_id, team_id, details)
  VALUES (
    'TEAM_UPDATED',
    v_admin.id,
    p_team_id,
    jsonb_build_object('name', p_name, 'captain_name', p_captain_name)
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Restrict RPC execution strictly to authenticated sessions (never anon/public)
REVOKE ALL ON FUNCTION public._require_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.place_bid(uuid, bigint, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_bid(uuid, bigint, bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_select_player(uuid, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_select_player(uuid, bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_open_bidding() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_open_bidding() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_pause_bidding() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pause_bidding() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_mark_sold(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_sold(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_mark_unsold(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_mark_unsold(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_skip_player(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_skip_player(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_requeue_player(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_requeue_player(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_undo_last_transaction(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_undo_last_transaction(text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_auction_config(bigint, bigint, integer, integer, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_auction_config(bigint, bigint, integer, integer, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_complete_auction() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_complete_auction() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_team_details(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_team_details(uuid, text, text, text, text) TO authenticated;

-- 004_seed_teams.sql
-- Seeds the 6 TSL Season 3 teams (₹100 Crore each = 1,000,000,000 rupees; ₹600 Crore total)
-- and singleton auction_config + auction_state rows.

INSERT INTO public.teams (slug, name, captain_name, logo_url, primary_color, starting_purse, remaining_purse)
VALUES
  ('the-predators', 'The Predators', 'Arka', '/teams/the-predators.png', '#ef4444', 1000000000, 1000000000),
  ('career-destroyer', 'Career Destroyer', 'Rishu', '/teams/career-destroyer.png', '#a855f7', 1000000000, 1000000000),
  ('thunder-strikers', 'Thunder Strikers', 'Yuvraj', '/teams/thunder-strikers.png', '#eab308', 1000000000, 1000000000),
  ('shadow-warriors', 'Shadow Warriors', 'Prem', '/teams/shadow-warriors.png', '#6366f1', 1000000000, 1000000000),
  ('turbo-titans', 'Turbo Titans', 'Chaubey', '/teams/turbo-titans.png', '#f97316', 1000000000, 1000000000),
  ('skyline-strikers', 'Skyline Strikers', 'Ranjan', '/teams/skyline-strikers.png', '#38bdf8', 1000000000, 1000000000)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.auction_config (
  id,
  default_base_price,
  default_bid_increment,
  timer_duration_seconds,
  max_squad_size,
  allow_unsold_reauction,
  auction_phase
)
VALUES (1, 10000000, 1000000, 30, NULL, true, 'not_started')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.auction_state (
  id,
  current_player_id,
  status,
  current_highest_bid,
  highest_bid_team_id,
  bid_increment,
  timer_ends_at,
  version
)
VALUES (1, NULL, 'idle', 0, NULL, 1000000, NULL, 0)
ON CONFLICT (id) DO NOTHING;

-- 005_seed_players.sql
-- Complete verified TSL Season 3 Player Roster (114 players across 4th, 3rd, 2nd, and 1st Year)
-- Idempotent insert based on (sort_order, name).

INSERT INTO public.players (sort_order, name, alt_name, department, academic_year, cricket_role, category, base_price, auction_status)
SELECT
  v.sort_order,
  v.name,
  v.alt_name,
  v.department,
  v.academic_year,
  v.cricket_role,
  v.category,
  CASE v.category
    WHEN 'B' THEN 1000000
    WHEN 'B+' THEN 2000000
    WHEN 'A' THEN 5000000
    WHEN 'A+' THEN 10000000
    ELSE 10000000
  END,
  'pending'
FROM (
  VALUES
    (1, 'Ankit Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (2, 'Aarav Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (3, 'Raushan Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (4, 'Aman Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (5, 'Aadity Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (6, 'Ashish Bhaiya', NULL, '—', '4th Year', '—', NULL),
    (7, 'Harshit Bhaiya', NULL, '—', '4th Year', '—', NULL),

    (8, 'Abhishek Kumar', NULL, 'CSBS', '3rd Year', 'Wicketkeeper Batsman', NULL),
    (9, 'Abhishek Yadav', NULL, 'EE', '3rd Year', 'Allrounder', NULL),
    (10, 'Adil Raza', NULL, 'AIML', '3rd Year', 'Batting Allrounder', NULL),
    (11, 'Aditya', NULL, 'AIML', '3rd Year', 'Wicketkeeper Batsman', NULL),
    (12, 'Aditya Kumar', NULL, 'CSBS', '3rd Year', 'Batting Allrounder', NULL),
    (13, 'Ajitabh Choudhary', NULL, 'CSE', '3rd Year', 'Batting Allrounder', NULL),
    (14, 'Amit', NULL, 'CSBS', '3rd Year', 'Batsman', NULL),
    (15, 'Aniket Rajput', NULL, 'IT', '3rd Year', 'Batsman', NULL),
    (16, 'C P', 'Chandra Prakash', 'EE', '3rd Year', 'Wicketkeeper / Bowling Allrounder', NULL),
    (17, 'Diganta Mukherjee', NULL, 'IT', '3rd Year', 'Batting Allrounder', NULL),
    (18, 'Farhan Ahmad', 'Md Farhan Ahmad', 'CSE', '3rd Year', 'Bowling Allrounder', NULL),
    (19, 'Ishan Banerjee', NULL, 'BCA', '3rd Year', 'Batsman, Wicketkeeper', NULL),
    (20, 'Jeet Bhaiya', NULL, '—', '3rd Year', 'Allrounder', NULL),
    (21, 'Junaid Khan', NULL, 'EE', '3rd Year', 'Batsman', NULL),
    (22, 'Kaushik Kashyap', NULL, 'ECE', '3rd Year', 'Batsman', NULL),
    (23, 'Maaz Kareem', NULL, 'CSE-AIML', '3rd Year', 'Bowling Allrounder', NULL),
    (24, 'Mayank Jha', NULL, 'CSE', '3rd Year', 'Batsman', NULL),
    (25, 'Pratyush Raj', NULL, 'CSE', '3rd Year', 'Wicketkeeper Batsman', NULL),
    (26, 'Shakti Kumar', NULL, 'CSE', '3rd Year', 'Batsman', NULL),
    (27, 'Shivam Kumar', NULL, 'IT', '3rd Year', 'Batsman', NULL),
    (28, 'Siddharth Kumar', NULL, 'IT', '3rd Year', 'Batting Allrounder', NULL),
    (29, 'Tanish Roy', NULL, 'CSBS', '3rd Year', 'Bowling Allrounder', NULL),
    (30, 'Tejas Kaushik', NULL, 'IT', '3rd Year', 'Batting Allrounder', NULL),
    (31, 'Utkarsh Anand', NULL, 'IT', '3rd Year', 'Bowling Allrounder', NULL),

    (32, 'Abhijit Dhauria', NULL, 'IT', '2nd Year', 'Batsman', NULL),
    (33, 'Abhishek Kumar Yadav', NULL, 'ECS', '2nd Year', 'Batsman', NULL),
    (34, 'Aditya Dhanraj', NULL, 'CSE IoT', '2nd Year', 'Batsman', NULL),
    (35, 'Akash Kumar', NULL, 'AIML', '2nd Year', 'Batsman', NULL),
    (36, 'Anand Shankar Yadav', NULL, 'ECE', '2nd Year', 'Batting Allrounder', NULL),
    (37, 'Ankit Raj', NULL, 'CSE', '2nd Year', 'Batsman', NULL),
    (38, 'Anubhav Singh', NULL, 'CSBS', '2nd Year', 'Batsman, Wicketkeeper', NULL),
    (39, 'Arka Mukharjee', NULL, 'IT', '2nd Year', 'Bowler', NULL),
    (40, 'Arkatanu Shee', NULL, 'ECE', '2nd Year', 'Batting Allrounder', NULL),
    (41, 'Arthav Ranjan', NULL, '—', '2nd Year', '—', NULL),
    (42, 'Aryan Raj', NULL, 'IT', '2nd Year', 'Batsman', NULL),
    (43, 'Avik Raj', NULL, '—', '2nd Year', '—', NULL),
    (44, 'Avinash Chaubey', NULL, 'IoT', '2nd Year', 'Bowling & Batting Allrounder', NULL),
    (45, 'Ayan Bhowmick', NULL, 'ECE', '2nd Year', 'Batting Allrounder', NULL),
    (46, 'Ayush Ranjan', NULL, 'AIML', '2nd Year', 'Batsman, Wicketkeeper', NULL),
    (47, 'Debopam Sarkar', NULL, 'AIML', '2nd Year', 'Batting Allrounder', NULL),
    (48, 'Digambar Kunwar', NULL, 'IT', '2nd Year', 'Batting Allrounder', NULL),
    (49, 'Faiyaz Khan', NULL, 'EE', '2nd Year', 'Batsman', NULL),
    (50, 'Gaurav Kumar', NULL, 'IT', '2nd Year', 'Batsman, Wicketkeeper', NULL),
    (51, 'Harsh Kumar Yadav', NULL, 'CSBS', '2nd Year', 'Batsman', NULL),
    (52, 'Jagrit', NULL, 'CSE AIML', '2nd Year', 'Batting Allrounder', NULL),
    (53, 'Mayank Jha', NULL, 'EE', '2nd Year', 'Batsman', NULL),
    (54, 'Nikhil Singh', NULL, 'CSE', '2nd Year', 'Bowling Allrounder', NULL),
    (55, 'Onkar Mahato', NULL, 'IT', '2nd Year', 'Batsman', NULL),
    (56, 'Prem Shankar', NULL, 'CSE', '2nd Year', 'Batsman', NULL),
    (57, 'Ranjan Kumar', NULL, 'CSE', '2nd Year', 'Batsman', NULL),
    (58, 'Rimesh Kumar', NULL, 'AIML', '2nd Year', 'Batsman', NULL),
    (59, 'Rohit Das', NULL, 'CSE', '2nd Year', 'Bowling Allrounder', NULL),
    (60, 'Rosan Kumar', NULL, 'CSBS', '2nd Year', 'Batsman', NULL),
    (61, 'Roushan Kumar', NULL, 'CSE (IoT)', '2nd Year', 'Batsman', NULL),
    (62, 'Rubel Sarkar', NULL, 'EE', '2nd Year', 'Batting Allrounder', NULL),
    (63, 'Sagar Pathak', NULL, 'CSE', '2nd Year', 'Batsman', NULL),
    (64, 'Sandip Pal', NULL, 'IT', '2nd Year', 'Allrounder', NULL),
    (65, 'Soumadip Bar', NULL, 'Electrical', '2nd Year', 'Bowling & Batting Allrounder', NULL),
    (66, 'Souvik Das', NULL, 'EE', '2nd Year', 'Batting Allrounder', NULL),
    (67, 'Subhadip Das', NULL, 'ECE', '2nd Year', 'Batting Allrounder', NULL),
    (68, 'Swarup Karmakar', NULL, 'ECS', '2nd Year', 'Batsman, Wicketkeeper', NULL),
    (69, 'Tanveer Ansari', NULL, '—', '2nd Year', '—', NULL),
    (70, 'Yuvraj Kumar Mahto', NULL, 'IT', '2nd Year', 'Batsman', NULL),

    (71, 'Rishav Bhardwaj', NULL, 'CSE', '1st Year', 'Allrounder', 'A+'),
    (72, 'Yash', 'Yash Tripathi', 'IT', '1st Year', 'Bowler', 'A+'),
    (73, 'Pratyush Ranjan', 'Pratyush Raj', 'CSE', '1st Year', 'Bowler', 'A+'),
    (74, 'Abhay', 'Abhay Sankar Paul', 'CSE', '1st Year', 'Allrounder', 'A+'),
    (75, 'Anurag Bhardwaj', NULL, 'CSBS', '1st Year', 'Bowler', 'A+'),
    (76, 'Amrit Singha Modak', NULL, 'Electrical', '1st Year', 'Bowler', 'A+'),

    (77, 'Ataul', 'Ataul Sk', 'CSE', '1st Year', 'Batter', 'A'),
    (78, 'Katyan', 'Katyayan Kanwal', 'IT', '1st Year', 'Bowler / Fielder', 'A'),
    (79, 'Anoop Raj', 'Anup Raj', 'CSE', '1st Year', 'Allrounder', 'A'),
    (80, 'Shauryashish Yadav', NULL, 'CSBS', '1st Year', 'Bowler', 'A'),

    (81, 'Neeraj Kr Mishra', NULL, 'CSE', '1st Year', 'Bowling Allrounder', 'B+'),
    (82, 'Aaryan Singh', NULL, 'IT', '1st Year', 'Batter', 'B+'),
    (83, 'Anshu Kumar', NULL, 'IT', '1st Year', 'Batter', 'B+'),
    (84, 'Rishav Vats', NULL, 'AIML', '1st Year', 'Batter', 'B+'),
    (85, 'Shloke Kumar', NULL, 'CSBS', '1st Year', 'Bowler', 'B+'),
    (86, 'Aaryan Raj', NULL, 'CSBS', '1st Year', 'Batter', 'B+'),
    (87, 'Abhijeet Kumar Jha', NULL, 'CSE', '1st Year', 'Batting Allrounder', 'B+'),
    (88, 'Hariom Kumar', NULL, 'CSE', '1st Year', '—', 'B+'),
    (89, 'Aantrip Mahto', NULL, '—', '1st Year', 'Bowler / Allrounder', 'B+'),
    (90, 'Manas Kumar', NULL, 'CSE', '1st Year', 'Batsman', 'B+'),
    (91, 'Ronit Raj', NULL, 'CSBS', '1st Year', 'Bowler', 'B+'),
    (92, 'Shajan Majmudar', 'Sajjan Majumdar', 'ECE', '1st Year', 'Allrounder / Wicketkeeper', 'B+'),
    (93, 'Tathagata Ghosh', 'NEEL', 'BBA', '1st Year', 'Batter', 'B+'),
    (94, 'Arpit Kumar', NULL, 'BBA', '1st Year', 'Bowler', 'B+'),
    (95, 'Aniket Kr Giri', NULL, 'CSE', '1st Year', 'Batsman', 'B+'),

    (96, 'Neeraj Kr Shaw', NULL, 'IT', '1st Year', 'Bowler', 'B'),
    (97, 'Anik Das', NULL, 'IT', '1st Year', 'Batter', 'B'),
    (98, 'Prateek', 'Prateek Upadhyay', 'IT', '1st Year', 'Batsman', 'B'),
    (99, 'Aditya Raj', NULL, 'IT', '1st Year', 'Batting Allrounder', 'B'),
    (100, 'Yashasvi', 'Yashashwi Sharma', 'IT', '1st Year', 'Batter', 'B'),
    (101, 'Ankit', NULL, 'CSE', '1st Year', 'Bowling Allrounder', 'B'),
    (102, 'Pratham', 'Pratham Gupta', 'CSBS', '1st Year', 'Batter', 'B'),
    (103, 'Md Rashid', 'Mohammad Rashid Ali', 'CSBS', '1st Year', 'Batter', 'B'),
    (104, 'Abhyudaya', NULL, 'CSBS', '1st Year', 'Batting Allrounder', 'B'),
    (105, 'Mohit Paswan', NULL, '—', '1st Year', 'Bowler', 'B'),
    (106, 'Md Farhan', 'Md Farhan Aadil', 'CSE (AI & ML)', '1st Year', 'Batter', 'B'),
    (107, 'Himanshu Das', NULL, 'CSBS', '1st Year', 'Bowler', 'B'),
    (108, 'Emaan Maity', 'Iman Maity', 'Cyber Security', '1st Year', 'Bowler', 'B'),
    (109, 'Prateek Raj', 'Pratik Raj', 'CSE', '1st Year', 'Batting', 'B'),
    (110, 'Sparsh Verma', NULL, 'ECE', '1st Year', 'WK / Batting', 'B'),
    (111, 'Aayan Roy', NULL, 'CSE CS', '1st Year', 'Bowling Allrounder', 'B'),
    (112, 'Darshan Panda', NULL, 'Civil Engineering', '1st Year', 'Batting Allrounder', 'B'),
    (113, 'Soumadip Roy', 'Soumyadip Roy', 'IT', '1st Year', 'Batsman, Wicketkeeper', 'B'),
    (114, 'Tamoghna Chanda', NULL, 'ECE', '1st Year', 'Batting Allrounder', 'B')
) AS v(sort_order, name, alt_name, department, academic_year, cricket_role, category)
WHERE NOT EXISTS (
  SELECT 1 FROM public.players p
  WHERE p.sort_order = v.sort_order AND p.name = v.name
);

-- 006_advisors_hardening.sql
-- Tightens is_admin() execution scope and adds covering indexes for foreign keys.

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE INDEX IF NOT EXISTS auction_events_actor_idx ON public.auction_events (actor_profile_id);
CREATE INDEX IF NOT EXISTS auction_events_player_idx ON public.auction_events (player_id);
CREATE INDEX IF NOT EXISTS auction_events_team_idx ON public.auction_events (team_id);
CREATE INDEX IF NOT EXISTS auction_state_player_idx ON public.auction_state (current_player_id);
CREATE INDEX IF NOT EXISTS auction_state_team_idx ON public.auction_state (highest_bid_team_id);
CREATE INDEX IF NOT EXISTS bids_captain_idx ON public.bids (captain_profile_id);

-- 007_default_increment_10l.sql
-- Sets default minimum bid increment to ₹10 Lakh (1,000,000 rupees) so +10L, +20L, +50L, and +1 Cr quick bids are all valid.

ALTER TABLE public.auction_config
  ALTER COLUMN default_bid_increment SET DEFAULT 1000000;

ALTER TABLE public.auction_state
  ALTER COLUMN bid_increment SET DEFAULT 1000000;

UPDATE public.auction_config
SET default_bid_increment = 1000000
WHERE id = 1 AND default_bid_increment = 5000000;

UPDATE public.auction_state
SET bid_increment = 1000000
WHERE id = 1 AND bid_increment = 5000000;

-- 008_safe_test_reset.sql
-- Guarded pre-event reset RPC for clearing pre-auction test artifacts safely.
-- Blocks execution if active (non-reversed) player purchases exist or bidding is currently open.

CREATE OR REPLACE FUNCTION public.admin_reset_test_auction(
  p_confirmation text,
  p_reset_player_base_prices boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_config public.auction_config;
  v_active_purchases integer;
BEGIN
  v_admin := public._require_admin();

  IF p_confirmation IS NULL OR btrim(p_confirmation) <> 'RESET TSL3' THEN
    RAISE EXCEPTION 'CONFIRMATION_MISMATCH: Type RESET TSL3 exactly to confirm pre-event test reset' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.status = 'open' THEN
    RAISE EXCEPTION 'BIDDING_OPEN: Pause or close active bidding before resetting test data' USING ERRCODE = 'P0001';
  END IF;

  SELECT COUNT(*) INTO v_active_purchases
  FROM public.purchases
  WHERE is_reversed = false;

  IF v_active_purchases > 0 THEN
    RAISE EXCEPTION 'ACTIVE_PURCHASES_EXIST: Cannot run pre-event reset while % active sold player(s) exist. Undo purchases first.', v_active_purchases USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1 FOR UPDATE;

  DELETE FROM public.bids;
  DELETE FROM public.purchases WHERE is_reversed = true;
  DELETE FROM public.auction_events;

  UPDATE public.teams
  SET remaining_purse = starting_purse;

  UPDATE public.players
  SET
    auction_status = 'pending',
    assigned_team_id = NULL,
    sold_price = NULL,
    base_price = CASE
      WHEN p_reset_player_base_prices THEN v_config.default_base_price
      ELSE base_price
    END;

  UPDATE public.auction_config
  SET auction_phase = 'not_started'
  WHERE id = 1;

  UPDATE public.auction_state
  SET
    current_player_id = NULL,
    status = 'idle',
    current_highest_bid = 0,
    highest_bid_team_id = NULL,
    timer_ends_at = NULL,
    version = 0
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, reason, details)
  VALUES (
    'TEST_AUCTION_RESET',
    v_admin.id,
    'Pre-event test data reset',
    jsonb_build_object('reset_base_prices', p_reset_player_base_prices)
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_test_auction(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_test_auction(text, boolean) TO authenticated;

-- 009_category_base_prices.sql
-- Sets category-based opening base prices:
--   B  -> ₹10 Lakh (1,000,000 rupees)
--   B+ -> ₹20 Lakh (2,000,000 rupees)
--   A  -> ₹50 Lakh (5,000,000 rupees)
--   A+ -> ₹1 Cr    (10,000,000 rupees)
-- Uncategorized players keep auction_config.default_base_price (₹1 Cr).

CREATE OR REPLACE FUNCTION public.category_base_price(
  p_category text,
  p_default bigint DEFAULT 10000000
)
RETURNS bigint
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE p_category
    WHEN 'B' THEN 1000000::bigint
    WHEN 'B+' THEN 2000000::bigint
    WHEN 'A' THEN 5000000::bigint
    WHEN 'A+' THEN 10000000::bigint
    ELSE COALESCE(p_default, 10000000::bigint)
  END;
$$;

REVOKE ALL ON FUNCTION public.category_base_price(text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.category_base_price(text, bigint) TO authenticated;

UPDATE public.players
SET base_price = public.category_base_price(category, base_price)
WHERE category IN ('B', 'B+', 'A', 'A+');

-- Preserve category base-price tiers when admin runs pre-event test reset
CREATE OR REPLACE FUNCTION public.admin_reset_test_auction(
  p_confirmation text,
  p_reset_player_base_prices boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin public.profiles;
  v_state public.auction_state;
  v_config public.auction_config;
  v_active_purchases integer;
BEGIN
  v_admin := public._require_admin();

  IF p_confirmation IS NULL OR btrim(p_confirmation) <> 'RESET TSL3' THEN
    RAISE EXCEPTION 'CONFIRMATION_MISMATCH: Type RESET TSL3 exactly to confirm pre-event test reset' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_state FROM public.auction_state WHERE id = 1 FOR UPDATE;
  IF v_state.status = 'open' THEN
    RAISE EXCEPTION 'BIDDING_OPEN: Pause or close active bidding before resetting test data' USING ERRCODE = 'P0001';
  END IF;

  SELECT COUNT(*) INTO v_active_purchases
  FROM public.purchases
  WHERE is_reversed = false;

  IF v_active_purchases > 0 THEN
    RAISE EXCEPTION 'ACTIVE_PURCHASES_EXIST: Cannot run pre-event reset while % active sold player(s) exist. Undo purchases first.', v_active_purchases USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_config FROM public.auction_config WHERE id = 1 FOR UPDATE;

  DELETE FROM public.bids;
  DELETE FROM public.purchases WHERE is_reversed = true;
  DELETE FROM public.auction_events;

  UPDATE public.teams
  SET remaining_purse = starting_purse;

  UPDATE public.players
  SET
    auction_status = 'pending',
    assigned_team_id = NULL,
    sold_price = NULL,
    base_price = CASE
      WHEN p_reset_player_base_prices THEN public.category_base_price(category, v_config.default_base_price)
      ELSE base_price
    END;

  UPDATE public.auction_config
  SET auction_phase = 'not_started'
  WHERE id = 1;

  UPDATE public.auction_state
  SET
    current_player_id = NULL,
    status = 'idle',
    current_highest_bid = 0,
    highest_bid_team_id = NULL,
    timer_ends_at = NULL,
    version = 0
  WHERE id = 1;

  INSERT INTO public.auction_events (event_type, actor_profile_id, reason, details)
  VALUES (
    'TEST_AUCTION_RESET',
    v_admin.id,
    'Pre-event test data reset',
    jsonb_build_object('reset_base_prices', p_reset_player_base_prices)
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;
