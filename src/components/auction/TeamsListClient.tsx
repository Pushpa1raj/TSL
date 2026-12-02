'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Shield, Users, Wallet } from 'lucide-react';
import { GlassBadge, GlassCard, GlassInput } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatAuctionPrice, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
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
      <div className="min-h-screen bg-[#F7F3EA] pb-16">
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
    <div className="min-h-screen bg-[#F7F3EA] pb-20">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-6 flex w-full max-w-7xl flex-col gap-6 px-3 sm:px-6">
        {/* Editorial Franchise Directory Header */}
        <section className="space-y-4">
          <div className="flex flex-col gap-4 border-b border-[#DED5C3] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>TSL Season 3 Franchises</span>
              </div>
              <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight text-[#1C1716] sm:text-4xl">
                Teams &amp; Squads ({snapshot.teams.length})
              </h1>
              <p className="mt-1.5 text-xs text-[#5F554F] sm:text-sm">
                League Purse:{' '}
                <span className="font-mono font-semibold text-[#1C1716]">
                  {formatAuctionPrice(TOTAL_AUCTION_BUDGET)}
                </span>{' '}
                · Spent:{' '}
                <span className="font-mono font-semibold text-[#7D5110]">
                  {formatAuctionPrice(totalSpent)}
                </span>{' '}
                · Remaining:{' '}
                <span className="font-mono font-semibold text-[#175536]">
                  {formatAuctionPrice(totalRemaining)}
                </span>
              </p>
            </div>

            <div className="w-full sm:w-72">
              <GlassInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter franchise or captain…"
              />
            </div>
          </div>

          {/* 6 Teams Grid */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
                  interactive
                  className={`flex min-w-0 flex-col justify-between p-5 ${
                    isLeading ? 'ring-1 ring-[#B3924F]' : ''
                  }`}
                  style={{
                    borderTopWidth: '3px',
                    borderTopColor: team.primary_color || '#5E1725',
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamLogo team={team} size="lg" />
                        <div className="min-w-0">
                          <h2 className="truncate font-editorial text-xl font-semibold text-[#1C1716]">
                            {team.name}
                          </h2>
                          <p className="truncate text-xs text-[#6A605A]">
                            Captain: {team.captain_name}
                          </p>
                        </div>
                      </div>
                      {isLeading ? <GlassBadge tone="gold">Leading</GlassBadge> : null}
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EAE2D3] pt-3.5 text-xs">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7D726B]">
                          Start
                        </div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#4E4540]">
                          {formatAuctionPrice(team.starting_purse, true)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7D726B]">
                          Spent
                        </div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-[#7D5110]">
                          {formatAuctionPrice(spent)}
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#175536]">
                          <Wallet className="h-3 w-3 shrink-0" />
                          <span>Left</span>
                        </div>
                        <div className="mt-0.5 font-mono font-bold tabular-nums text-[#175536]">
                          {formatAuctionPrice(team.remaining_purse)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DC]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${remainingPct}%`,
                          backgroundColor: team.primary_color || '#5E1725',
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(team.id)}
                      className="mt-4 flex w-full items-center justify-between border-t border-[#EAE2D3] pt-3 text-xs font-semibold text-[#4E4540] transition-colors hover:text-[#5E1725]"
                    >
                      <span className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#5E1725]" />
                        <span>Purchased Squad ({teamPurchases.length})</span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-[#7D726B]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#7D726B]" />
                      )}
                    </button>

                    {isExpanded ? (
                      <div className="mt-2 max-h-56 divide-y divide-[#EAE2D3] overflow-y-auto text-xs">
                        {teamPurchases.length > 0 ? (
                          teamPurchases.map((p) => {
                            const pl = snapshot.players.find((x) => x.id === p.player_id);
                            return (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 py-2"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-[#1C1716]">
                                    {pl?.name ?? 'Player'}
                                  </div>
                                  <div className="truncate text-[11px] text-[#6A605A]">
                                    {pl?.cricket_role} · {pl?.academic_year}
                                    {pl?.category ? ` (${pl.category})` : ''}
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono font-bold tabular-nums text-[#5E1725]">
                                  {formatAuctionPrice(p.final_price)}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="py-4 text-center text-[#7D726B]">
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
        </section>
      </main>
    </div>
  );
}
