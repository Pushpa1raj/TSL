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
VALUES (1, 10000000, 5000000, 30, NULL, true, 'not_started')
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
VALUES (1, NULL, 'idle', 0, NULL, 5000000, NULL, 0)
ON CONFLICT (id) DO NOTHING;
