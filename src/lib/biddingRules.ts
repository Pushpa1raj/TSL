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

export function computeCustomIncrementBidAmount(
  auctionState: AuctionState | null,
  currentPlayer: Player | null,
  incrementRupees: number
): number {
  if (!auctionState || !currentPlayer) return 0;
  if (!auctionState.highest_bid_team_id || auctionState.current_highest_bid <= 0) {
    return currentPlayer.base_price + incrementRupees;
  }
  return auctionState.current_highest_bid + incrementRupees;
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
  customBidAmount?: number;
}): ClientBidEligibility {
  const { team, auctionState, currentPlayer, squadCount, maxSquadSize, customBidAmount } = params;
  if (!team) {
    return { canBid: false, reason: 'No team assigned to this captain account.', nextBidAmount: 0 };
  }
  if (!auctionState || !currentPlayer) {
    return {
      canBid: false,
      reason: 'Waiting for auctioneer to select a player.',
      nextBidAmount: 0,
    };
  }
  if (auctionState.status === 'completed') {
    return { canBid: false, reason: 'The auction is completed.', nextBidAmount: 0 };
  }
  if (auctionState.status === 'paused' || auctionState.status === 'idle') {
    return { canBid: false, reason: 'Waiting for auctioneer to open bidding.', nextBidAmount: 0 };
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
      reason: 'Your team already holds the highest bid.',
      nextBidAmount: customBidAmount ?? computeNextBidAmount(auctionState, currentPlayer),
    };
  }
  if (maxSquadSize !== null && squadCount >= maxSquadSize) {
    return {
      canBid: false,
      reason: `Squad limit (${maxSquadSize} players) reached.`,
      nextBidAmount: 0,
    };
  }

  const requiredMin = computeNextBidAmount(auctionState, currentPlayer);
  const targetBid = customBidAmount ?? requiredMin;

  if (targetBid < requiredMin) {
    return {
      canBid: false,
      reason: 'Below minimum required bid increment.',
      nextBidAmount: targetBid,
    };
  }

  if (team.remaining_purse < targetBid) {
    return {
      canBid: false,
      reason: 'Insufficient remaining purse for this bid.',
      nextBidAmount: targetBid,
    };
  }

  return { canBid: true, reason: null, nextBidAmount: targetBid };
}
