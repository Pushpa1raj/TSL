export type UserRole = 'admin' | 'captain';

export type AcademicYear = '4th Year' | '3rd Year' | '2nd Year' | '1st Year';
export type PlayerCategory = 'A+' | 'A' | 'B+' | 'B';
export type PlayerAuctionStatus = 'pending' | 'active' | 'sold' | 'unsold' | 'skipped';
export type AuctionStatus = 'idle' | 'open' | 'paused' | 'sold' | 'unsold' | 'completed';
export type AuctionPhase = 'not_started' | 'live' | 'paused' | 'completed';

export interface Team {
  id: string;
  slug: string;
  name: string;
  captain_name: string;
  logo_url: string | null;
  primary_color: string | null;
  starting_purse: number;
  remaining_purse: number;
  created_at: string;
}

export interface Profile {
  id: string;
  auth_user_id: string;
  username: string | null;
  role: UserRole;
  team_id: string | null;
  display_name: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  name: string;
  alt_name: string | null;
  department: string;
  academic_year: AcademicYear;
  cricket_role: string;
  category: PlayerCategory | null;
  photo_url: string | null;
  base_price: number;
  auction_status: PlayerAuctionStatus;
  assigned_team_id: string | null;
  sold_price: number | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AuctionConfig {
  id: number;
  default_base_price: number;
  default_bid_increment: number;
  timer_duration_seconds: number;
  max_squad_size: number | null;
  allow_unsold_reauction: boolean;
  auction_phase: AuctionPhase;
  updated_at: string;
}

export interface AuctionState {
  id: number;
  current_player_id: string | null;
  status: AuctionStatus;
  current_highest_bid: number;
  highest_bid_team_id: string | null;
  bid_increment: number;
  timer_ends_at: string | null;
  version: number;
  updated_at: string;
}

export interface Bid {
  id: string;
  player_id: string;
  team_id: string;
  captain_profile_id: string;
  amount: number;
  is_valid: boolean;
  created_at: string;
}

export interface Purchase {
  id: string;
  player_id: string;
  team_id: string;
  final_price: number;
  is_reversed: boolean;
  created_at: string;
}

export interface AuctionEvent {
  id: string;
  event_type: string;
  actor_profile_id: string | null;
  player_id: string | null;
  team_id: string | null;
  reason: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AuctionSnapshot {
  configured: boolean;
  configError?: string;
  teams: Team[];
  players: Player[];
  config: AuctionConfig | null;
  auctionState: AuctionState | null;
  recentBids: Bid[];
  purchases: Purchase[];
  events: AuctionEvent[];
}
