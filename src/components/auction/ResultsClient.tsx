'use client';

import React, { useMemo } from 'react';
import { Download, FileText, History, Trophy, XCircle } from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { exportAuctionCsv, exportAuctionPdf } from '@/lib/exportResults';
import { formatAuctionPrice, TOTAL_AUCTION_BUDGET } from '@/lib/currency';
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
      <div className="min-h-screen bg-[#F7F3EA] pb-16">
        <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />
        <SetupNotice message={snapshot.configError} />
      </div>
    );
  }

  const totalRemaining = snapshot.teams.reduce((sum, t) => sum + t.remaining_purse, 0);
  const totalSpent = TOTAL_AUCTION_BUDGET - totalRemaining;

  return (
    <div className="min-h-screen bg-[#F7F3EA] pb-20">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-6 flex w-full max-w-7xl flex-col gap-8 px-3 sm:px-6">
        {/* Header & Admin Export Controls */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DED5C3] pb-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
                <Trophy className="h-3.5 w-3.5" />
                <span>Official Standings &amp; Squads</span>
              </div>
              <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight text-[#1C1716] sm:text-4xl">
                TSL Season 3 Auction Results
              </h1>
            </div>

            {role === 'admin' ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <GlassButton
                  type="button"
                  variant="secondary"
                  onClick={() => exportAuctionCsv(snapshot)}
                >
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </GlassButton>
                <GlassButton
                  type="button"
                  variant="primary"
                  onClick={() => exportAuctionPdf(snapshot)}
                >
                  <FileText className="h-4 w-4" />
                  <span>Export PDF</span>
                </GlassButton>
              </div>
            ) : null}
          </div>

          <GlassCard accentTop className="p-5">
            <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
              <div className="rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6A605A]">
                  Total Auction Purse
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#1C1716] sm:text-xl">
                  {formatAuctionPrice(TOTAL_AUCTION_BUDGET)}
                </div>
              </div>
              <div className="rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6A605A]">
                  Total Spent
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#7D5110] sm:text-xl">
                  {formatAuctionPrice(totalSpent)}
                </div>
              </div>
              <div className="rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#175536]">
                  Remaining League Purse
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#175536] sm:text-xl">
                  {formatAuctionPrice(totalRemaining)}
                </div>
              </div>
              <div className="rounded-md border border-[#E4DCCB] bg-[#F7F3EA] px-4 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5E1725]">
                  Sold / Unsold
                </div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#5E1725] sm:text-xl">
                  {snapshot.purchases.length} / {unsoldPlayers.length}
                </div>
              </div>
            </div>
          </GlassCard>
        </section>

        {/* All 6 Team Squads */}
        <section className="space-y-4">
          <div className="border-b border-[#DED5C3] pb-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
              Franchise Rosters
            </div>
            <h2 className="mt-0.5 font-editorial text-2xl font-semibold text-[#1C1716]">
              Signed Squads by Franchise
            </h2>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {snapshot.teams.map((team) => {
              const teamPurchases = snapshot.purchases.filter((p) => p.team_id === team.id);
              const spent = team.starting_purse - team.remaining_purse;
              return (
                <GlassCard
                  key={team.id}
                  className="p-5"
                  style={{
                    borderTopWidth: '3px',
                    borderTopColor: team.primary_color || '#5E1725',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D3] pb-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamLogo team={team} size="lg" />
                      <div className="min-w-0">
                        <h3 className="truncate font-editorial text-xl font-semibold text-[#1C1716]">
                          {team.name}
                        </h3>
                        <p className="truncate text-xs text-[#6A605A]">
                          Captain: {team.captain_name}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-semibold text-[#1C1716]">
                        {teamPurchases.length} {teamPurchases.length === 1 ? 'Player' : 'Players'}
                      </div>
                      <div className="font-mono text-[#7D5110]">Spent: {formatAuctionPrice(spent)}</div>
                      <div className="font-mono font-semibold text-[#175536]">
                        Remaining: {formatAuctionPrice(team.remaining_purse)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 divide-y divide-[#EAE2D3]">
                    {teamPurchases.length > 0 ? (
                      teamPurchases.map((p) => {
                        const pl = snapshot.players.find((x) => x.id === p.player_id);
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-[#1C1716]">
                                {pl?.name ?? 'Player'}
                              </div>
                              <div className="truncate text-[11px] text-[#6A605A]">
                                {pl?.academic_year} · {pl?.cricket_role}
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
                      <p className="py-5 text-center text-xs text-[#7D726B]">
                        No players purchased yet.
                      </p>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>

        {/* Unsold Players + Complete Auction History */}
        <section className="grid gap-5 lg:grid-cols-2">
          <GlassCard className="p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#EAE2D3] pb-3">
              <div className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#1C1716]">
                <XCircle className="h-4 w-4 text-[#8A2424]" />
                <span>Unsold Players ({unsoldPlayers.length})</span>
              </div>
              <GlassBadge tone="unsold">No Deduction</GlassBadge>
            </div>
            <div className="max-h-96 divide-y divide-[#EAE2D3] overflow-y-auto pr-1 text-xs">
              {unsoldPlayers.length > 0 ? (
                unsoldPlayers.map((pl) => (
                  <div key={pl.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#1C1716]">{pl.name}</div>
                      <div className="truncate text-[#6A605A]">
                        {pl.academic_year} · {pl.department} · {pl.cricket_role}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono font-medium text-[#4E4540]">
                      Base {formatAuctionPrice(pl.base_price)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-[#7D726B]">No unsold players.</p>
              )}
            </div>
          </GlassCard>

          <GlassCard className="p-5">
            <div className="mb-3 flex items-center gap-2 border-b border-[#EAE2D3] pb-3 font-editorial text-lg font-semibold text-[#1C1716]">
              <History className="h-4 w-4 text-[#5E1725]" />
              <span>Complete Auction History</span>
            </div>
            <div className="max-h-96 divide-y divide-[#EAE2D3] overflow-y-auto pr-1 text-xs">
              {snapshot.events.length > 0 ? (
                snapshot.events.map((ev) => {
                  const pl = snapshot.players.find((x) => x.id === ev.player_id);
                  const tm = snapshot.teams.find((x) => x.id === ev.team_id);
                  return (
                    <div key={ev.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1C1716]">
                          {ev.event_type}
                          {pl ? ` · ${pl.name}` : ''}
                          {tm ? ` · ${tm.name}` : ''}
                        </div>
                        {ev.reason ? (
                          <div className="text-[#7D5110]">Reason: {ev.reason}</div>
                        ) : null}
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#7D726B]">
                        {new Date(ev.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="py-6 text-center text-[#7D726B]">No auction events recorded yet.</p>
              )}
            </div>
          </GlassCard>
        </section>
      </main>
    </div>
  );
}
