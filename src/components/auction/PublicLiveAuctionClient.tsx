'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  Clock,
  Gavel,
  Sparkles,
  UserCheck,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassBadge, GlassCard } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { AuctionTimer } from '@/components/auction/AuctionTimer';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatCrore, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
import { computeNextBidAmount } from '@/lib/biddingRules';
import type { AuctionSnapshot, UserRole } from '@/types/auction';

export function PublicLiveAuctionClient({
  initialSnapshot,
  role,
  myTeamName,
  myTeamId,
}: {
  initialSnapshot: AuctionSnapshot;
  role: UserRole | null;
  myTeamName: string | null;
  myTeamId: string | null;
}) {
  const {
    snapshot,
    connectionStatus,
    muted,
    onToggleMute,
    notice,
    clearNotice,
  } = useAuctionRealtime(initialSnapshot, myTeamId);

  const currentPlayer = useMemo(() => {
    const id = snapshot.auctionState?.current_player_id;
    return id ? snapshot.players.find((p) => p.id === id) ?? null : null;
  }, [snapshot.auctionState?.current_player_id, snapshot.players]);

  const leadingTeam = useMemo(() => {
    const id = snapshot.auctionState?.highest_bid_team_id;
    return id ? snapshot.teams.find((t) => t.id === id) ?? null : null;
  }, [snapshot.auctionState?.highest_bid_team_id, snapshot.teams]);

  const upcomingPlayers = useMemo(
    () =>
      snapshot.players
        .filter((p) => p.auction_status === 'pending' && p.id !== currentPlayer?.id)
        .slice(0, 6),
    [snapshot.players, currentPlayer?.id]
  );

  const currentPlayerBids = useMemo(() => {
    if (!currentPlayer) return snapshot.recentBids.slice(0, 8);
    return snapshot.recentBids.filter((b) => b.player_id === currentPlayer.id).slice(0, 8);
  }, [snapshot.recentBids, currentPlayer]);

  const recentAnnouncements = useMemo(
    () =>
      snapshot.events
        .filter((e) => ['PLAYER_SOLD', 'PLAYER_UNSOLD', 'AUCTION_UNDO'].includes(e.event_type))
        .slice(0, 6),
    [snapshot.events]
  );

  if (!snapshot.configured) {
    return (
      <div className="min-h-screen pb-16">
        <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />
        <SetupNotice message={snapshot.configError} />
      </div>
    );
  }

  const state = snapshot.auctionState;
  const totalRemaining = snapshot.teams.reduce((acc, t) => acc + t.remaining_purse, 0);
  const totalSpent = TOTAL_AUCTION_BUDGET - totalRemaining;
  const nextBid = computeNextBidAmount(state, currentPlayer);

  const statusTone =
    state?.status === 'open'
      ? 'live'
      : state?.status === 'sold'
        ? 'sold'
        : state?.status === 'unsold'
          ? 'unsold'
          : state?.status === 'paused'
            ? 'paused'
            : state?.status === 'completed'
              ? 'gold'
              : 'neutral';

  const statusLabel =
    state?.status === 'open'
      ? 'Bidding Open'
      : state?.status === 'paused'
        ? 'Bidding Paused'
        : state?.status === 'sold'
          ? 'Sold'
          : state?.status === 'unsold'
            ? 'Unsold'
            : state?.status === 'completed'
              ? 'Auction Completed'
              : 'Waiting for Next Player';

  return (
    <div className="min-h-screen pb-16">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-4 flex w-full max-w-7xl flex-col gap-6 px-3 sm:mt-5 sm:px-6">
        {/* Live Toast Banner */}
        {notice ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-sky-300" />
              <div>
                <span className="font-semibold">{notice.title}: </span>
                <span className="text-white/85">{notice.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={clearNotice}
              className="shrink-0 text-xs font-medium text-white/60 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Zone 1: Projector-Ready Hero Live Auction Stage */}
        <LiquidGlassArea
          className="rounded-3xl"
          options={{
            rimWidth: 40,
            bend: 1.45,
            dispersion: 0.24,
            zoom: 1.06,
            highlight: 0.92,
          }}
        >
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Current Player Spotlight */}
            <GlassCard className="p-5 sm:p-7 lg:col-span-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <GlassBadge tone={statusTone}>
                    <span className="h-2 w-2 rounded-full bg-current" />
                    <span>{statusLabel}</span>
                  </GlassBadge>
                  <AuctionTimer
                    timerEndsAt={state?.timer_ends_at ?? null}
                    status={state?.status ?? 'idle'}
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-white/70">
                  {connectionStatus === 'connected' ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Live Sync</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                      <span>{connectionStatus === 'reconnecting' ? 'Reconnecting…' : 'Offline'}</span>
                    </>
                  )}
                </div>
              </div>

              {currentPlayer ? (
                <div className="grid items-center gap-5 sm:grid-cols-12 sm:gap-6">
                  <div className="sm:col-span-4">
                    <div className="relative mx-auto aspect-[4/5] w-full max-w-[220px] overflow-hidden rounded-3xl border border-white/20 bg-white/[0.04] sm:max-w-none">
                      {currentPlayer.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentPlayer.photo_url}
                          alt={currentPlayer.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/75">
                          <span className="text-4xl font-bold tracking-tight text-white lg:text-5xl">
                            {currentPlayer.name
                              .split(/\s+/)
                              .map((w) => w[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                          <span className="text-xs uppercase tracking-widest text-white/50">
                            {currentPlayer.cricket_role}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-4 sm:col-span-8">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-sky-200">
                          {currentPlayer.academic_year}
                        </span>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-white/80">
                          {currentPlayer.department}
                        </span>
                        {currentPlayer.category ? (
                          <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-100">
                            Category {currentPlayer.category}
                          </span>
                        ) : null}
                      </div>

                      <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                        {currentPlayer.name}
                      </h1>
                      {currentPlayer.alt_name ? (
                        <p className="mt-1 text-sm text-white/60">
                          Also listed as: {currentPlayer.alt_name}
                        </p>
                      ) : null}
                      <p className="mt-1 text-base font-medium text-sky-200 sm:text-lg">
                        {currentPlayer.cricket_role}
                      </p>
                    </div>

                    {/* Settlement Announcement Ribbon when SOLD or UNSOLD */}
                    {state?.status === 'sold' && leadingTeam ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-emerald-300/40 bg-emerald-400/15 px-4 py-3 text-sm font-semibold text-emerald-100">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <span>
                          SOLD TO {leadingTeam.name.toUpperCase()} FOR{' '}
                          {formatCrore(state.current_highest_bid)}
                        </span>
                      </div>
                    ) : state?.status === 'unsold' ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-rose-300/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-100">
                        <XCircle className="h-5 w-5 shrink-0" />
                        <span>PLAYER MARKED UNSOLD — NO PURSE DEDUCTION</span>
                      </div>
                    ) : null}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4">
                        <div className="text-xs font-medium uppercase tracking-wider text-white/55">
                          Base Price
                        </div>
                        <div className="mt-1 text-2xl font-bold tabular-nums text-white lg:text-3xl">
                          {formatCrore(currentPlayer.base_price)}
                        </div>
                        <div className="mt-1 text-xs text-white/55">
                          Min step: {formatCrore(state?.bid_increment ?? 0)}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-sky-300/35 bg-sky-400/10 p-4">
                        <div className="text-xs font-medium uppercase tracking-wider text-sky-200/85">
                          {state?.status === 'sold' ? 'Final Sold Price' : 'Current Highest Bid'}
                        </div>
                        <div className="mt-1 text-3xl font-bold tabular-nums text-white lg:text-4xl">
                          {state?.highest_bid_team_id
                            ? formatCrore(state.current_highest_bid)
                            : 'No Bids Yet'}
                        </div>
                        <div className="mt-1 text-xs text-sky-100/85">
                          {state?.status === 'open'
                            ? `Next valid bid: ${formatCrore(nextBid)}`
                            : `Phase: ${snapshot.config?.auction_phase?.replace('_', ' ') ?? 'not started'}`}
                        </div>
                      </div>
                    </div>

                    {leadingTeam ? (
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/[0.06] px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <TeamLogo team={leadingTeam} size="md" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                              {state?.status === 'sold' ? 'Winning Team' : 'Highest Bidding Team'}
                            </div>
                            <div className="truncate text-lg font-bold text-white">
                              {leadingTeam.name}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-xs text-white/75">
                          <div>Captain: {leadingTeam.captain_name}</div>
                          <div className="font-semibold text-emerald-200">
                            {formatCrore(leadingTeam.remaining_purse)} left
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
                  <Gavel className="mb-3 h-10 w-10 text-sky-300/80" />
                  <h1 className="text-2xl font-bold text-white lg:text-3xl">
                    {state?.status === 'completed'
                      ? 'TSL Season 3 Auction Complete'
                      : 'Auction Stage Ready'}
                  </h1>
                  <p className="mt-2 max-w-md text-sm text-white/65">
                    {state?.status === 'completed'
                      ? 'All final squads and financial summaries are published on the Results page.'
                      : 'Waiting for the auctioneer to bring the next player onto the live stage.'}
                  </p>
                </div>
              )}
            </GlassCard>

            {/* Live Bid Feed & Tournament Summary */}
            <GlassCard className="flex flex-col justify-between gap-4 p-5 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Activity className="h-4 w-4 text-sky-300" />
                    <span>Live Bid Activity</span>
                  </div>
                  <span className="text-xs text-white/60">
                    {snapshot.purchases.length} Sold
                  </span>
                </div>

                <div className="mt-3 divide-y divide-white/10">
                  {currentPlayerBids.length > 0 ? (
                    currentPlayerBids.map((bid, idx) => {
                      const t = snapshot.teams.find((x) => x.id === bid.team_id);
                      const pl = snapshot.players.find((x) => x.id === bid.player_id);
                      return (
                        <div
                          key={bid.id}
                          className={`flex items-center justify-between gap-2 py-2.5 text-xs ${
                            idx === 0 ? 'font-semibold text-white' : 'text-white/80'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {t ? <TeamLogo team={t} size="sm" /> : null}
                            <div className="min-w-0">
                              <div className="truncate">{t?.name ?? 'Team'}</div>
                              <div className="truncate text-[11px] text-white/55">
                                {pl?.name ?? ''}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 font-bold tabular-nums text-sky-200">
                            {formatCrore(bid.amount)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-8 text-center text-xs text-white/55">
                      Accepted bids will appear here in real time.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-white/10 pt-3.5 text-xs">
                <div className="flex items-center justify-between text-white/65">
                  <span>Combined Purse</span>
                  <span className="font-semibold text-white">
                    {formatCrore(TOTAL_AUCTION_BUDGET)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-white/65">
                  <span>Total Spent</span>
                  <span className="font-semibold text-amber-200">{formatCrore(totalSpent)}</span>
                </div>
                <div className="flex items-center justify-between text-white/65">
                  <span>Remaining Purse</span>
                  <span className="font-semibold text-emerald-200">
                    {formatCrore(totalRemaining)}
                  </span>
                </div>
              </div>
            </GlassCard>
          </div>
        </LiquidGlassArea>

        {/* Zone 2: All 6 Teams Simultaneous Overview */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-white">
                Franchise Purses & Squads
              </h2>
              <p className="text-xs text-white/60">
                Starting purse: ₹100 Cr per team (₹600 Cr total)
              </p>
            </div>
            <Link
              href="/teams"
              className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-white/15 hover:text-white"
            >
              View Teams & Squads →
            </Link>
          </div>

          <LiquidGlassArea
            className="rounded-3xl"
            options={{
              rimWidth: 34,
              bend: 1.35,
              dispersion: 0.2,
              zoom: 1.05,
              highlight: 0.88,
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {snapshot.teams.map((team) => {
                const squadCount = snapshot.purchases.filter((p) => p.team_id === team.id).length;
                const spent = team.starting_purse - team.remaining_purse;
                const remainingPct = Math.max(
                  0,
                  Math.min(100, (team.remaining_purse / team.starting_purse) * 100)
                );
                const isLeading = state?.highest_bid_team_id === team.id;

                return (
                  <GlassCard
                    key={team.id}
                    interactive
                    className={`p-5 ${isLeading ? 'border-sky-300/60 ring-1 ring-sky-300/35' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamLogo team={team} size="md" />
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-white">{team.name}</h3>
                          <p className="truncate text-xs text-white/65">
                            Captain: {team.captain_name}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white">
                        {squadCount} {squadCount === 1 ? 'Player' : 'Players'}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-xs">
                      <div>
                        <div className="text-[10px] uppercase text-white/50">Start</div>
                        <div className="mt-0.5 font-semibold tabular-nums text-white/85">
                          {formatCrore(team.starting_purse, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-white/50">Spent</div>
                        <div className="mt-0.5 font-semibold tabular-nums text-amber-200">
                          {formatCrore(spent)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-emerald-100/70">Remaining</div>
                        <div className="mt-0.5 font-bold tabular-nums text-emerald-200">
                          {formatCrore(team.remaining_purse)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500"
                        style={{ width: `${remainingPct}%` }}
                      />
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          </LiquidGlassArea>
        </section>

        {/* Zone 3: Announcements, Recent Purchases & Upcoming Queue */}
        <LiquidGlassArea
          className="rounded-3xl"
          options={{
            rimWidth: 34,
            bend: 1.35,
            dispersion: 0.2,
            zoom: 1.05,
            highlight: 0.85,
          }}
        >
          <div className="grid gap-4 lg:grid-cols-3">
            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                <span>Sold & Unsold Feed</span>
              </div>
              <div className="divide-y divide-white/10 text-xs">
                {recentAnnouncements.length > 0 ? (
                  recentAnnouncements.map((ev) => {
                    const pl = snapshot.players.find((p) => p.id === ev.player_id);
                    const tm = snapshot.teams.find((t) => t.id === ev.team_id);
                    const price = typeof ev.details?.final_price === 'number' ? ev.details.final_price : null;
                    return (
                      <div key={ev.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {ev.event_type === 'PLAYER_SOLD' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                          )}
                          <span className="truncate font-medium text-white">
                            {pl?.name ?? 'Player'}
                          </span>
                        </div>
                        <span className="shrink-0 text-white/75">
                          {ev.event_type === 'PLAYER_SOLD'
                            ? `${tm?.name ?? ''} · ${formatCrore(price)}`
                            : ev.event_type === 'PLAYER_UNSOLD'
                              ? 'UNSOLD'
                              : 'REVERTED'}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-4 text-white/55">No player settlements recorded yet.</p>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5 text-sm font-semibold text-white">
                <UserCheck className="h-4 w-4 text-sky-300" />
                <span>Recently Purchased</span>
              </div>
              <div className="divide-y divide-white/10 text-xs">
                {snapshot.purchases.slice(0, 6).length > 0 ? (
                  snapshot.purchases.slice(0, 6).map((purchase) => {
                    const pl = snapshot.players.find((p) => p.id === purchase.player_id);
                    const tm = snapshot.teams.find((t) => t.id === purchase.team_id);
                    return (
                      <div key={purchase.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {pl?.name ?? 'Player'}
                          </div>
                          <div className="truncate text-[11px] text-white/55">
                            {tm?.name ?? 'Team'} · {pl?.cricket_role ?? ''}
                          </div>
                        </div>
                        <div className="shrink-0 font-bold tabular-nums text-sky-200">
                          {formatCrore(purchase.final_price)}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-4 text-white/55">Purchased players will appear here.</p>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5 text-sm font-semibold text-white">
                <Clock className="h-4 w-4 text-amber-300" />
                <span>Upcoming Queue</span>
              </div>
              <div className="divide-y divide-white/10 text-xs">
                {upcomingPlayers.length > 0 ? (
                  upcomingPlayers.map((pl) => (
                    <div key={pl.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{pl.name}</div>
                        <div className="truncate text-[11px] text-white/55">
                          {pl.academic_year}
                          {pl.category ? ` (${pl.category})` : ''} · {pl.cricket_role}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-white/80">
                        {formatCrore(pl.base_price)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-white/55">No pending players in queue.</p>
                )}
              </div>
            </GlassCard>
          </div>
        </LiquidGlassArea>
      </main>
    </div>
  );
}
