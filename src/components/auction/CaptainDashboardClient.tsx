'use client';

import React, { useMemo, useRef, useState, useTransition } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Gavel,
  History,
  LogOut,
  PauseCircle,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard, GlassTabs } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { AuctionTimer } from '@/components/auction/AuctionTimer';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatAuctionPrice, QUICK_BID_INCREMENTS } from '@/lib/currency';
import {
  computeCustomIncrementBidAmount,
  evaluateCaptainBidEligibility,
} from '@/lib/biddingRules';
import { placeBidAction } from '@/app/actions/bidding';
import { logoutAction } from '@/app/actions/auth';
import type { AuctionSnapshot } from '@/types/auction';

export function CaptainDashboardClient({
  initialSnapshot,
  teamId,
  captainName,
}: {
  initialSnapshot: AuctionSnapshot;
  teamId: string;
  captainName: string;
}) {
  const {
    snapshot,
    muted,
    onToggleMute,
    notice,
    clearNotice,
    refreshSnapshot,
  } = useAuctionRealtime(initialSnapshot, teamId);

  const [tab, setTab] = useState<'bidding' | 'squad' | 'history'>('bidding');
  const [bidFeedback, setBidFeedback] = useState<{
    ok: boolean;
    text: string;
    version: number;
  } | null>(null);
  const [pendingLabel, setPendingLabel] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Synchronous double-tap lock preventing duplicate requests within the same React frame
  const inFlightRef = useRef(false);

  const myTeam = useMemo(
    () => snapshot.teams.find((t) => t.id === teamId) ?? null,
    [snapshot.teams, teamId]
  );

  const currentPlayer = useMemo(() => {
    const id = snapshot.auctionState?.current_player_id;
    return id ? snapshot.players.find((p) => p.id === id) ?? null : null;
  }, [snapshot.auctionState?.current_player_id, snapshot.players]);

  const leadingTeam = useMemo(() => {
    const id = snapshot.auctionState?.highest_bid_team_id;
    return id ? snapshot.teams.find((t) => t.id === id) ?? null : null;
  }, [snapshot.auctionState?.highest_bid_team_id, snapshot.teams]);

  const myPurchases = useMemo(
    () => snapshot.purchases.filter((p) => p.team_id === teamId),
    [snapshot.purchases, teamId]
  );

  const myBids = useMemo(
    () => snapshot.recentBids.filter((b) => b.team_id === teamId),
    [snapshot.recentBids, teamId]
  );

  const currentPlayerRecentBids = useMemo(() => {
    if (!currentPlayer) return [];
    return snapshot.recentBids.filter((b) => b.player_id === currentPlayer.id).slice(0, 3);
  }, [snapshot.recentBids, currentPlayer]);

  const state = snapshot.auctionState;
  const maxSquadSize = snapshot.config?.max_squad_size ?? null;
  const currentVersion = state?.version ?? 0;

  const baseEligibility = evaluateCaptainBidEligibility({
    team: myTeam,
    auctionState: state,
    currentPlayer,
    squadCount: myPurchases.length,
    maxSquadSize,
  });

  const submitBid = (bidAmount: number, label: string) => {
    if (!currentPlayer || !state || inFlightRef.current || isPending) return;
    inFlightRef.current = true;
    setBidFeedback(null);
    setPendingLabel(label);

    startTransition(async () => {
      try {
        const res = await placeBidAction({
          playerId: currentPlayer.id,
          expectedVersion: state.version,
          bidAmount,
        });

        if (res.ok && res.data) {
          setBidFeedback({
            ok: true,
            text: `Bid accepted at ${formatAuctionPrice(res.data.amount)}!`,
            version: res.data.version,
          });
        } else {
          setBidFeedback({
            ok: false,
            text: res.error || 'Bid rejected.',
            version: state.version,
          });
        }
        await refreshSnapshot();
      } finally {
        inFlightRef.current = false;
        setPendingLabel(null);
      }
    });
  };

  if (!myTeam) {
    return (
      <div className="min-h-screen bg-[#F7F3EA] pb-16">
        <GlassNav role="captain" muted={muted} onToggleMute={onToggleMute} />
        <main className="mx-auto mt-10 max-w-2xl px-4">
          <GlassCard accentTop className="p-8 text-center">
            <p className="font-editorial text-xl font-semibold text-[#1C1716]">
              Franchise Record Unavailable
            </p>
            <p className="mt-2 text-sm text-[#5F554F]">
              Assigned team record could not be found. Contact the administrator.
            </p>
          </GlassCard>
        </main>
      </div>
    );
  }

  const totalSpent = myTeam.starting_purse - myTeam.remaining_purse;
  const isLeading = state?.highest_bid_team_id === myTeam.id;
  const hasOpeningBid = Boolean(state?.highest_bid_team_id && state.current_highest_bid > 0);
  const showFeedback =
    bidFeedback && Math.abs(currentVersion - bidFeedback.version) <= 1 ? bidFeedback : null;

  return (
    <div className="min-h-screen bg-[#F7F3EA] pb-24 sm:pb-16">
      <GlassNav
        role="captain"
        teamName={myTeam.name}
        muted={muted}
        onToggleMute={onToggleMute}
      />

      <main className="mx-auto mt-5 flex w-full max-w-5xl flex-col gap-5 px-3 sm:mt-6 sm:gap-6 sm:px-6">
        {/* Outbid / Sold / Status Banner */}
        {notice ? (
          <div
            className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs sm:px-4 sm:py-3 sm:text-sm ${
              notice.tone === 'outbid'
                ? 'border-[#E6BEBE] bg-[#FCEEEE] text-[#8A2424]'
                : 'border-[#D8BF84] bg-[#F6EED9] text-[#4C3812]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <div className="min-w-0 truncate">
                <span className="font-semibold">{notice.title}: </span>
                <span>{notice.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={clearNotice}
              className="shrink-0 text-xs font-semibold underline-offset-2 hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Zone 1: Franchise Captain Masthead Card */}
        <GlassCard
          className="p-4 sm:p-6"
          style={{
            borderTopWidth: '3px',
            borderTopColor: myTeam.primary_color || '#5E1725',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <TeamLogo team={myTeam} size="lg" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6D38]">
                  Captain · {captainName || myTeam.captain_name}
                </div>
                <h1 className="mt-0.5 truncate font-editorial text-2xl font-semibold tracking-tight text-[#1C1716] sm:text-3xl">
                  {myTeam.name}
                </h1>
              </div>
            </div>

            <form action={logoutAction}>
              <GlassButton
                type="submit"
                variant="secondary"
                className="min-h-[38px] px-3 py-1.5 text-xs sm:px-4 sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>Sign Out</span>
              </GlassButton>
            </form>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EAE2D3] pt-4 sm:mt-5 sm:gap-4 sm:pt-4">
            <div className="min-w-0 rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-2.5 py-2 sm:px-4 sm:py-3">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#175536] sm:text-[11px]">
                <Wallet className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                <span className="truncate">Remaining</span>
              </div>
              <div className="mt-0.5 truncate font-mono text-base font-bold tabular-nums text-[#175536] sm:text-2xl">
                {formatAuctionPrice(myTeam.remaining_purse)}
              </div>
            </div>

            <div className="min-w-0 rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-2.5 py-2 sm:px-4 sm:py-3">
              <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#6A605A] sm:text-[11px]">
                Spent
              </div>
              <div className="mt-0.5 truncate font-mono text-base font-bold tabular-nums text-[#7D5110] sm:text-2xl">
                {formatAuctionPrice(totalSpent)}
              </div>
            </div>

            <div className="min-w-0 rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-2.5 py-2 sm:px-4 sm:py-3">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6A605A] sm:text-[11px]">
                <Users className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                <span className="truncate">Squad</span>
              </div>
              <div className="mt-0.5 truncate font-mono text-base font-bold tabular-nums text-[#1C1716] sm:text-2xl">
                {myPurchases.length}
                {maxSquadSize ? ` / ${maxSquadSize}` : ''}
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Navigation Tabs */}
        <GlassTabs
          value={tab}
          onChange={setTab}
          items={[
            { id: 'bidding', label: 'Live Bidding' },
            { id: 'squad', label: 'My Squad', count: myPurchases.length },
            { id: 'history', label: 'Bid History', count: myBids.length },
          ]}
        />

        {tab === 'bidding' ? (
          /* Zone 2: Live Mobile-First Bidding Deck */
          <GlassCard accentTop className="p-4 sm:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D3] pb-3.5">
              <div className="flex items-center gap-2">
                <GlassBadge
                  tone={
                    state?.status === 'open'
                      ? 'live'
                      : state?.status === 'paused'
                        ? 'paused'
                        : state?.status === 'sold'
                          ? 'sold'
                          : state?.status === 'unsold'
                            ? 'unsold'
                            : state?.status === 'completed'
                              ? 'gold'
                              : 'neutral'
                  }
                >
                  <Gavel className="h-3.5 w-3.5" />
                  <span className="capitalize">
                    {state?.status === 'idle' ? 'Waiting' : state?.status ?? 'idle'}
                  </span>
                </GlassBadge>
                <AuctionTimer
                  timerEndsAt={state?.timer_ends_at ?? null}
                  status={state?.status ?? 'idle'}
                />
              </div>
              {isLeading && state?.status === 'open' ? (
                <GlassBadge tone="live">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>You Hold Highest Bid</span>
                </GlassBadge>
              ) : null}
            </div>

            {state?.status === 'completed' ? (
              <div className="flex flex-col items-center py-10 text-center">
                <Trophy className="mb-3 h-10 w-10 text-[#B3924F]" />
                <h2 className="font-editorial text-2xl font-semibold text-[#1C1716]">
                  Auction Completed
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-[#5F554F]">
                  Bidding has closed. View your final roster in the My Squad tab or on the Results page.
                </p>
              </div>
            ) : (
              <div className="space-y-4 sm:space-y-5">
                {currentPlayer ? (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-md border border-[#D4C9B4] bg-[#EFE9DC] sm:h-24 sm:w-20">
                        {currentPlayer.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentPlayer.photo_url}
                            alt={currentPlayer.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-editorial text-2xl font-semibold text-[#5E1725]">
                            {currentPlayer.name
                              .split(/\s+/)
                              .map((w) => w[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                          <span className="rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2 py-0.5 text-[#5E1725]">
                            {currentPlayer.academic_year}
                          </span>
                          <span className="rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2 py-0.5 text-[#4E4540]">
                            {currentPlayer.department}
                          </span>
                          {currentPlayer.category ? (
                            <span className="rounded-sm border border-[#D8BF84] bg-[#F6EED9] px-2 py-0.5 text-[#5B4212]">
                              Cat {currentPlayer.category}
                            </span>
                          ) : null}
                        </div>
                        <h2 className="mt-1.5 truncate font-editorial text-2xl font-semibold tracking-tight text-[#1C1716] sm:text-3xl">
                          {currentPlayer.name}
                        </h2>
                        <p className="mt-0.5 text-xs font-semibold text-[#5F554F] sm:text-sm">
                          {currentPlayer.cricket_role} · Base {formatAuctionPrice(currentPlayer.base_price)}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`rounded-md border px-4 py-3 sm:min-w-[210px] sm:px-5 sm:py-4 sm:text-right ${
                        isLeading
                          ? 'border-[#B4D6C2] bg-[#EAF4EE]'
                          : hasOpeningBid
                            ? 'border-[#D8BF84] bg-[#F6EED9]'
                            : 'border-[#DDD4C2] bg-[#F7F3EA]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6A605A]">
                        {hasOpeningBid ? 'Current Highest Bid' : 'Opening Base Price'}
                      </div>
                      <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#5E1725] sm:text-3xl">
                        {hasOpeningBid
                          ? formatAuctionPrice(state?.current_highest_bid)
                          : formatAuctionPrice(currentPlayer.base_price)}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-[#4E4540]">
                        {leadingTeam ? `Leading: ${leadingTeam.name}` : 'No bids placed yet'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-dashed border-[#D4C9B4] bg-[#F7F3EA] p-6 text-center">
                    <div className="font-editorial text-lg font-semibold text-[#1C1716]">
                      No Player Currently on Stage
                    </div>
                    <p className="mt-1 text-xs text-[#5F554F]">
                      Your bid controls below unlock automatically when the auctioneer opens a lot.
                    </p>
                  </div>
                )}

                {/* Compact Live Activity on Current Player (3 latest bids) */}
                {currentPlayerRecentBids.length > 0 ? (
                  <div className="rounded-md border border-[#DED5C3] bg-[#F7F3EA] px-3.5 py-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6A605A]">
                      <Activity className="h-3.5 w-3.5 text-[#5E1725]" />
                      <span>Latest Floor Bids</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {currentPlayerRecentBids.map((b, i) => {
                        const tm = snapshot.teams.find((t) => t.id === b.team_id);
                        return (
                          <span
                            key={b.id}
                            className={
                              i === 0
                                ? 'font-semibold text-[#5E1725]'
                                : 'text-[#5F554F]'
                            }
                          >
                            {tm?.name ?? 'Team'}:{' '}
                            <span className="font-mono tabular-nums">{formatAuctionPrice(b.amount)}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Paused indicator */}
                {state?.status === 'paused' ? (
                  <div className="flex items-center gap-2.5 rounded-md border border-[#E3CE9E] bg-[#FBF3E0] px-3.5 py-2.5 text-xs font-medium text-[#7D5110] sm:px-4 sm:py-3 sm:text-sm">
                    <PauseCircle className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                    <span>Bidding is paused by the auctioneer. Controls lock until resumed.</span>
                  </div>
                ) : null}

                {/* Always-Visible Mobile-Friendly Bidding Deck */}
                <div className="sticky bottom-2 z-30 space-y-2.5 rounded-lg border border-[#D4C9B4] bg-[#FFFDF9] p-3.5 shadow-[0_-6px_24px_rgba(28,23,22,0.1)] sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#6A605A]">
                      <span>Quick Bid Increments</span>
                      <span className="font-mono">
                        Min step: {formatAuctionPrice(state?.bid_increment ?? 1_000_000)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {QUICK_BID_INCREMENTS.map((step) => {
                        const targetAmount = computeCustomIncrementBidAmount(
                          state,
                          currentPlayer,
                          step.amount
                        );
                        const stepEligibility = evaluateCaptainBidEligibility({
                          team: myTeam,
                          auctionState: state,
                          currentPlayer,
                          squadCount: myPurchases.length,
                          maxSquadSize,
                          customBidAmount: targetAmount,
                        });
                        const isThisPending = isPending && pendingLabel === step.label;

                        return (
                          <GlassButton
                            key={step.label}
                            type="button"
                            variant={stepEligibility.canBid ? 'gold' : 'ghost'}
                            disabled={!stepEligibility.canBid || isPending}
                            onClick={() => submitBid(targetAmount, step.label)}
                            className="flex-col gap-0.5 py-2.5 text-center"
                          >
                            <span className="text-sm font-bold leading-tight">
                              {isThisPending ? 'Bidding…' : step.label}
                            </span>
                            <span className="font-mono text-[11px] font-semibold tabular-nums opacity-85">
                              {currentPlayer ? `→ ${formatAuctionPrice(targetAmount)}` : 'Ready'}
                            </span>
                          </GlassButton>
                        );
                      })}
                    </div>
                  </div>

                  <GlassButton
                    type="button"
                    variant={baseEligibility.canBid ? 'primary' : 'ghost'}
                    disabled={!baseEligibility.canBid || isPending}
                    onClick={() => submitBid(baseEligibility.nextBidAmount, 'primary')}
                    className="w-full py-4 text-base font-bold sm:text-lg"
                  >
                    <Gavel className="h-5 w-5 shrink-0" />
                    <span className="truncate">
                      {isPending && pendingLabel === 'primary'
                        ? 'Submitting Bid…'
                        : baseEligibility.canBid
                          ? hasOpeningBid
                            ? `Place Bid · ${formatAuctionPrice(baseEligibility.nextBidAmount)}`
                            : `Bid Base Price · ${formatAuctionPrice(baseEligibility.nextBidAmount)}`
                          : baseEligibility.reason || 'Bidding Unavailable'}
                    </span>
                  </GlassButton>
                </div>

                {showFeedback ? (
                  <div
                    className={`rounded-md border px-4 py-3 text-xs font-semibold sm:text-sm ${
                      showFeedback.ok
                        ? 'border-[#B4D6C2] bg-[#EAF4EE] text-[#175536]'
                        : 'border-[#E6BEBE] bg-[#FCEEEE] text-[#8A2424]'
                    }`}
                  >
                    {showFeedback.text}
                  </div>
                ) : null}
              </div>
            )}
          </GlassCard>
        ) : null}

        {tab === 'squad' ? (
          <GlassCard accentTop className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D3] pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6D38]">
                  Franchise Signings
                </div>
                <h2 className="mt-0.5 font-editorial text-xl font-semibold text-[#1C1716]">
                  Purchased Squad ({myPurchases.length})
                </h2>
              </div>
              <span className="text-xs font-medium text-[#6A605A]">
                Read-only · Auctioneer Verified
              </span>
            </div>
            {myPurchases.length > 0 ? (
              <div className="divide-y divide-[#EAE2D3]">
                {myPurchases.map((p) => {
                  const pl = snapshot.players.find((x) => x.id === p.player_id);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#1C1716]">
                          {pl?.name ?? 'Player'}
                        </div>
                        <div className="truncate text-xs text-[#6A605A]">
                          {pl?.cricket_role} · {pl?.academic_year} · {pl?.department}
                          {pl?.category ? ` · Cat ${pl.category}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0 font-mono font-bold tabular-nums text-[#5E1725]">
                        {formatAuctionPrice(p.final_price)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-[#6A605A]">
                Your team has not purchased any players yet.
              </p>
            )}
          </GlassCard>
        ) : null}

        {tab === 'history' ? (
          <GlassCard accentTop className="p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2 border-b border-[#EAE2D3] pb-3">
              <History className="h-4 w-4 text-[#5E1725]" />
              <h2 className="font-editorial text-xl font-semibold text-[#1C1716]">
                Team Bidding History
              </h2>
            </div>
            {myBids.length > 0 ? (
              <div className="divide-y divide-[#EAE2D3] text-sm">
                {myBids.map((b) => {
                  const pl = snapshot.players.find((x) => x.id === b.player_id);
                  return (
                    <div key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#1C1716]">
                          {pl?.name ?? 'Player'}
                        </div>
                        <div className="font-mono text-xs text-[#7D726B]">
                          {new Date(b.created_at).toLocaleTimeString()}
                        </div>
                      </div>
                      <div className="shrink-0 font-mono font-bold tabular-nums text-[#1C1716]">
                        {formatAuctionPrice(b.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-[#6A605A]">
                No bids placed by your team yet.
              </p>
            )}
          </GlassCard>
        ) : null}
      </main>
    </div>
  );
}
