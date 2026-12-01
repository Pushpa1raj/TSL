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
