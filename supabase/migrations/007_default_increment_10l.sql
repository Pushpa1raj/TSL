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
