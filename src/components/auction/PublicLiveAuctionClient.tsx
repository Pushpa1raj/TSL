'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Gavel,
  Sparkles,
  UserCheck,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { GlassBadge, GlassCard } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { AuctionTimer } from '@/components/auction/AuctionTimer';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatAuctionPrice, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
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
              : 'Stage Ready';

  return (
    <div className="min-h-screen pb-20">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-6 flex w-full max-w-7xl flex-col gap-8 px-3 sm:px-6">
        {/* Live Announcement Strip */}
        {notice ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-[#D8BF84] bg-[#F6EED9] px-4 py-3 text-sm text-[#3F2E0C]">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-[#8A6D3B]" />
              <div>
                <span className="font-semibold">{notice.title}: </span>
                <span>{notice.message}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={clearNotice}
              className="shrink-0 text-xs font-semibold text-[#5E1725] hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Editorial Stage Section Heading */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DED5C3] pb-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
                Official Live Broadcast · TSL Season 3
              </div>
              <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight text-[#1C1716] sm:text-4xl">
                The Auction Stage
              </h1>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              {connectionStatus === 'connected' ? (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#B4D6C2] bg-[#EAF4EE] px-2.5 py-1 text-[#175536]">
                  <Wifi className="h-3.5 w-3.5" />
                  <span>Live Sync</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#E3CE9E] bg-[#FBF3E0] px-2.5 py-1 text-[#7D5110]">
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>{connectionStatus === 'reconnecting' ? 'Reconnecting…' : 'Offline'}</span>
                </span>
              )}
            </div>
          </div>

          {/* Centerpiece Stage Grid */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Current Player Spotlight (8 cols) */}
            <GlassCard accentTop className="p-5 sm:p-8 lg:col-span-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <GlassBadge tone={statusTone}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    <span>{statusLabel}</span>
                  </GlassBadge>
                  <AuctionTimer
                    timerEndsAt={state?.timer_ends_at ?? null}
                    status={state?.status ?? 'idle'}
                  />
                </div>
                <span className="font-mono text-xs text-[#6A605A]">
                  Min Step: {formatAuctionPrice(state?.bid_increment ?? 0)}
                </span>
              </div>

              {currentPlayer ? (
                <div className="grid items-start gap-6 sm:grid-cols-12 sm:gap-8">
                  {/* Framed Player Portrait */}
                  <div className="sm:col-span-4">
                    <div className="relative mx-auto aspect-[4/5] w-full max-w-[220px] overflow-hidden rounded-md border border-[#D4C9B4] bg-[#EFE9DC] sm:max-w-none">
                      {currentPlayer.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={currentPlayer.photo_url}
                          alt={currentPlayer.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#EFE9DC] px-4 text-center">
                          <span className="font-editorial text-5xl font-semibold tracking-tight text-[#5E1725]">
                            {currentPlayer.name
                              .split(/\s+/)
                              .map((w) => w[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                          <span className="border-t border-[#D4C9B4] pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6A605A]">
                            {currentPlayer.cricket_role}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Player Identity & Bid Ledger */}
                  <div className="min-w-0 space-y-5 sm:col-span-8">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2.5 py-0.5 font-semibold text-[#4E4540]">
                          {currentPlayer.academic_year}
                        </span>
                        <span className="rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2.5 py-0.5 font-medium text-[#5F554F]">
                          {currentPlayer.department}
                        </span>
                        {currentPlayer.category ? (
                          <span className="rounded-sm border border-[#D8BF84] bg-[#F6EED9] px-2.5 py-0.5 font-semibold text-[#5B4212]">
                            Category {currentPlayer.category}
                          </span>
                        ) : null}
                      </div>

                      <h2 className="mt-3 font-editorial text-4xl font-semibold tracking-tight text-[#1C1716] sm:text-5xl">
                        {currentPlayer.name}
                      </h2>
                      {currentPlayer.alt_name ? (
                        <p className="mt-1 text-sm italic text-[#6A605A]">
                          Also listed as {currentPlayer.alt_name}
                        </p>
                      ) : null}
                      <p className="mt-1.5 text-sm font-semibold uppercase tracking-[0.12em] text-[#5E1725]">
                        {currentPlayer.cricket_role}
                      </p>
                    </div>

                    {/* Official SOLD / UNSOLD Banner */}
                    {state?.status === 'sold' && leadingTeam ? (
                      <div className="flex items-center gap-3 rounded-md border border-[#DEC0C7] bg-[#F8EDF0] px-4 py-3 text-sm font-semibold text-[#5E1725]">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <span>
                          SOLD TO {leadingTeam.name.toUpperCase()} FOR{' '}
                          {formatAuctionPrice(state.current_highest_bid)}
                        </span>
                      </div>
                    ) : state?.status === 'unsold' ? (
                      <div className="flex items-center gap-3 rounded-md border border-[#E6BEBE] bg-[#FCEEEE] px-4 py-3 text-sm font-semibold text-[#8A2424]">
                        <XCircle className="h-5 w-5 shrink-0" />
                        <span>MARKED UNSOLD — NO PURSE DEDUCTION</span>
                      </div>
                    ) : null}

                    {/* Price & Highest Bid Ledger */}
                    <div className="grid gap-3 rounded-md border border-[#DDD4C2] bg-[#F7F3EA] p-4 sm:grid-cols-2 sm:gap-5">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#6A605A]">
                          Base Price
                        </div>
                        <div className="mt-1 font-editorial text-3xl font-semibold tabular-nums text-[#1C1716]">
                          {formatAuctionPrice(currentPlayer.base_price)}
                        </div>
                        <div className="mt-1 font-mono text-xs text-[#6A605A]">
                          Increment: {formatAuctionPrice(state?.bid_increment ?? 0)}
                        </div>
                      </div>

                      <div className="border-t border-[#DED5C3] pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#5E1725]">
                          {state?.status === 'sold' ? 'Final Sold Price' : 'Current Highest Bid'}
                        </div>
                        <div className="mt-1 font-editorial text-4xl font-bold tabular-nums text-[#5E1725]">
                          {state?.highest_bid_team_id
                            ? formatAuctionPrice(state.current_highest_bid)
                            : 'No Bids Yet'}
                        </div>
                        <div className="mt-1 font-mono text-xs text-[#5F554F]">
                          {state?.status === 'open'
                            ? `Next valid bid: ${formatAuctionPrice(nextBid)}`
                            : `Phase: ${snapshot.config?.auction_phase?.replace('_', ' ') ?? 'not started'}`}
                        </div>
                      </div>
                    </div>

                    {/* Leading Team Banner */}
                    {leadingTeam ? (
                      <div className="flex items-center justify-between gap-3 rounded-md border border-[#D8BF84] bg-[#FAF4E6] px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3.5">
                          <TeamLogo team={leadingTeam} size="lg" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
                              {state?.status === 'sold' ? 'Winning Franchise' : 'Highest Bidding Team'}
                            </div>
                            <div className="truncate font-editorial text-xl font-semibold text-[#1C1716]">
                              {leadingTeam.name}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-right text-xs text-[#5F554F]">
                          <div>Capt. {leadingTeam.captain_name}</div>
                          <div className="font-mono font-semibold text-[#1B5E3C]">
                            {formatAuctionPrice(leadingTeam.remaining_purse)} left
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex min-h-[280px] flex-col items-center justify-center rounded-md border border-dashed border-[#D4C9B4] bg-[#F7F3EA]/70 p-8 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md border border-[#D8BF84] bg-[#F6EED9] text-[#5E1725]">
                    <Gavel className="h-6 w-6" />
                  </div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#1C1716] lg:text-3xl">
                    {state?.status === 'completed'
                      ? 'TSL Season 3 Auction Concluded'
                      : 'Auction Floor Ready for Next Lot'}
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-[#5F554F]">
                    {state?.status === 'completed'
                      ? 'All six franchise rosters and financial ledgers are finalized on the Results page.'
                      : 'The auctioneer will place the next player on the block shortly.'}
                  </p>
                </div>
              )}
            </GlassCard>

            {/* Right Column: Live Bid Ledger + Combined Purse Summary (4 cols) */}
            <GlassCard className="flex flex-col justify-between gap-5 p-5 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between border-b border-[#EAE2D3] pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                    <Activity className="h-4 w-4 text-[#5E1725]" />
                    <span>Live Bid Ledger</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#5E1725]">
                    {snapshot.purchases.length} Sold
                  </span>
                </div>

                <div className="mt-2 divide-y divide-[#EFE9DC]">
                  {currentPlayerBids.length > 0 ? (
                    currentPlayerBids.map((bid, idx) => {
                      const t = snapshot.teams.find((x) => x.id === bid.team_id);
                      const pl = snapshot.players.find((x) => x.id === bid.player_id);
                      return (
                        <div
                          key={bid.id}
                          className={`flex items-center justify-between gap-2.5 py-2.5 text-xs ${
                            idx === 0 ? 'font-semibold text-[#1C1716]' : 'text-[#5F554F]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {t ? <TeamLogo team={t} size="sm" /> : null}
                            <div className="min-w-0">
                              <div className="truncate">{t?.name ?? 'Team'}</div>
                              <div className="truncate text-[11px] text-[#7B7069]">
                                {pl?.name ?? ''}
                              </div>
                            </div>
                          </div>
                          <div
                            className={`shrink-0 font-mono font-semibold tabular-nums ${
                              idx === 0 ? 'text-[#5E1725]' : 'text-[#1C1716]'
                            }`}
                          >
                            {formatAuctionPrice(bid.amount)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-10 text-center text-xs text-[#7B7069]">
                      Accepted bids will stream here in real time.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2 rounded-md border border-[#E6DEC8] bg-[#F7F3EA] p-4 text-xs">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
                  League Purse Summary
                </div>
                <div className="flex items-center justify-between text-[#5F554F]">
                  <span>Total Combined Budget</span>
                  <span className="font-mono font-semibold text-[#1C1716]">
                    {formatAuctionPrice(TOTAL_AUCTION_BUDGET)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5F554F]">
                  <span>Total Spent</span>
                  <span className="font-mono font-semibold text-[#5E1725]">
                    {formatAuctionPrice(totalSpent)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#DED5C3] pt-2 text-[#1C1716]">
                  <span className="font-semibold">Remaining League Purse</span>
                  <span className="font-mono font-bold text-[#1B5E3C]">
                    {formatAuctionPrice(totalRemaining)}
                  </span>
                </div>
              </div>
            </GlassCard>
          </div>
        </section>

        {/* Section 2: Six Franchises Simultaneous Overview */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DED5C3] pb-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
                Six Competing Franchises
              </div>
              <h2 className="mt-0.5 font-editorial text-2xl font-semibold tracking-tight text-[#1C1716]">
                Franchise Purses & Squads
              </h2>
            </div>
            <Link
              href="/teams"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E1725] transition-colors hover:text-[#47101B]"
            >
              <span>Explore Full Squads</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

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
                  className={`p-5 ${
                    isLeading ? 'border-[#5E1725] ring-1 ring-[#5E1725]/25' : ''
                  }`}
                  style={{
                    borderTopWidth: '3px',
                    borderTopColor: team.primary_color || '#5E1725',
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamLogo team={team} size="md" />
                      <div className="min-w-0">
                        <h3 className="truncate font-editorial text-lg font-semibold text-[#1C1716]">
                          {team.name}
                        </h3>
                        <p className="truncate text-xs text-[#6A605A]">
                          Captain: {team.captain_name}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2.5 py-1 font-mono text-xs font-semibold text-[#1C1716]">
                      {squadCount} {squadCount === 1 ? 'Player' : 'Players'}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EAE2D3] pt-3.5 text-xs">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7069]">
                        Start
                      </div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#1C1716]">
                        {formatAuctionPrice(team.starting_purse, true)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7B7069]">
                        Spent
                      </div>
                      <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#5E1725]">
                        {formatAuctionPrice(spent)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1B5E3C]">
                        Remaining
                      </div>
                      <div className="mt-0.5 font-mono font-bold tabular-nums text-[#1B5E3C]">
                        {formatAuctionPrice(team.remaining_purse)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DC]">
                    <div
                      className="h-full rounded-full bg-[#B3924F] transition-all duration-500"
                      style={{ width: `${remainingPct}%` }}
                    />
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Section 3: Settlements, Purchases & Queue */}
        <section className="space-y-4">
          <div className="border-b border-[#DED5C3] pb-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
              Auction Floor Ledger
            </div>
            <h2 className="mt-0.5 font-editorial text-2xl font-semibold tracking-tight text-[#1C1716]">
              Activity & Upcoming Lots
            </h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-[#EAE2D3] pb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                <CheckCircle2 className="h-4 w-4 text-[#1B5E3C]" />
                <span>Sold & Unsold Feed</span>
              </div>
              <div className="divide-y divide-[#EFE9DC] text-xs">
                {recentAnnouncements.length > 0 ? (
                  recentAnnouncements.map((ev) => {
                    const pl = snapshot.players.find((p) => p.id === ev.player_id);
                    const tm = snapshot.teams.find((t) => t.id === ev.team_id);
                    const price = typeof ev.details?.final_price === 'number' ? ev.details.final_price : null;
                    return (
                      <div key={ev.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {ev.event_type === 'PLAYER_SOLD' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1B5E3C]" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-[#8A2424]" />
                          )}
                          <span className="truncate font-semibold text-[#1C1716]">
                            {pl?.name ?? 'Player'}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[#5F554F]">
                          {ev.event_type === 'PLAYER_SOLD'
                            ? `${tm?.name ?? ''} · ${formatAuctionPrice(price)}`
                            : ev.event_type === 'PLAYER_UNSOLD'
                              ? 'UNSOLD'
                              : 'REVERTED'}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-6 text-center text-[#7B7069]">
                    No player settlements recorded yet.
                  </p>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-[#EAE2D3] pb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                <UserCheck className="h-4 w-4 text-[#5E1725]" />
                <span>Recently Purchased</span>
              </div>
              <div className="divide-y divide-[#EFE9DC] text-xs">
                {snapshot.purchases.slice(0, 6).length > 0 ? (
                  snapshot.purchases.slice(0, 6).map((purchase) => {
                    const pl = snapshot.players.find((p) => p.id === purchase.player_id);
                    const tm = snapshot.teams.find((t) => t.id === purchase.team_id);
                    return (
                      <div key={purchase.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#1C1716]">
                            {pl?.name ?? 'Player'}
                          </div>
                          <div className="truncate text-[11px] text-[#6A605A]">
                            {tm?.name ?? 'Team'} · {pl?.cricket_role ?? ''}
                          </div>
                        </div>
                        <div className="shrink-0 font-mono font-bold tabular-nums text-[#5E1725]">
                          {formatAuctionPrice(purchase.final_price)}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-6 text-center text-[#7B7069]">
                    Purchased players will appear here.
                  </p>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-[#EAE2D3] pb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                <Clock className="h-4 w-4 text-[#8B6D38]" />
                <span>Upcoming Queue</span>
              </div>
              <div className="divide-y divide-[#EFE9DC] text-xs">
                {upcomingPlayers.length > 0 ? (
                  upcomingPlayers.map((pl) => (
                    <div key={pl.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#1C1716]">{pl.name}</div>
                        <div className="truncate text-[11px] text-[#6A605A]">
                          {pl.academic_year}
                          {pl.category ? ` (${pl.category})` : ''} · {pl.cricket_role}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#1C1716]">
                        {formatAuctionPrice(pl.base_price)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-[#7B7069]">No pending players in queue.</p>
                )}
              </div>
            </GlassCard>
          </div>
        </section>
      </main>
    </div>
  );
}
