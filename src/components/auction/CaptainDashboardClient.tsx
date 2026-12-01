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
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassBadge, GlassButton, GlassCard, GlassTabs } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { AuctionTimer } from '@/components/auction/AuctionTimer';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatCrore, QUICK_BID_INCREMENTS } from '@/lib/currency';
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
            text: `Bid accepted at ${formatCrore(res.data.amount)}!`,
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
      <div className="min-h-screen pb-16">
        <GlassNav role="captain" muted={muted} onToggleMute={onToggleMute} />
        <main className="mx-auto mt-10 max-w-2xl px-4 text-center text-white/75">
          Assigned team record could not be found. Contact the administrator.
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
    <div className="min-h-screen pb-24 sm:pb-16">
      <GlassNav
        role="captain"
        teamName={myTeam.name}
        muted={muted}
        onToggleMute={onToggleMute}
      />

      <main className="mx-auto mt-4 flex w-full max-w-5xl flex-col gap-4 px-3 sm:mt-5 sm:gap-5 sm:px-6">
        {/* Outbid / Sold / Status Banner */}
        {notice ? (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs backdrop-blur-md sm:px-4 sm:py-3 sm:text-sm ${
              notice.tone === 'outbid'
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                : 'border-sky-300/45 bg-sky-400/15 text-sky-50'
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
              className="shrink-0 text-xs font-semibold text-white/75 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Zone 1: Team Header Card */}
        <LiquidGlassArea
          className="rounded-3xl"
          options={{ rimWidth: 36, bend: 1.4, dispersion: 0.22, zoom: 1.06, highlight: 0.9 }}
        >
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <TeamLogo team={myTeam} size="md" />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold uppercase tracking-wider text-sky-200 sm:text-xs">
                    Captain · {captainName || myTeam.captain_name}
                  </div>
                  <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {myTeam.name}
                  </h1>
                </div>
              </div>

              <form action={logoutAction}>
                <GlassButton
                  type="submit"
                  variant="secondary"
                  useGlass={false}
                  className="bg-white/10 px-3 py-2 text-xs sm:px-4 sm:text-sm"
                >
                  <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>Sign Out</span>
                </GlassButton>
              </form>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3.5 sm:mt-5 sm:gap-4 sm:pt-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-medium uppercase text-emerald-100/75 sm:text-[11px]">
                  <Wallet className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate">Remaining</span>
                </div>
                <div className="mt-0.5 truncate text-base font-bold tabular-nums text-emerald-200 sm:text-2xl">
                  {formatCrore(myTeam.remaining_purse)}
                </div>
              </div>

              <div className="min-w-0">
                <div className="truncate text-[10px] font-medium uppercase text-white/55 sm:text-[11px]">
                  Spent
                </div>
                <div className="mt-0.5 truncate text-base font-bold tabular-nums text-amber-200 sm:text-2xl">
                  {formatCrore(totalSpent)}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[10px] font-medium uppercase text-white/55 sm:text-[11px]">
                  <Users className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                  <span className="truncate">Squad</span>
                </div>
                <div className="mt-0.5 truncate text-base font-bold tabular-nums text-white sm:text-2xl">
                  {myPurchases.length}
                  {maxSquadSize ? ` / ${maxSquadSize}` : ''}
                </div>
              </div>
            </div>
          </GlassCard>
        </LiquidGlassArea>

        {/* Navigation Tabs */}
        <div className="flex justify-start">
          <GlassTabs
            value={tab}
            onChange={setTab}
            items={[
              { id: 'bidding', label: 'Live Bidding' },
              { id: 'squad', label: 'My Squad', count: myPurchases.length },
              { id: 'history', label: 'Bid History', count: myBids.length },
            ]}
          />
        </div>

        {tab === 'bidding' ? (
          /* Zone 2: Live Mobile-First Bidding Deck */
          <LiquidGlassArea
            className="rounded-3xl"
            options={{ rimWidth: 38, bend: 1.45, dispersion: 0.24, zoom: 1.06, highlight: 0.92 }}
          >
            <GlassCard className="p-4 sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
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
                    <span>Leading Bid</span>
                  </GlassBadge>
                ) : null}
              </div>

              {state?.status === 'completed' ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <Trophy className="mb-3 h-10 w-10 text-amber-300" />
                  <h2 className="text-xl font-bold text-white">Auction Completed</h2>
                  <p className="mt-1 text-sm text-white/65">
                    Bidding has closed. View your final squad in the My Squad tab or on the Results page.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 sm:space-y-5">
                  {currentPlayer ? (
                    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-white/[0.05] sm:h-20 sm:w-20">
                          {currentPlayer.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={currentPlayer.photo_url}
                              alt={currentPlayer.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xl font-bold text-white/80">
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
                            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-200">
                              {currentPlayer.academic_year}
                            </span>
                            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/80">
                              {currentPlayer.department}
                            </span>
                            {currentPlayer.category ? (
                              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-100">
                                Cat {currentPlayer.category}
                              </span>
                            ) : null}
                          </div>
                          <h2 className="mt-1.5 truncate text-2xl font-bold text-white sm:text-3xl">
                            {currentPlayer.name}
                          </h2>
                          <p className="text-xs font-medium text-sky-200 sm:text-sm">
                            {currentPlayer.cricket_role} · Base {formatCrore(currentPlayer.base_price)}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-sky-300/30 bg-sky-400/10 px-4 py-3 sm:px-5 sm:py-3.5 sm:text-right">
                        <div className="text-[11px] uppercase tracking-wider text-sky-200/85">
                          {hasOpeningBid ? 'Current Highest Bid' : 'Opening Base Price'}
                        </div>
                        <div className="mt-0.5 text-2xl font-bold tabular-nums text-white sm:text-3xl">
                          {hasOpeningBid
                            ? formatCrore(state?.current_highest_bid)
                            : formatCrore(currentPlayer.base_price)}
                        </div>
                        <div className="text-xs text-white/75">
                          {leadingTeam ? `Leading: ${leadingTeam.name}` : 'No bids placed yet'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/20 p-5 text-center">
                      <div className="text-sm font-semibold text-white">
                        No Player Currently on Stage
                      </div>
                      <p className="mt-1 text-xs text-white/60">
                        Your bid controls below unlock automatically when the auctioneer starts bidding.
                      </p>
                    </div>
                  )}

                  {/* Compact Live Activity on Current Player (3 latest bids) */}
                  {currentPlayerRecentBids.length > 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/55">
                        <Activity className="h-3 w-3 text-sky-300" />
                        <span>Latest Bids</span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        {currentPlayerRecentBids.map((b, i) => {
                          const tm = snapshot.teams.find((t) => t.id === b.team_id);
                          return (
                            <span
                              key={b.id}
                              className={i === 0 ? 'font-semibold text-sky-200' : 'text-white/70'}
                            >
                              {tm?.name ?? 'Team'}: {formatCrore(b.amount)}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Paused indicator */}
                  {state?.status === 'paused' ? (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-3.5 py-2.5 text-xs text-amber-100 sm:px-4 sm:py-3 sm:text-sm">
                      <PauseCircle className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                      <span>Bidding is paused by the auctioneer. Buttons lock until resumed.</span>
                    </div>
                  ) : null}

                  {/* Always-Visible Mobile-Friendly Bidding Deck */}
                  <div className="sticky bottom-2 z-30 space-y-2.5 rounded-2xl border border-white/15 bg-black/80 p-3 backdrop-blur-xl sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-white/65">
                        <span>Quick Bid Increments</span>
                        <span>Min step: {formatCrore(state?.bid_increment ?? 1_000_000)}</span>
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
                              variant={stepEligibility.canBid ? 'secondary' : 'ghost'}
                              useGlass={false}
                              disabled={!stepEligibility.canBid || isPending}
                              onClick={() => submitBid(targetAmount, step.label)}
                              className={`flex-col gap-0.5 py-2.5 text-center ${
                                stepEligibility.canBid
                                  ? 'border-sky-300/35 bg-sky-400/15 text-white hover:border-sky-200/60 hover:bg-sky-400/25'
                                  : 'border-white/10 bg-white/[0.04] text-white/45'
                              }`}
                            >
                              <span className="text-sm font-bold leading-tight">
                                {isThisPending ? 'Bidding…' : step.label}
                              </span>
                              <span className="text-[11px] font-medium tabular-nums opacity-80">
                                {currentPlayer ? `→ ${formatCrore(targetAmount)}` : 'Ready'}
                              </span>
                            </GlassButton>
                          );
                        })}
                      </div>
                    </div>

                    <GlassButton
                      type="button"
                      variant={baseEligibility.canBid ? 'primary' : 'secondary'}
                      useGlass={false}
                      disabled={!baseEligibility.canBid || isPending}
                      onClick={() => submitBid(baseEligibility.nextBidAmount, 'primary')}
                      className={`w-full py-4 text-base font-bold sm:text-lg ${
                        baseEligibility.canBid
                          ? 'bg-gradient-to-r from-sky-500/45 to-emerald-500/45 hover:from-sky-500/55 hover:to-emerald-500/55'
                          : 'border-white/15 bg-white/[0.06]'
                      }`}
                    >
                      <Gavel className="h-5 w-5 shrink-0" />
                      <span className="truncate">
                        {isPending && pendingLabel === 'primary'
                          ? 'Submitting Bid…'
                          : baseEligibility.canBid
                            ? hasOpeningBid
                              ? `Place Bid · ${formatCrore(baseEligibility.nextBidAmount)}`
                              : `Bid Base Price · ${formatCrore(baseEligibility.nextBidAmount)}`
                            : baseEligibility.reason || 'Bidding Unavailable'}
                      </span>
                    </GlassButton>
                  </div>

                  {showFeedback ? (
                    <div
                      className={`rounded-2xl border px-4 py-3 text-xs font-medium sm:text-sm ${
                        showFeedback.ok
                          ? 'border-emerald-300/45 bg-emerald-500/15 text-emerald-100'
                          : 'border-rose-300/45 bg-rose-500/15 text-rose-100'
                      }`}
                    >
                      {showFeedback.text}
                    </div>
                  ) : null}
                </div>
              )}
            </GlassCard>
          </LiquidGlassArea>
        ) : null}

        {tab === 'squad' ? (
          <LiquidGlassArea className="rounded-3xl">
            <GlassCard className="p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white sm:text-lg">
                  Purchased Squad ({myPurchases.length})
                </h2>
                <span className="text-xs text-white/60">Read-only · Auctioneer Verified</span>
              </div>
              {myPurchases.length > 0 ? (
                <div className="divide-y divide-white/10">
                  {myPurchases.map((p) => {
                    const pl = snapshot.players.find((x) => x.id === p.player_id);
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {pl?.name ?? 'Player'}
                          </div>
                          <div className="truncate text-xs text-white/60">
                            {pl?.cricket_role} · {pl?.academic_year} · {pl?.department}
                            {pl?.category ? ` · Cat ${pl.category}` : ''}
                          </div>
                        </div>
                        <div className="shrink-0 font-bold tabular-nums text-sky-200">
                          {formatCrore(p.final_price)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-white/60">
                  Your team has not purchased any players yet.
                </p>
              )}
            </GlassCard>
          </LiquidGlassArea>
        ) : null}

        {tab === 'history' ? (
          <LiquidGlassArea className="rounded-3xl">
            <GlassCard className="p-4 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <History className="h-4 w-4 text-sky-300" />
                <h2 className="text-base font-semibold text-white sm:text-lg">
                  Team Bidding History
                </h2>
              </div>
              {myBids.length > 0 ? (
                <div className="divide-y divide-white/10 text-sm">
                  {myBids.map((b) => {
                    const pl = snapshot.players.find((x) => x.id === b.player_id);
                    return (
                      <div key={b.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-white">
                            {pl?.name ?? 'Player'}
                          </div>
                          <div className="text-xs text-white/55">
                            {new Date(b.created_at).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className="shrink-0 font-semibold tabular-nums text-white">
                          {formatCrore(b.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-white/60">
                  No bids placed by your team yet.
                </p>
              )}
            </GlassCard>
          </LiquidGlassArea>
        ) : null}
      </main>
    </div>
  );
}
