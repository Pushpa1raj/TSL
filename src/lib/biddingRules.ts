import type { AuctionState, Player, Team } from '@/types/auction';

export function computeNextBidAmount(
  auctionState: AuctionState | null,
  currentPlayer: Player | null
): number {
  if (!auctionState || !currentPlayer) return 0;
  if (!auctionState.highest_bid_team_id || auctionState.current_highest_bid <= 0) {
    return currentPlayer.base_price;
  }
  return auctionState.current_highest_bid + auctionState.bid_increment;
}

export interface ClientBidEligibility {
  canBid: boolean;
  reason: string | null;
  nextBidAmount: number;
}

export function evaluateCaptainBidEligibility(params: {
  team: Team | null;
  auctionState: AuctionState | null;
  currentPlayer: Player | null;
  squadCount: number;
  maxSquadSize: number | null;
}): ClientBidEligibility {
  const { team, auctionState, currentPlayer, squadCount, maxSquadSize } = params;
  if (!team) {
    return { canBid: false, reason: 'No team assigned to this captain account.', nextBidAmount: 0 };
  }
  if (!auctionState || !currentPlayer) {
    return { canBid: false, reason: 'No player is currently on the auction block.', nextBidAmount: 0 };
  }
  if (auctionState.status === 'completed') {
    return { canBid: false, reason: 'The auction is completed.', nextBidAmount: 0 };
  }
  if (auctionState.status === 'paused' || auctionState.status === 'idle') {
    return { canBid: false, reason: 'Bidding is currently paused by the auctioneer.', nextBidAmount: 0 };
  }
  if (auctionState.status === 'sold') {
    return { canBid: false, reason: 'This player has already been sold.', nextBidAmount: 0 };
  }
  if (auctionState.status === 'unsold') {
    return { canBid: false, reason: 'This player was marked unsold.', nextBidAmount: 0 };
  }
  if (auctionState.status !== 'open') {
    return { canBid: false, reason: 'Bidding is not open.', nextBidAmount: 0 };
  }
  if (auctionState.highest_bid_team_id === team.id) {
    return {
      canBid: false,
      reason: 'Your team currently holds the highest bid.',
      nextBidAmount: computeNextBidAmount(auctionState, currentPlayer),
    };
  }
  if (maxSquadSize !== null && squadCount >= maxSquadSize) {
    return {
      canBid: false,
      reason: `Squad limit (${maxSquadSize} players) reached.`,
      nextBidAmount: 0,
    };
  }

  const nextBidAmount = computeNextBidAmount(auctionState, currentPlayer);
  if (team.remaining_purse < nextBidAmount) {
    return {
      canBid: false,
      reason: 'Insufficient remaining purse for the next valid bid.',
      nextBidAmount,
    };
  }

  return { canBid: true, reason: null, nextBidAmount };
}
