'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Shield, Users, Wallet } from 'lucide-react';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassBadge, GlassCard, GlassInput } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatCrore, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
import type { AuctionSnapshot, UserRole } from '@/types/auction';

export function TeamsListClient({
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
  const { snapshot, muted, onToggleMute } = useAuctionRealtime(initialSnapshot, myTeamId);
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return snapshot.teams;
    return snapshot.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.captain_name.toLowerCase().includes(q)
    );
  }, [snapshot.teams, search]);

  if (!snapshot.configured) {
    return (
      <div className="min-h-screen pb-16">
        <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />
        <SetupNotice message={snapshot.configError} />
      </div>
    );
  }

  const totalRemaining = snapshot.teams.reduce((sum, t) => sum + t.remaining_purse, 0);
  const totalSpent = TOTAL_AUCTION_BUDGET - totalRemaining;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="min-h-screen pb-20">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-4 flex w-full max-w-7xl flex-col gap-5 px-3 sm:mt-5 sm:px-6">
        {/* Header Summary */}
        <LiquidGlassArea className="rounded-3xl border border-white/15 sm:rounded-[2rem]">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-200">
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>TSL Season 3 Franchises</span>
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Teams & Squads ({snapshot.teams.length})
                </h1>
                <p className="mt-1 text-xs text-white/65 sm:text-sm">
                  Combined Purse: {formatCrore(TOTAL_AUCTION_BUDGET)} · Spent:{' '}
                  <span className="text-amber-200">{formatCrore(totalSpent)}</span> · Remaining:{' '}
                  <span className="text-emerald-200">{formatCrore(totalRemaining)}</span>
                </p>
              </div>

              <div className="w-full sm:w-64">
                <GlassInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter team or captain…"
                />
              </div>
            </div>
          </GlassCard>
        </LiquidGlassArea>

        {/* 6 Teams Grid (6 glass cards <= 12 shapes) */}
        <LiquidGlassArea
          className="rounded-3xl border border-white/15 p-3 sm:rounded-[2rem] sm:p-5"
          options={{
            rimWidth: 34,
            bend: 1.35,
            dispersion: 0.2,
            zoom: 1.05,
            highlight: 0.88,
          }}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredTeams.map((team) => {
              const teamPurchases = snapshot.purchases.filter((p) => p.team_id === team.id);
              const spent = team.starting_purse - team.remaining_purse;
              const remainingPct = Math.max(
                0,
                Math.min(100, (team.remaining_purse / team.starting_purse) * 100)
              );
              const isLeading = snapshot.auctionState?.highest_bid_team_id === team.id;
              const isExpanded = expandedIds[team.id] ?? true;

              return (
                <GlassCard
                  key={team.id}
                  className={`flex min-w-0 flex-col justify-between p-4 sm:p-5 ${
                    isLeading ? 'border-sky-300/60 ring-1 ring-sky-300/35' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamLogo team={team} size="md" />
                        <div className="min-w-0">
                          <h2 className="truncate text-base font-bold text-white sm:text-lg">
                            {team.name}
                          </h2>
                          <p className="truncate text-xs text-white/65">
                            Captain: {team.captain_name}
                          </p>
                        </div>
                      </div>
                      {isLeading ? <GlassBadge tone="live">Leading</GlassBadge> : null}
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                        <div className="text-[10px] uppercase text-white/50">Start</div>
                        <div className="mt-0.5 font-semibold tabular-nums text-white/85">
                          {formatCrore(team.starting_purse, true)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                        <div className="text-[10px] uppercase text-white/50">Spent</div>
                        <div className="mt-0.5 font-semibold tabular-nums text-amber-200">
                          {formatCrore(spent)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-300/20 bg-emerald-400/10 p-2.5">
                        <div className="flex items-center gap-1 text-[10px] uppercase text-emerald-100/70">
                          <Wallet className="h-3 w-3 shrink-0" />
                          <span>Left</span>
                        </div>
                        <div className="mt-0.5 font-bold tabular-nums text-emerald-100">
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

                    <button
                      type="button"
                      onClick={() => toggleExpand(team.id)}
                      className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/[0.08]"
                    >
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-sky-300" />
                        <span>Purchased Squad ({teamPurchases.length})</span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-white/60" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-white/60" />
                      )}
                    </button>

                    {isExpanded ? (
                      <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-0.5 text-xs">
                        {teamPurchases.length > 0 ? (
                          teamPurchases.map((p) => {
                            const pl = snapshot.players.find((x) => x.id === p.player_id);
                            return (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-white">
                                    {pl?.name ?? 'Player'}
                                  </div>
                                  <div className="truncate text-[11px] text-white/55">
                                    {pl?.cricket_role} · {pl?.academic_year}
                                    {pl?.category ? ` (${pl.category})` : ''}
                                  </div>
                                </div>
                                <span className="shrink-0 font-bold tabular-nums text-sky-200">
                                  {formatCrore(p.final_price)}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-4 text-center text-white/50">
                            No players purchased yet.
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </LiquidGlassArea>
      </main>
    </div>
  );
}
