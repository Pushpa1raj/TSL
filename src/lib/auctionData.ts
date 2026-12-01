import { createServerSupabaseClient } from '@/lib/supabase/server';
import type {
  AuctionConfig,
  AuctionEvent,
  AuctionSnapshot,
  AuctionState,
  Bid,
  Player,
  Purchase,
  Team,
} from '@/types/auction';

export async function fetchAuctionSnapshot(): Promise<AuctionSnapshot> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      configError:
        'Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY) are not configured yet.',
      teams: [],
      players: [],
      config: null,
      auctionState: null,
      recentBids: [],
      purchases: [],
      events: [],
    };
  }

  const [teamsRes, playersRes, configRes, stateRes, bidsRes, purchasesRes, eventsRes] =
    await Promise.all([
      supabase.from('teams').select('*').order('name', { ascending: true }),
      supabase
        .from('players')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase.from('auction_config').select('*').eq('id', 1).maybeSingle<AuctionConfig>(),
      supabase.from('auction_state').select('*').eq('id', 1).maybeSingle<AuctionState>(),
      supabase
        .from('bids')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('purchases')
        .select('*')
        .eq('is_reversed', false)
        .order('created_at', { ascending: false }),
      supabase
        .from('auction_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

  return {
    configured: true,
    teams: (teamsRes.data as Team[] | null) ?? [],
    players: (playersRes.data as Player[] | null) ?? [],
    config: configRes.data ?? null,
    auctionState: stateRes.data ?? null,
    recentBids: (bidsRes.data as Bid[] | null) ?? [],
    purchases: (purchasesRes.data as Purchase[] | null) ?? [],
    events: (eventsRes.data as AuctionEvent[] | null) ?? [],
  };
}
