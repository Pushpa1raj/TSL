import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_BASE_PRICES,
  ONE_CRORE,
  ONE_LAKH,
  QUICK_BID_INCREMENTS,
  TEAM_STARTING_PURSE,
  TOTAL_AUCTION_BUDGET,
  croresToRupees,
  formatAuctionPrice,
  formatCrore,
  getCategoryBasePrice,
} from '../currency';
import {
  computeCustomIncrementBidAmount,
  computeNextBidAmount,
  evaluateCaptainBidEligibility,
} from '../biddingRules';
import type { AuctionState, Player, Team } from '../../types/auction';

test('currency formatting and ₹600 Cr budget math', () => {
  assert.equal(TEAM_STARTING_PURSE, 100 * ONE_CRORE);
  assert.equal(TOTAL_AUCTION_BUDGET, 600 * ONE_CRORE);
  assert.equal(formatCrore(1_000_000_000), '₹100 Cr');
  assert.equal(formatCrore(125_000_000), '₹12.5 Cr');
  assert.equal(formatCrore(5_000_000), '₹0.5 Cr');
  assert.equal(formatCrore(1_000_000), '₹0.1 Cr');
  assert.equal(croresToRupees(2.5), 25_000_000);
  assert.deepEqual(
    QUICK_BID_INCREMENTS.map((q) => q.amount),
    [10 * ONE_LAKH, 20 * ONE_LAKH, 50 * ONE_LAKH, 1 * ONE_CRORE]
  );
});

test('bid eligibility enforces open status, purse limits, custom increments, and no self-outbid', () => {
  const team: Team = {
    id: 'team-1',
    slug: 'the-predators',
    name: 'The Predators',
    captain_name: 'Arka',
    logo_url: null,
    primary_color: '#ef4444',
    starting_purse: TEAM_STARTING_PURSE,
    remaining_purse: 20_000_000, // ₹2 Cr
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
    base_price: 10_000_000, // ₹1 Cr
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
    bid_increment: 1_000_000, // ₹10 Lakh default increment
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

  // Quick increments from active ₹1 Cr bid by team-2
  const activeBidState: AuctionState = {
    ...openState,
    current_highest_bid: 10_000_000,
    highest_bid_team_id: 'team-2',
  };

  const plus10L = computeCustomIncrementBidAmount(activeBidState, player, 1_000_000);
  const plus50L = computeCustomIncrementBidAmount(activeBidState, player, 5_000_000);
  const plus1Cr = computeCustomIncrementBidAmount(activeBidState, player, 10_000_000);
  assert.equal(plus10L, 11_000_000);
  assert.equal(plus50L, 15_000_000);
  assert.equal(plus1Cr, 20_000_000);

  assert.equal(
    evaluateCaptainBidEligibility({
      team,
      auctionState: activeBidState,
      currentPlayer: player,
      squadCount: 0,
      maxSquadSize: null,
      customBidAmount: plus1Cr,
    }).canBid,
    true
  );

  // Leading team cannot outbid itself
  const selfLead = evaluateCaptainBidEligibility({
    team,
    auctionState: { ...openState, current_highest_bid: 10_000_000, highest_bid_team_id: 'team-1' },
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
  });
  assert.equal(selfLead.canBid, false);

  // Insufficient purse rejected (remaining ₹2 Cr vs ₹2.5 Cr bid)
  const tooExpensive = evaluateCaptainBidEligibility({
    team,
    auctionState: { ...openState, current_highest_bid: 20_000_000, highest_bid_team_id: 'team-2' },
    currentPlayer: player,
    squadCount: 0,
    maxSquadSize: null,
    customBidAmount: 25_000_000,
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

test('category base prices and Lakh/Crore auction formatting', () => {
  assert.equal(CATEGORY_BASE_PRICES.B, 1_000_000);
  assert.equal(CATEGORY_BASE_PRICES['B+'], 2_000_000);
  assert.equal(CATEGORY_BASE_PRICES.A, 5_000_000);
  assert.equal(CATEGORY_BASE_PRICES['A+'], 10_000_000);

  assert.equal(getCategoryBasePrice('B'), 1_000_000);
  assert.equal(getCategoryBasePrice('B+'), 2_000_000);
  assert.equal(getCategoryBasePrice('A'), 5_000_000);
  assert.equal(getCategoryBasePrice('A+'), 10_000_000);
  assert.equal(getCategoryBasePrice(null), 10_000_000);

  assert.equal(formatAuctionPrice(1_000_000), '₹10 Lakh');
  assert.equal(formatAuctionPrice(1_000_000, true), '₹10L');
  assert.equal(formatAuctionPrice(2_000_000), '₹20 Lakh');
  assert.equal(formatAuctionPrice(5_000_000), '₹50 Lakh');
  assert.equal(formatAuctionPrice(10_000_000), '₹1 Cr');
  assert.equal(formatAuctionPrice(11_000_000), '₹1.1 Cr');
  assert.equal(formatAuctionPrice(1_000_000_000), '₹100 Cr');

  const catBPlayer: Player = {
    id: 'p-cat-b',
    name: 'Cat B Player',
    alt_name: null,
    department: 'IT',
    academic_year: '1st Year',
    cricket_role: 'Batter',
    category: 'B',
    photo_url: null,
    base_price: CATEGORY_BASE_PRICES.B,
    auction_status: 'active',
    assigned_team_id: null,
    sold_price: null,
    sort_order: 96,
    created_at: '',
    updated_at: '',
  };

  const openCatB: AuctionState = {
    id: 1,
    current_player_id: 'p-cat-b',
    status: 'open',
    current_highest_bid: 0,
    highest_bid_team_id: null,
    bid_increment: 1_000_000,
    timer_ends_at: null,
    version: 1,
    updated_at: '',
  };

  assert.equal(computeNextBidAmount(openCatB, catBPlayer), 1_000_000);
  assert.equal(computeCustomIncrementBidAmount(openCatB, catBPlayer, 1_000_000), 2_000_000);
});
