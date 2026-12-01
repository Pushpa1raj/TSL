'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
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
import { formatCrore } from '@/lib/currency';
import { evaluateCaptainBidEligibility } from '@/lib/biddingRules';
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
  const [bidFeedback, setBidFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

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

  const state = snapshot.auctionState;
  const eligibility = evaluateCaptainBidEligibility({
    team: myTeam,
    auctionState: state,
    currentPlayer,
    squadCount: myPurchases.length,
    maxSquadSize: snapshot.config?.max_squad_size ?? null,
  });

  const handlePlaceBid = () => {
    if (!currentPlayer || !state || !eligibility.canBid) return;
    setBidFeedback(null);

    startTransition(async () => {
      const res = await placeBidAction({
        playerId: currentPlayer.id,
        expectedVersion: state.version,
        bidAmount: eligibility.nextBidAmount,
      });

      if (res.ok && res.data) {
        setBidFeedback({
          ok: true,
          text: `Bid accepted at ${formatCrore(res.data.amount)}!`,
        });
      } else {
        setBidFeedback({
          ok: false,
          text: res.error || 'Bid rejected.',
        });
      }
      await refreshSnapshot();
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

  return (
    <div className="min-h-screen pb-20">
      <GlassNav
        role="captain"
        teamName={myTeam.name}
        muted={muted}
        onToggleMute={onToggleMute}
      />

      <main className="mx-auto mt-5 flex w-full max-w-5xl flex-col gap-5 px-3 sm:px-6">
        {/* Outbid / Sold / Status Banner */}
        {notice ? (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm backdrop-blur-md ${
              notice.tone === 'outbid'
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                : 'border-sky-300/45 bg-sky-400/15 text-sky-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <div>
                <span className="font-semibold">{notice.title}: </span>
                <span>{notice.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={clearNotice}
              className="text-xs font-semibold text-white/75 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Zone 1: Team Header Card */}
        <LiquidGlassArea
          className="rounded-[2rem] border border-white/15"
          options={{ rimWidth: 36, bend: 1.4, dispersion: 0.22, zoom: 1.06, highlight: 0.9 }}
        >
          <GlassCard className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <TeamLogo team={myTeam} size="lg" />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                    Captain Console · {captainName || myTeam.captain_name}
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-white">
                    {myTeam.name}
                  </h1>
                </div>
              </div>

              <form action={logoutAction}>
                <GlassButton type="submit" variant="secondary" useGlass={false} className="bg-white/10">
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </GlassButton>
              </form>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="rounded-2xl border border-emerald-300/25 bg-emerald-400/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase text-emerald-100/75">
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Remaining</span>
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-emerald-100 sm:text-2xl">
                  {formatCrore(myTeam.remaining_purse)}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5">
                <div className="text-[11px] font-medium uppercase text-white/55">Total Spent</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-amber-200 sm:text-2xl">
                  {formatCrore(totalSpent)}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase text-white/55">
                  <Users className="h-3.5 w-3.5" />
                  <span>Squad</span>
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums text-white sm:text-2xl">
                  {myPurchases.length}
                  {snapshot.config?.max_squad_size ? ` / ${snapshot.config.max_squad_size}` : ''}
                </div>
              </div>
            </div>
          </GlassCard>
        </LiquidGlassArea>

        {/* Navigation Tabs */}
        <div className="flex justify-center sm:justify-start">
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
            className="rounded-[2rem] border border-white/15"
            options={{ rimWidth: 38, bend: 1.45, dispersion: 0.24, zoom: 1.06, highlight: 0.92 }}
          >
            <GlassCard className="p-5 sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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
                    <span className="capitalize">{state?.status ?? 'idle'}</span>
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
                  <Trophy className="mb-3 h-10 w-10 text-amber-300" />
                  <h2 className="text-xl font-bold text-white">Auction Completed</h2>
                  <p className="mt-1 text-sm text-white/65">
                    Bidding has closed. View your final squad in the My Squad tab or on the Results page.
                  </p>
                </div>
              ) : currentPlayer ? (
                <div className="space-y-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-sky-200">
                          {currentPlayer.academic_year}
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-white/80">
                          {currentPlayer.department}
                        </span>
                        {currentPlayer.category ? (
                          <span className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-amber-100">
                            Cat {currentPlayer.category}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                        {currentPlayer.name}
                      </h2>
                      <p className="text-sm font-medium text-sky-200">
                        {currentPlayer.cricket_role} · Base {formatCrore(currentPlayer.base_price)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-sky-300/30 bg-sky-400/10 px-5 py-3.5 sm:text-right">
                      <div className="text-xs uppercase tracking-wider text-sky-200/80">
                        Current Highest Bid
                      </div>
                      <div className="mt-0.5 text-2xl font-bold tabular-nums text-white">
                        {state?.highest_bid_team_id
                          ? formatCrore(state.current_highest_bid)
                          : 'Opening Bid'}
                      </div>
                      <div className="text-xs text-white/75">
                        {leadingTeam ? `Leading: ${leadingTeam.name}` : 'No bids placed yet'}
                      </div>
                    </div>
                  </div>

                  {/* Paused indicator */}
                  {state?.status === 'paused' ? (
                    <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-sm text-amber-100">
                      <PauseCircle className="h-5 w-5 shrink-0" />
                      <span>Auction is currently paused by the administrator. Bidding is locked.</span>
                    </div>
                  ) : null}

                  {/* Big Thumb-Friendly Mobile Place Bid Action */}
                  <div className="sticky bottom-3 z-30 space-y-2 rounded-2xl bg-black/65 p-2 backdrop-blur-md sm:static sm:space-y-3 sm:bg-transparent sm:p-0 sm:pt-1 sm:backdrop-blur-none">
                    <GlassButton
                      type="button"
                      variant={eligibility.canBid ? 'primary' : 'secondary'}
                      useGlass={false}
                      disabled={!eligibility.canBid || isPending}
                      onClick={handlePlaceBid}
                      className={`w-full py-4 text-base font-bold sm:py-5 sm:text-lg ${
                        eligibility.canBid
                          ? 'bg-gradient-to-r from-sky-500/40 to-emerald-500/40 hover:from-sky-500/50 hover:to-emerald-500/50'
                          : 'bg-white/5'
                      }`}
                    >
                      <Gavel className="h-5 w-5 shrink-0" />
                      <span className="truncate">
                        {isPending
                          ? 'Submitting Bid…'
                          : eligibility.canBid
                            ? `Place Bid · ${formatCrore(eligibility.nextBidAmount)}`
                            : eligibility.reason || 'Bidding Unavailable'}
                      </span>
                    </GlassButton>

                    {eligibility.canBid ? (
                      <p className="text-center text-xs text-white/60">
                        Increment: {formatCrore(state?.bid_increment ?? 0)} · Validated atomically by server
                      </p>
                    ) : null}
                  </div>

                  {bidFeedback ? (
                    <div
                      className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
                        bidFeedback.ok
                          ? 'border-emerald-300/45 bg-emerald-500/15 text-emerald-100'
                          : 'border-rose-300/45 bg-rose-500/15 text-rose-100'
                      }`}
                    >
                      {bidFeedback.text}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-white/65">
                  Waiting for the administrator to select the next player.
                </div>
              )}
            </GlassCard>
          </LiquidGlassArea>
        ) : null}

        {tab === 'squad' ? (
          <LiquidGlassArea className="rounded-[2rem] border border-white/15">
            <GlassCard className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                  Purchased Squad ({myPurchases.length})
                </h2>
                <span className="text-xs text-white/60">Read-only · Verified by Auctioneer</span>
              </div>
              {myPurchases.length > 0 ? (
                <div className="divide-y divide-white/10">
                  {myPurchases.map((p) => {
                    const pl = snapshot.players.find((x) => x.id === p.player_id);
                    return (
                      <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                        <div>
                          <div className="font-semibold text-white">{pl?.name ?? 'Player'}</div>
                          <div className="text-xs text-white/60">
                            {pl?.cricket_role} · {pl?.academic_year} · {pl?.department}
                            {pl?.category ? ` · Cat ${pl.category}` : ''}
                          </div>
                        </div>
                        <div className="font-bold tabular-nums text-sky-200">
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
          <LiquidGlassArea className="rounded-[2rem] border border-white/15">
            <GlassCard className="p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <History className="h-4 w-4 text-sky-300" />
                <h2 className="text-lg font-semibold text-white">Team Bidding History</h2>
              </div>
              {myBids.length > 0 ? (
                <div className="divide-y divide-white/10 text-sm">
                  {myBids.map((b) => {
                    const pl = snapshot.players.find((x) => x.id === b.player_id);
                    return (
                      <div key={b.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="font-medium text-white">{pl?.name ?? 'Player'}</div>
                          <div className="text-xs text-white/55">
                            {new Date(b.created_at).toLocaleTimeString()}
                          </div>
                        </div>
                        <div className="font-semibold tabular-nums text-white">
                          {formatCrore(b.amount)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-white/60">No bids placed by your team yet.</p>
              )}
            </GlassCard>
          </LiquidGlassArea>
        ) : null}
      </main>
    </div>
  );
}
