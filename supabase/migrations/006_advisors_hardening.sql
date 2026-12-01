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
