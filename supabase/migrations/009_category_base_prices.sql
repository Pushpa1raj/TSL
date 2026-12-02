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
