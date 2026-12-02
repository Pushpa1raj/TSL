'use client';

import React, { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { GlassBadge, GlassCard, GlassInput, GlassSelect } from '@/components/glass/GlassPrimitives';
import { GlassNav } from '@/components/glass/GlassNav';
import { SetupNotice } from '@/components/auction/SetupNotice';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { formatAuctionPrice } from '@/lib/currency';
import type { AuctionSnapshot, UserRole } from '@/types/auction';

export function PlayerDirectoryClient({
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
  const [yearFilter, setYearFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const counts = useMemo(() => {
    let pending = 0;
    let sold = 0;
    let unsold = 0;
    for (const p of snapshot.players) {
      if (p.auction_status === 'pending') pending++;
      else if (p.auction_status === 'sold') sold++;
      else if (p.auction_status === 'unsold') unsold++;
    }
    return { total: snapshot.players.length, pending, sold, unsold };
  }, [snapshot.players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.players.filter((p) => {
      if (yearFilter !== 'ALL' && p.academic_year !== yearFilter) return false;
      if (categoryFilter !== 'ALL' && (p.category ?? 'NONE') !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && p.auction_status !== statusFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.alt_name ?? ''} ${p.department} ${p.cricket_role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.players, search, yearFilter, categoryFilter, statusFilter]);

  if (!snapshot.configured) {
    return (
      <div className="min-h-screen bg-[#F7F3EA] pb-16">
        <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />
        <SetupNotice message={snapshot.configError} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F3EA] pb-16">
      <GlassNav role={role} teamName={myTeamName} muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-6 flex w-full max-w-7xl flex-col gap-6 px-3 sm:px-6">
        {/* Editorial Heading & Summary */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 border-b border-[#DED5C3] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B6D38]">
                <Users className="h-3.5 w-3.5" />
                <span>TSL Season 3 Roster</span>
              </div>
              <h1 className="mt-1 font-editorial text-3xl font-semibold tracking-tight text-[#1C1716] sm:text-4xl">
                Public Player Directory
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-sm border border-[#D4C9B4] bg-[#FFFDF9] px-3 py-1 font-mono font-semibold text-[#1C1716]">
                Showing {filtered.length} / {counts.total}
              </span>
              <span className="rounded-sm border border-[#D8CEBC] bg-[#F1ECE1] px-2.5 py-1 font-medium text-[#4E4540]">
                Pending: {counts.pending}
              </span>
              <span className="rounded-sm border border-[#DEC0C7] bg-[#F8EDF0] px-2.5 py-1 font-semibold text-[#5E1725]">
                Sold: {counts.sold}
              </span>
              <span className="rounded-sm border border-[#E6BEBE] bg-[#FCEEEE] px-2.5 py-1 font-semibold text-[#8A2424]">
                Unsold: {counts.unsold}
              </span>
            </div>
          </div>

          <GlassCard className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8E837A]" />
                <GlassInput
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, dept, role…"
                  className="pl-10"
                />
              </div>

              <GlassSelect value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                <option value="ALL">All Academic Years</option>
                <option value="4th Year">4th Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="1st Year">1st Year</option>
              </GlassSelect>

              <GlassSelect value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="ALL">All Categories</option>
                <option value="A+">Category A+</option>
                <option value="A">Category A</option>
                <option value="B+">Category B+</option>
                <option value="B">Category B</option>
                <option value="NONE">Uncategorized (2nd–4th Yr)</option>
              </GlassSelect>

              <GlassSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="active">Live on Stage</option>
                <option value="sold">Sold</option>
                <option value="unsold">Unsold</option>
                <option value="skipped">Skipped</option>
              </GlassSelect>
            </div>
          </GlassCard>
        </section>

        {/* Mobile Card View + Desktop Table */}
        <GlassCard accentTop className="overflow-hidden p-0">
          {/* Mobile Cards (< md) */}
          <div className="divide-y divide-[#EAE2D3] md:hidden">
            {filtered.length > 0 ? (
              filtered.map((p) => {
                const assignedTeam = p.assigned_team_id
                  ? snapshot.teams.find((t) => t.id === p.assigned_team_id)
                  : null;
                return (
                  <div key={p.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-editorial text-lg font-semibold text-[#1C1716]">
                          {p.name}
                        </div>
                        {p.alt_name ? (
                          <div className="truncate text-xs text-[#6A605A]">
                            Alt: {p.alt_name}
                          </div>
                        ) : null}
                        <div className="mt-0.5 text-xs font-medium text-[#5E1725]">
                          {p.cricket_role} · {p.department}
                        </div>
                      </div>
                      <GlassBadge
                        tone={
                          p.auction_status === 'sold'
                            ? 'sold'
                            : p.auction_status === 'active'
                              ? 'live'
                              : p.auction_status === 'unsold'
                                ? 'unsold'
                                : p.auction_status === 'skipped'
                                  ? 'paused'
                                  : 'neutral'
                        }
                      >
                        {p.auction_status.toUpperCase()}
                      </GlassBadge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E4540]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-sm border border-[#D8CEBC] bg-[#F7F3EA] px-2 py-0.5">
                          {p.academic_year}
                        </span>
                        {p.category ? (
                          <span className="rounded-sm border border-[#D8BF84] bg-[#F6EED9] px-2 py-0.5 font-medium text-[#5B4212]">
                            Cat {p.category}
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-[#1C1716]">
                        Base {formatAuctionPrice(p.base_price)}
                      </span>
                    </div>

                    {assignedTeam ? (
                      <div className="flex items-center justify-between rounded-md border border-[#D8BF84] bg-[#F6EED9] px-3 py-2 text-xs">
                        <span className="font-semibold text-[#1C1716]">{assignedTeam.name}</span>
                        <span className="font-mono font-bold tabular-nums text-[#5E1725]">
                          {formatAuctionPrice(p.sold_price)}
                        </span>
                      </div>
                    ) : null}
                  </div>
                );
              })
            ) : (
              <div className="px-4 py-10 text-center text-sm text-[#6A605A]">
                No players match the current filters.
              </div>
            )}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-[#DED5C3] bg-[#EFE9DC] text-[11px] font-semibold uppercase tracking-wider text-[#5F554F]">
                <tr>
                  <th className="px-5 py-3.5">Player</th>
                  <th className="px-4 py-3.5">Year</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Base Price</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Team / Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D3]">
                {filtered.length > 0 ? (
                  filtered.map((p) => {
                    const assignedTeam = p.assigned_team_id
                      ? snapshot.teams.find((t) => t.id === p.assigned_team_id)
                      : null;
                    return (
                      <tr key={p.id} className="transition-colors hover:bg-[#F7F3EA]">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#1C1716]">{p.name}</div>
                          {p.alt_name ? (
                            <div className="text-xs text-[#6A605A]">Alt: {p.alt_name}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-[#4E4540]">{p.academic_year}</td>
                        <td className="px-4 py-3.5 text-[#4E4540]">{p.department}</td>
                        <td className="px-4 py-3.5 font-medium text-[#5E1725]">
                          {p.cricket_role}
                        </td>
                        <td className="px-4 py-3.5 text-[#4E4540]">{p.category ?? '—'}</td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[#1C1716]">
                          {formatAuctionPrice(p.base_price)}
                        </td>
                        <td className="px-4 py-3.5">
                          <GlassBadge
                            tone={
                              p.auction_status === 'sold'
                                ? 'sold'
                                : p.auction_status === 'active'
                                  ? 'live'
                                  : p.auction_status === 'unsold'
                                    ? 'unsold'
                                    : p.auction_status === 'skipped'
                                      ? 'paused'
                                      : 'neutral'
                            }
                          >
                            {p.auction_status.toUpperCase()}
                          </GlassBadge>
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {assignedTeam ? (
                            <div>
                              <div className="font-semibold text-[#1C1716]">{assignedTeam.name}</div>
                              <div className="font-mono font-bold text-[#5E1725]">
                                {formatAuctionPrice(p.sold_price)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#8E837A]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="px-5 py-10 text-center text-[#6A605A]">
                      No players match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </main>
    </div>
  );
}
