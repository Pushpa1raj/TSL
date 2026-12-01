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
