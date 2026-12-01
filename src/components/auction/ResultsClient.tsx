'use client';

import React, { useMemo } from 'react';
import { Download, FileText, History, Trophy, XCircle } from 'lucide-react';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassBadge, GlassButton, GlassCard } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { exportAuctionCsv, exportAuctionPdf } from '@/lib/exportResults';
import { formatCrore, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
import type { AuctionSnapshot, UserRole } from '@/types/auction';

export function ResultsClient({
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

  const unsoldPlayers = useMemo(
    () => snapshot.players.filter((p) => p.auction_status === 'unsold'),
    [snapshot.players]
  );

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

  return (
    <div className="min-h-screen pb-16">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-4 flex w-full max-w-7xl flex-col gap-6 px-3 sm:mt-5 sm:px-6">
        {/* Header & Admin Export Controls */}
        <LiquidGlassArea className="rounded-3xl">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-200">
                  <Trophy className="h-4 w-4" />
                  <span>Official Standings & Squads</span>
                </div>
                <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                  TSL Season 3 Auction Results
                </h1>
              </div>

              {role === 'admin' ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <GlassButton
                    type="button"
                    variant="secondary"
                    useGlass={false}
                    onClick={() => exportAuctionCsv(snapshot)}
                    className="bg-white/10"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export CSV</span>
                  </GlassButton>
                  <GlassButton
                    type="button"
                    variant="primary"
                    useGlass={false}
                    onClick={() => exportAuctionPdf(snapshot)}
                    className="bg-sky-400/20"
                  >
                    <FileText className="h-4 w-4" />
                    <span>Export PDF</span>
                  </GlassButton>
                </div>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-4">
              <div>
                <div className="text-white/55">Total Auction Purse</div>
                <div className="mt-0.5 text-base font-bold text-white sm:text-lg">
                  {formatCrore(TOTAL_AUCTION_BUDGET)}
                </div>
              </div>
              <div>
                <div className="text-white/55">Total Spent</div>
                <div className="mt-0.5 text-base font-bold text-amber-200 sm:text-lg">
                  {formatCrore(totalSpent)}
                </div>
              </div>
              <div>
                <div className="text-white/55">Remaining League Purse</div>
                <div className="mt-0.5 text-base font-bold text-emerald-200 sm:text-lg">
                  {formatCrore(totalRemaining)}
                </div>
              </div>
              <div>
                <div className="text-white/55">Players Sold / Unsold</div>
                <div className="mt-0.5 text-base font-bold text-sky-200 sm:text-lg">
                  {snapshot.purchases.length} / {unsoldPlayers.length}
                </div>
              </div>
            </div>
          </GlassCard>
        </LiquidGlassArea>

        {/* All 6 Team Squads */}
        <LiquidGlassArea className="rounded-3xl">
          <div className="grid gap-5 lg:grid-cols-2">
            {snapshot.teams.map((team) => {
              const teamPurchases = snapshot.purchases.filter((p) => p.team_id === team.id);
              const spent = team.starting_purse - team.remaining_purse;
              return (
                <GlassCard key={team.id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamLogo team={team} size="md" />
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-bold text-white">{team.name}</h2>
                        <p className="truncate text-xs text-white/65">
                          Captain: {team.captain_name}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-semibold text-white">
                        {teamPurchases.length} {teamPurchases.length === 1 ? 'Player' : 'Players'}
                      </div>
                      <div className="text-amber-200">Spent: {formatCrore(spent)}</div>
                      <div className="text-emerald-200">
                        Remaining: {formatCrore(team.remaining_purse)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 divide-y divide-white/10">
                    {teamPurchases.length > 0 ? (
                      teamPurchases.map((p) => {
                        const pl = snapshot.players.find((x) => x.id === p.player_id);
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">
                                {pl?.name ?? 'Player'}
                              </div>
                              <div className="truncate text-[11px] text-white/60">
                                {pl?.academic_year} · {pl?.cricket_role}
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
                      <p className="py-4 text-center text-xs text-white/50">
                        No players purchased yet.
                      </p>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </LiquidGlassArea>

        {/* Unsold Players + Complete Auction History */}
        <LiquidGlassArea className="rounded-3xl">
          <div className="grid gap-5 lg:grid-cols-2">
            <GlassCard className="p-5">
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <XCircle className="h-4 w-4 text-rose-300" />
                  <span>Unsold Players ({unsoldPlayers.length})</span>
                </div>
                <GlassBadge tone="unsold">No Deduction</GlassBadge>
              </div>
              <div className="max-h-96 divide-y divide-white/10 overflow-y-auto pr-1 text-xs">
                {unsoldPlayers.length > 0 ? (
                  unsoldPlayers.map((pl) => (
                    <div key={pl.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{pl.name}</div>
                        <div className="truncate text-white/55">
                          {pl.academic_year} · {pl.department} · {pl.cricket_role}
                        </div>
                      </div>
                      <span className="shrink-0 text-white/75">
                        Base {formatCrore(pl.base_price)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-6 text-center text-white/55">No unsold players.</p>
                )}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5 text-sm font-semibold text-white">
                <History className="h-4 w-4 text-sky-300" />
                <span>Complete Auction History</span>
              </div>
              <div className="max-h-96 divide-y divide-white/10 overflow-y-auto pr-1 text-xs">
                {snapshot.events.length > 0 ? (
                  snapshot.events.map((ev) => {
                    const pl = snapshot.players.find((x) => x.id === ev.player_id);
                    const tm = snapshot.teams.find((x) => x.id === ev.team_id);
                    return (
                      <div key={ev.id} className="flex items-start justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="font-semibold text-white">
                            {ev.event_type}
                            {pl ? ` · ${pl.name}` : ''}
                            {tm ? ` · ${tm.name}` : ''}
                          </div>
                          {ev.reason ? (
                            <div className="text-amber-200/85">Reason: {ev.reason}</div>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-[11px] text-white/50">
                          {new Date(ev.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="py-6 text-center text-white/55">No auction events recorded yet.</p>
                )}
              </div>
            </GlassCard>
          </div>
        </LiquidGlassArea>
      </main>
    </div>
  );
}
