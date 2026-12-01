import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONE_CRORE,
  TEAM_STARTING_PURSE,
  TOTAL_AUCTION_BUDGET,
  croresToRupees,
  formatCrore,
} from '../currency';
import { computeNextBidAmount, evaluateCaptainBidEligibility } from '../biddingRules';
import type { AuctionState, Player, Team } from '../../types/auction';

test('currency formatting and ₹600 Cr budget math', () => {
  assert.equal(TEAM_STARTING_PURSE, 100 * ONE_CRORE);
  assert.equal(TOTAL_AUCTION_BUDGET, 600 * ONE_CRORE);
  assert.equal(formatCrore(1_000_000_000), '₹100 Cr');
  assert.equal(formatCrore(125_000_000), '₹12.5 Cr');
  assert.equal(formatCrore(5_000_000), '₹0.5 Cr');
  assert.equal(croresToRupees(2.5), 25_000_000);
});

test('bid eligibility enforces open status, purse limits, and no self-outbid', () => {
  const team: Team = {
    id: 'team-1',
    slug: 'the-predators',
    name: 'The Predators',
    captain_name: 'Arka',
    logo_url: null,
    primary_color: '#ef4444',
    starting_purse: TEAM_STARTING_PURSE,
    remaining_purse: 20_000_000,
    created_at: '',
  };

  const player: Player = {
    id: 'p-1',
    name: 'Test Player',
    alt_name: null,
    department: 'CSE',
    academic_year: '4th Year',
    cricket_role: 'All-Rounder',
    category: null,
    photo_url: null,
    base_price: 10_000_000,
    auction_status: 'active',
    assigned_team_id: null,
    sold_price: null,
    sort_order: 1,
    created_at: '',
    updated_at: '',
  };

  const openState: AuctionState = {
    id: 1,
    current_player_id: 'p-1',
    status: 'open',
    current_highest_bid: 0,
    highest_bid_team_id: null,
    bid_increment: 5_000_000,
    timer_ends_at: null,
    version: 1,
    updated_at: '',
  };

  assert.equal(computeNextBidAmount(openState, player), 10_000_000);
  const firstBid = evaluateCaptainBidEligibility({
    team,
    auctionState: openState,
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
  });
  assert.equal(firstBid.canBid, true);
  assert.equal(firstBid.nextBidAmount, 10_000_000);

  // Leading team cannot outbid itself
  const selfLead = evaluateCaptainBidEligibility({
    team,
    auctionState: { ...openState, current_highest_bid: 10_000_000, highest_bid_team_id: 'team-1' },
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
  });
  assert.equal(selfLead.canBid, false);

  // Insufficient purse rejected
  const tooExpensive = evaluateCaptainBidEligibility({
    team,
    auctionState: { ...openState, current_highest_bid: 20_000_000, highest_bid_team_id: 'team-2' },
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
  });
  assert.equal(tooExpensive.canBid, false);
  assert.equal(tooExpensive.nextBidAmount, 25_000_000);

  // Paused auction rejected
  const paused = evaluateCaptainBidEligibility({
    team,
    auctionState: { ...openState, status: 'paused' },
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
  });
  assert.equal(paused.canBid, false);
});
