'use client';

import React, { useMemo, useState, useTransition } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Gavel,
  LogOut,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  SkipForward,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassInput,
  GlassSelect,
  GlassTabs,
} from '@/components/glass/GlassPrimitives';
import { GlassModal } from '@/components/glass/GlassModal';
import { GlassNav } from '@/components/glass/GlassNav';
import { TeamLogo } from '@/components/auction/TeamLogo';
import { AuctionTimer } from '@/components/auction/AuctionTimer';
import { useAuctionRealtime } from '@/hooks/useAuctionRealtime';
import { createClient } from '@/lib/supabase/client';
import {
  croresToRupees,
  formatAuctionPrice,
  getCategoryBasePrice,
  ONE_CRORE,
  ONE_LAKH,
  rupeesToCrores,
} from '@/lib/currency';
import { exportAuctionCsv, exportAuctionPdf } from '@/lib/exportResults';
import { logoutAction } from '@/app/actions/auth';
import {
  completeAuctionAction,
  createPlayerAction,
  deletePlayerAction,
  markSoldAction,
  markUnsoldAction,
  openBiddingAction,
  pauseBiddingAction,
  requeuePlayerAction,
  resetTestAuctionAction,
  selectPlayerAction,
  skipPlayerAction,
  undoLastTransactionAction,
  updateAuctionConfigAction,
  updatePlayerAction,
  updateTeamDetailsAction,
} from '@/app/actions/admin';
import type { AcademicYear, AuctionSnapshot, Player, PlayerCategory } from '@/types/auction';

const INCREMENT_PRESETS = [
  { label: '₹10L', cr: '0.1', rupees: 10 * ONE_LAKH },
  { label: '₹20L', cr: '0.2', rupees: 20 * ONE_LAKH },
  { label: '₹50L', cr: '0.5', rupees: 50 * ONE_LAKH },
  { label: '₹1 Cr', cr: '1', rupees: 1 * ONE_CRORE },
];

export function AdminDashboardClient({ initialSnapshot }: { initialSnapshot: AuctionSnapshot }) {
  const { snapshot, muted, onToggleMute, refreshSnapshot } = useAuctionRealtime(initialSnapshot, null);
  const [tab, setTab] = useState<'stage' | 'players' | 'teams' | 'config' | 'audit'>('stage');
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const [selectedNextId, setSelectedNextId] = useState<string>('');
  const [basePriceCrOverride, setBasePriceCrOverride] = useState<string>('');
  const [incrementCrInput, setIncrementCrInput] = useState<string>(
    String(rupeesToCrores(initialSnapshot.auctionState?.bid_increment ?? 1_000_000))
  );

  const [lastSyncedInc, setLastSyncedInc] = useState(snapshot.auctionState?.bid_increment);
  if (snapshot.auctionState?.bid_increment && snapshot.auctionState.bid_increment !== lastSyncedInc) {
    setLastSyncedInc(snapshot.auctionState.bid_increment);
    setIncrementCrInput(String(rupeesToCrores(snapshot.auctionState.bid_increment)));
  }

  const [confirmAction, setConfirmAction] = useState<
    null | 'sold' | 'unsold' | 'skip' | 'complete'
  >(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoReason, setUndoReason] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetBasePrices, setResetBasePrices] = useState(true);

  const [playerSearch, setPlayerSearch] = useState('');
  const [playerStatusFilter, setPlayerStatusFilter] = useState('ALL');
  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [pName, setPName] = useState('');
  const [pAltName, setPAltName] = useState('');
  const [pDept, setPDept] = useState('');
  const [pYear, setPYear] = useState<AcademicYear>('4th Year');
  const [pRole, setPRole] = useState('All-Rounder');
  const [pCat, setPCat] = useState<string>('');
  const [pBaseCr, setPBaseCr] = useState('1');
  const [pPhotoUrl, setPPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [cfgBaseCr, setCfgBaseCr] = useState(
    String(rupeesToCrores(initialSnapshot.config?.default_base_price ?? 10_000_000))
  );
  const [cfgIncCr, setCfgIncCr] = useState(
    String(rupeesToCrores(initialSnapshot.config?.default_bid_increment ?? 1_000_000))
  );
  const [cfgTimer, setCfgTimer] = useState(
    String(initialSnapshot.config?.timer_duration_seconds ?? 30)
  );
  const [cfgMaxSquad, setCfgMaxSquad] = useState(
    initialSnapshot.config?.max_squad_size ? String(initialSnapshot.config.max_squad_size) : ''
  );
  const [cfgAllowReauction, setCfgAllowReauction] = useState(
    initialSnapshot.config?.allow_unsold_reauction ?? true
  );

  const [editTeamId, setEditTeamId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tCaptain, setTCaptain] = useState('');
  const [tLogo, setTLogo] = useState('');
  const [tColor, setTColor] = useState('#5E1725');

  const state = snapshot.auctionState;
  const currentPlayer = useMemo(() => {
    const id = state?.current_player_id;
    return id ? snapshot.players.find((p) => p.id === id) ?? null : null;
  }, [state?.current_player_id, snapshot.players]);

  const leadingTeam = useMemo(() => {
    const id = state?.highest_bid_team_id;
    return id ? snapshot.teams.find((t) => t.id === id) ?? null : null;
  }, [state?.highest_bid_team_id, snapshot.teams]);

  const pendingPlayers = useMemo(
    () => snapshot.players.filter((p) => p.auction_status === 'pending'),
    [snapshot.players]
  );

  const unsoldOrSkippedPlayers = useMemo(
    () => snapshot.players.filter((p) => p.auction_status === 'unsold' || p.auction_status === 'skipped'),
    [snapshot.players]
  );

  const currentPlayerBids = useMemo(() => {
    if (!currentPlayer) return [];
    return snapshot.recentBids.filter((b) => b.player_id === currentPlayer.id);
  }, [snapshot.recentBids, currentPlayer]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return snapshot.players.filter((p) => {
      if (playerStatusFilter !== 'ALL' && p.auction_status !== playerStatusFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.alt_name ?? ''} ${p.department} ${p.cricket_role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.players, playerSearch, playerStatusFilter]);

  const runAdminAction = (label: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setStatusBanner(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        setStatusBanner({ ok: true, text: `${label} succeeded.` });
      } else {
        setStatusBanner({ ok: false, text: res.error || `${label} failed.` });
      }
      await refreshSnapshot();
    });
  };

  const openCreatePlayer = () => {
    setEditingPlayer(null);
    setPName('');
    setPAltName('');
    setPDept('');
    setPYear('4th Year');
    setPRole('All-Rounder');
    setPCat('');
    setPBaseCr(cfgBaseCr || '1');
    setPPhotoUrl('');
    setPlayerModalOpen(true);
  };

  const openEditPlayer = (p: Player) => {
    setEditingPlayer(p);
    setPName(p.name);
    setPAltName(p.alt_name ?? '');
    setPDept(p.department);
    setPYear(p.academic_year);
    setPRole(p.cricket_role);
    setPCat(p.category ?? '');
    setPBaseCr(String(rupeesToCrores(p.base_price)));
    setPPhotoUrl(p.photo_url ?? '');
    setPlayerModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const supabase = createClient();
    if (!supabase) return;
    setUploadingPhoto(true);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `players/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('player-photos').upload(path, file, {
        upsert: true,
      });
      if (error) {
        setStatusBanner({ ok: false, text: `Photo upload failed: ${error.message}` });
      } else {
        const { data } = supabase.storage.from('player-photos').getPublicUrl(path);
        setPPhotoUrl(data.publicUrl);
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSavePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const baseRupees = croresToRupees(Number(pBaseCr));
    const cat = (pCat || null) as PlayerCategory | null;

    if (editingPlayer) {
      runAdminAction('Update player', async () => {
        const res = await updatePlayerAction({
          id: editingPlayer.id,
          name: pName,
          altName: pAltName || null,
          department: pDept,
          academicYear: pYear,
          cricketRole: pRole,
          category: cat,
          basePrice: baseRupees,
          photoUrl: pPhotoUrl || null,
        });
        if (res.ok) setPlayerModalOpen(false);
        return res;
      });
    } else {
      runAdminAction('Create player', async () => {
        const res = await createPlayerAction({
          name: pName,
          altName: pAltName || null,
          department: pDept,
          academicYear: pYear,
          cricketRole: pRole,
          category: cat,
          basePrice: baseRupees,
          photoUrl: pPhotoUrl || null,
        });
        if (res.ok) setPlayerModalOpen(false);
        return res;
      });
    }
  };

  const canOpen =
    Boolean(currentPlayer) &&
    state?.status !== 'open' &&
    state?.status !== 'sold' &&
    state?.status !== 'unsold' &&
    state?.status !== 'completed';
  const canPause = state?.status === 'open';
  const canSettle = Boolean(currentPlayer) && ['open', 'paused'].includes(state?.status ?? '');
  const canSold = canSettle && Boolean(state?.highest_bid_team_id);

  return (
    <div className="min-h-screen pb-20">
      <GlassNav role="admin" muted={muted} onToggleMute={onToggleMute} />

      <main className="mx-auto mt-5 flex w-full max-w-7xl flex-col gap-6 px-3 sm:px-6">
        {/* Auctioneer Masthead */}
        <GlassCard accentTop className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#B3924F]/60 bg-[#5E1725] text-[#F7F0E0]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6D38]">
                  TSL Season 3 · Broadcast Desk
                </div>
                <h1 className="truncate font-editorial text-2xl font-semibold tracking-tight text-[#1C1716] sm:text-3xl">
                  Auctioneer Control Center
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GlassButton
                type="button"
                variant="secondary"
                onClick={() => exportAuctionCsv(snapshot)}
                className="px-3 text-xs"
              >
                <Download className="h-4 w-4" />
                <span>CSV</span>
              </GlassButton>
              <GlassButton
                type="button"
                variant="secondary"
                onClick={() => exportAuctionPdf(snapshot)}
                className="px-3 text-xs"
              >
                <FileText className="h-4 w-4" />
                <span>PDF</span>
              </GlassButton>
              <form action={logoutAction}>
                <GlassButton type="submit" variant="danger" className="px-3 text-xs">
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </GlassButton>
              </form>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#EAE2D3] pt-3 text-xs text-[#5F554F]">
            <span>
              Phase:{' '}
              <strong className="uppercase text-[#1C1716]">
                {snapshot.config?.auction_phase?.replace('_', ' ') ?? 'not started'}
              </strong>
            </span>
            <span>
              Sold: <strong className="font-mono text-[#5E1725]">{snapshot.purchases.length}</strong>
            </span>
            <span>
              Pending: <strong className="font-mono text-[#1C1716]">{pendingPlayers.length}</strong>
            </span>
            <span>
              Unsold / Skipped:{' '}
              <strong className="font-mono text-[#8A2424]">{unsoldOrSkippedPlayers.length}</strong>
            </span>
          </div>

          {statusBanner ? (
            <div
              className={`mt-4 rounded-md border px-4 py-2.5 text-xs font-medium ${
                statusBanner.ok
                  ? 'border-[#B4D6C2] bg-[#EAF4EE] text-[#175536]'
                  : 'border-[#E6BEBE] bg-[#FCEEEE] text-[#8A2424]'
              }`}
            >
              {statusBanner.text}
            </div>
          ) : null}
        </GlassCard>

        <GlassTabs
          value={tab}
          onChange={setTab}
          items={[
            { id: 'stage', label: 'Live Auction Controls' },
            { id: 'players', label: 'Players', count: snapshot.players.length },
            { id: 'teams', label: 'Teams', count: snapshot.teams.length },
            { id: 'config', label: 'Rules & Reset' },
            { id: 'audit', label: 'Audit Log', count: snapshot.events.length },
          ]}
        />

        {/* TAB 1: LIVE STAGE CONTROLS */}
        {tab === 'stage' ? (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Primary Centerpiece & Grouped Controls */}
            <GlassCard accentTop className="space-y-6 p-5 sm:p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2D3] pb-3.5">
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
                    <span>Stage: {(state?.status ?? 'idle').toUpperCase()}</span>
                  </GlassBadge>
                  <AuctionTimer
                    timerEndsAt={state?.timer_ends_at ?? null}
                    status={state?.status ?? 'idle'}
                  />
                </div>
                <span className="font-mono text-xs text-[#5F554F]">
                  Min Step: <strong className="text-[#1C1716]">{formatAuctionPrice(state?.bid_increment ?? 0)}</strong>
                </span>
              </div>

              {/* Current Player Centerpiece */}
              {currentPlayer ? (
                <div className="grid items-center gap-5 sm:grid-cols-12">
                  <div className="flex items-center gap-4 sm:col-span-7">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-[#D4C9B4] bg-[#EFE9DC] sm:h-24 sm:w-24">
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
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-sm bg-[#EFE9DC] px-2 py-0.5 text-[#4E4540]">
                          {currentPlayer.academic_year}
                        </span>
                        <span className="rounded-sm bg-[#EFE9DC] px-2 py-0.5 text-[#5F554F]">
                          {currentPlayer.department}
                        </span>
                        {currentPlayer.category ? (
                          <span className="rounded-sm bg-[#F6EED9] px-2 py-0.5 text-[#5B4212]">
                            Cat {currentPlayer.category}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-2 truncate font-editorial text-3xl font-semibold tracking-tight text-[#1C1716]">
                        {currentPlayer.name}
                      </h2>
                      {currentPlayer.alt_name ? (
                        <p className="text-xs italic text-[#6A605A]">Alt: {currentPlayer.alt_name}</p>
                      ) : null}
                      <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-[#5E1725]">
                        {currentPlayer.cricket_role} · Base {formatAuctionPrice(currentPlayer.base_price)}
                      </p>
                    </div>
                  </div>

                  {/* Highest Bid Readout */}
                  <div className="rounded-md border border-[#D4C9B4] bg-[#F7F3EA] p-4 sm:col-span-5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E1725]">
                      {state?.status === 'sold' ? 'Sold Price' : 'Current Highest Bid'}
                    </div>
                    <div className="mt-1 font-editorial text-3xl font-bold tabular-nums text-[#5E1725]">
                      {state?.highest_bid_team_id
                        ? formatAuctionPrice(state.current_highest_bid)
                        : 'No Bids Yet'}
                    </div>
                    {leadingTeam ? (
                      <div className="mt-2.5 flex items-center gap-2 border-t border-[#DED5C3] pt-2.5">
                        <TeamLogo team={leadingTeam} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#1C1716]">
                            {leadingTeam.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#1B5E3C]">
                            {formatAuctionPrice(leadingTeam.remaining_purse)} left
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 font-mono text-xs text-[#6A605A]">
                        Opening at {formatAuctionPrice(currentPlayer.base_price)}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-[#CEC3AF] bg-[#F7F3EA] px-4 py-8 text-center">
                  <Gavel className="mx-auto mb-2 h-7 w-7 text-[#5E1725]" />
                  <div className="font-editorial text-lg font-semibold text-[#1C1716]">
                    No Player Staged
                  </div>
                  <p className="mt-1 text-xs text-[#5F554F]">
                    Select a pending player below and click Stage Player to prepare the lot.
                  </p>
                </div>
              )}

              {/* Grouped Flow & Settlement Controls */}
              <div className="grid gap-5 border-t border-[#EAE2D3] pt-5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6A605A]">
                    1 · Bidding Flow
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <GlassButton
                      type="button"
                      variant="success"
                      disabled={isPending || !canOpen}
                      onClick={() => runAdminAction('Open bidding', () => openBiddingAction())}
                    >
                      <Play className="h-4 w-4" />
                      <span>{state?.status === 'paused' ? 'Resume' : 'Start Bidding'}</span>
                    </GlassButton>

                    <GlassButton
                      type="button"
                      variant="gold"
                      disabled={isPending || !canPause}
                      onClick={() => runAdminAction('Pause bidding', () => pauseBiddingAction())}
                    >
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </GlassButton>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6A605A]">
                    2 · Final Settlement (Confirmed)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <GlassButton
                      type="button"
                      variant="primary"
                      disabled={isPending || !canSold}
                      onClick={() => setConfirmAction('sold')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Mark SOLD</span>
                    </GlassButton>

                    <GlassButton
                      type="button"
                      variant="danger"
                      disabled={isPending || !canSettle}
                      onClick={() => setConfirmAction('unsold')}
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Mark UNSOLD</span>
                    </GlassButton>
                  </div>
                </div>
              </div>

              {/* Next Lot & Increment Controls */}
              <div className="space-y-3 border-t border-[#EAE2D3] pt-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6A605A]">
                  3 · Stage Next Lot & Increment
                </div>
                <div className="grid gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <GlassSelect
                      value={selectedNextId || pendingPlayers[0]?.id || ''}
                      onChange={(e) => setSelectedNextId(e.target.value)}
                    >
                      {pendingPlayers.length > 0 ? (
                        pendingPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.academic_year}
                            {p.category ? ` ${p.category}` : ''}) · {formatAuctionPrice(p.base_price)}
                          </option>
                        ))
                      ) : (
                        <option value="">No pending players remaining</option>
                      )}
                    </GlassSelect>
                  </div>
                  <div className="sm:col-span-2">
                    <GlassInput
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={basePriceCrOverride}
                      onChange={(e) => setBasePriceCrOverride(e.target.value)}
                      placeholder="Base Cr"
                      title="Optional base price override in Crore"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <GlassButton
                      type="button"
                      variant="primary"
                      disabled={
                        isPending || !(selectedNextId || pendingPlayers[0]?.id) || state?.status === 'open'
                      }
                      onClick={() => {
                        const pid = selectedNextId || pendingPlayers[0]?.id;
                        if (!pid) return;
                        const override =
                          basePriceCrOverride.trim() !== ''
                            ? croresToRupees(Number(basePriceCrOverride))
                            : null;
                        runAdminAction('Select player', () => selectPlayerAction(pid, override));
                      }}
                      className="w-full"
                    >
                      <Gavel className="h-4 w-4" />
                      <span>Stage Lot</span>
                    </GlassButton>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-medium text-[#5F554F]">Min Increment:</span>
                  {INCREMENT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setIncrementCrInput(preset.cr);
                        runAdminAction(`Set increment ${preset.label}`, () =>
                          updateAuctionConfigAction({ bidIncrement: preset.rupees })
                        );
                      }}
                      className={`min-h-[34px] rounded-md border px-3 font-mono text-xs font-semibold transition-colors ${
                        state?.bid_increment === preset.rupees
                          ? 'border-[#5E1725] bg-[#5E1725] text-[#FFFDF9]'
                          : 'border-[#CEC3AF] bg-[#F7F3EA] text-[#1C1716] hover:bg-[#EFE9DC]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5">
                    <GlassInput
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={incrementCrInput}
                      onChange={(e) => setIncrementCrInput(e.target.value)}
                      className="min-h-[34px] w-20 py-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        runAdminAction('Update bid increment', () =>
                          updateAuctionConfigAction({
                            bidIncrement: croresToRupees(Number(incrementCrInput)),
                          })
                        )
                      }
                      className="min-h-[34px] rounded-md border border-[#CEC3AF] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#1C1716] hover:bg-[#EFE9DC]"
                    >
                      Set Cr
                    </button>
                  </div>
                </div>
              </div>

              {/* Exception & Lifecycle Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EAE2D3] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <GlassButton
                    type="button"
                    variant="secondary"
                    disabled={isPending || !canSettle}
                    onClick={() => setConfirmAction('skip')}
                    className="px-3 text-xs"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    <span>Skip Player</span>
                  </GlassButton>

                  <GlassButton
                    type="button"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => setUndoOpen(true)}
                    className="px-3 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Undo Last</span>
                  </GlassButton>
                </div>

                <GlassButton
                  type="button"
                  variant="danger"
                  disabled={isPending || state?.status === 'open' || state?.status === 'completed'}
                  onClick={() => setConfirmAction('complete')}
                  className="px-3 text-xs"
                >
                  Complete Auction
                </GlassButton>
              </div>
            </GlassCard>

            {/* Right Column: Current Bids & Unsold Pool */}
            <GlassCard className="flex flex-col gap-5 p-5 lg:col-span-4">
              <div>
                <h3 className="border-b border-[#EAE2D3] pb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                  Bids on Current Lot ({currentPlayerBids.length})
                </h3>
                <div className="mt-2 max-h-56 divide-y divide-[#EFE9DC] overflow-y-auto text-xs">
                  {currentPlayerBids.length > 0 ? (
                    currentPlayerBids.map((b, idx) => {
                      const tm = snapshot.teams.find((t) => t.id === b.team_id);
                      return (
                        <div
                          key={b.id}
                          className={`flex items-center justify-between py-2.5 ${
                            idx === 0 ? 'font-semibold text-[#5E1725]' : 'text-[#5F554F]'
                          }`}
                        >
                          <span className="truncate">{tm?.name ?? 'Team'}</span>
                          <span className="shrink-0 font-mono tabular-nums">
                            {formatAuctionPrice(b.amount)}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <p className="py-5 text-[#7B7069]">No bids recorded for the active player.</p>
                  )}
                </div>
              </div>

              <div className="border-t border-[#EAE2D3] pt-4">
                <h3 className="border-b border-[#EAE2D3] pb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1C1716]">
                  Unsold / Skipped Pool ({unsoldOrSkippedPlayers.length})
                </h3>
                <div className="mt-2 max-h-64 divide-y divide-[#EFE9DC] overflow-y-auto text-xs">
                  {unsoldOrSkippedPlayers.length > 0 ? (
                    unsoldOrSkippedPlayers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#1C1716]">{p.name}</div>
                          <div className="text-[11px] text-[#6A605A]">
                            {p.academic_year} · {p.auction_status.toUpperCase()}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAdminAction('Return player to queue', () =>
                              requeuePlayerAction(p.id)
                            )
                          }
                          className="min-h-[32px] shrink-0 rounded-md border border-[#CEC3AF] bg-[#F7F3EA] px-2.5 py-1 text-[11px] font-semibold text-[#1C1716] hover:bg-[#EFE9DC]"
                        >
                          Return
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="py-5 text-[#7B7069]">No unsold or skipped players.</p>
                  )}
                </div>
              </div>
            </GlassCard>
          </div>
        ) : null}

        {/* TAB 2: PLAYER MANAGEMENT */}
        {tab === 'players' ? (
          <GlassCard className="p-4 sm:p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                <GlassInput
                  value={playerSearch}
                  onChange={(e) => setPlayerSearch(e.target.value)}
                  placeholder="Search players…"
                  className="w-full sm:w-64"
                />
                <GlassSelect
                  value={playerStatusFilter}
                  onChange={(e) => setPlayerStatusFilter(e.target.value)}
                  className="w-full sm:w-44"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="sold">Sold</option>
                  <option value="unsold">Unsold</option>
                  <option value="skipped">Skipped</option>
                </GlassSelect>
              </div>

              <GlassButton
                type="button"
                variant="primary"
                onClick={openCreatePlayer}
                className="w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Add Player</span>
              </GlassButton>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#EAE2D3] md:hidden">
              {filteredPlayers.map((p) => (
                <div key={p.id} className="space-y-2.5 py-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#1C1716]">{p.name}</div>
                      <div className="text-[#5F554F]">
                        {p.academic_year}
                        {p.category ? ` (${p.category})` : ''} · {p.department} · {p.cricket_role}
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
                              : 'neutral'
                      }
                    >
                      {p.auction_status}
                    </GlassBadge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#1C1716]">
                      Base: {formatAuctionPrice(p.base_price)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {p.auction_status === 'pending' && state?.status !== 'open' ? (
                        <button
                          type="button"
                          onClick={() =>
                            runAdminAction('Stage player', () => selectPlayerAction(p.id))
                          }
                          className="min-h-[36px] rounded-md border border-[#5E1725] bg-[#F8EDF0] px-3 py-1.5 font-semibold text-[#5E1725]"
                        >
                          Stage
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openEditPlayer(p)}
                        className="min-h-[36px] rounded-md border border-[#CEC3AF] bg-[#F7F3EA] px-3 py-1.5 font-semibold text-[#1C1716]"
                      >
                        Edit
                      </button>
                      {p.auction_status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() =>
                            runAdminAction('Delete player', () => deletePlayerAction(p.id))
                          }
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-[#E6BEBE] bg-[#FCEEEE] text-[#8A2424]"
                          title="Delete player before auction"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[#DED5C3] bg-[#F7F3EA] text-[11px] uppercase tracking-wider text-[#5F554F]">
                  <tr>
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Year / Cat</th>
                    <th className="px-3 py-3">Dept / Role</th>
                    <th className="px-3 py-3">Base Price</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE2D3]">
                  {filteredPlayers.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF6EE]">
                      <td className="px-3 py-3 font-semibold text-[#1C1716]">
                        {p.name}
                        {p.alt_name ? (
                          <span className="block text-[11px] font-normal italic text-[#6A605A]">
                            Alt: {p.alt_name}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-[#4E4540]">
                        {p.academic_year}
                        {p.category ? ` (${p.category})` : ''}
                      </td>
                      <td className="px-3 py-3 text-[#5F554F]">
                        {p.department} · {p.cricket_role}
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold text-[#1C1716]">
                        {formatAuctionPrice(p.base_price)}
                      </td>
                      <td className="px-3 py-3">
                        <GlassBadge
                          tone={
                            p.auction_status === 'sold'
                              ? 'sold'
                              : p.auction_status === 'active'
                                ? 'live'
                                : p.auction_status === 'unsold'
                                  ? 'unsold'
                                  : 'neutral'
                          }
                        >
                          {p.auction_status}
                        </GlassBadge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {p.auction_status === 'pending' && state?.status !== 'open' ? (
                            <button
                              type="button"
                              onClick={() =>
                                runAdminAction('Stage player', () => selectPlayerAction(p.id))
                              }
                              className="rounded-md border border-[#5E1725] bg-[#F8EDF0] px-2.5 py-1 text-[11px] font-semibold text-[#5E1725] hover:bg-[#5E1725] hover:text-[#FFFDF9]"
                            >
                              Stage
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEditPlayer(p)}
                            className="rounded-md border border-[#CEC3AF] bg-[#F7F3EA] px-2.5 py-1 text-[11px] font-semibold text-[#1C1716] hover:bg-[#EFE9DC]"
                          >
                            Edit
                          </button>
                          {p.auction_status === 'pending' ? (
                            <button
                              type="button"
                              onClick={() =>
                                runAdminAction('Delete player', () => deletePlayerAction(p.id))
                              }
                              className="rounded-md border border-[#E6BEBE] bg-[#FCEEEE] p-1 text-[#8A2424] hover:bg-[#F7DCDC]"
                              title="Delete player before auction"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        ) : null}

        {/* TAB 3: TEAM MANAGEMENT */}
        {tab === 'teams' ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {snapshot.teams.map((team) => {
              const squad = snapshot.purchases.filter((p) => p.team_id === team.id);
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamLogo team={team} size="lg" />
                      <div className="min-w-0">
                        <h3 className="truncate font-editorial text-lg font-semibold text-[#1C1716]">
                          {team.name}
                        </h3>
                        <p className="truncate text-xs text-[#6A605A]">
                          Captain: {team.captain_name}
                        </p>
                      </div>
                    </div>
                    {snapshot.config?.auction_phase === 'not_started' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditTeamId(team.id);
                          setTName(team.name);
                          setTCaptain(team.captain_name);
                          setTLogo(team.logo_url ?? '');
                          setTColor(team.primary_color ?? '#5E1725');
                        }}
                        className="rounded-md border border-[#CEC3AF] bg-[#F7F3EA] px-2.5 py-1 text-xs font-semibold text-[#1C1716] hover:bg-[#EFE9DC]"
                      >
                        Edit
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EAE2D3] pt-3 text-xs">
                    <div>
                      <div className="text-[#6A605A]">Spent</div>
                      <div className="font-mono font-bold text-[#5E1725]">{formatAuctionPrice(spent)}</div>
                    </div>
                    <div>
                      <div className="text-[#6A605A]">Remaining</div>
                      <div className="font-mono font-bold text-[#1B5E3C]">
                        {formatAuctionPrice(team.remaining_purse)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-xs text-[#5F554F]">
                    Squad ({squad.length}):{' '}
                    {squad.length > 0
                      ? squad
                          .map((s) => snapshot.players.find((pl) => pl.id === s.player_id)?.name)
                          .filter(Boolean)
                          .join(', ')
                      : 'Empty'}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        ) : null}

        {/* TAB 4: AUCTION CONFIGURATION & SAFE PRE-EVENT RESET */}
        {tab === 'config' ? (
          <div className="grid gap-5 lg:grid-cols-12">
            <GlassCard className="p-5 sm:p-6 lg:col-span-7">
              <div className="mb-4 flex items-center gap-2 border-b border-[#EAE2D3] pb-3 text-base font-semibold text-[#1C1716]">
                <Settings className="h-4 w-4 text-[#5E1725]" />
                <span>Auction Rules Configuration</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4E4540]">
                    Default Base Price (Crore)
                  </label>
                  <GlassInput
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={cfgBaseCr}
                    onChange={(e) => setCfgBaseCr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4E4540]">
                    Default Bid Increment (Crore)
                  </label>
                  <GlassInput
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={cfgIncCr}
                    onChange={(e) => setCfgIncCr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4E4540]">
                    Timer Duration (Seconds)
                  </label>
                  <GlassInput
                    type="number"
                    min="5"
                    max="300"
                    value={cfgTimer}
                    onChange={(e) => setCfgTimer(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#4E4540]">
                    Max Squad Size (blank = unlimited)
                  </label>
                  <GlassInput
                    type="number"
                    min="1"
                    value={cfgMaxSquad}
                    onChange={(e) => setCfgMaxSquad(e.target.value)}
                    placeholder="Unlimited"
                  />
                </div>
              </div>

              <label className="mt-4 flex items-center gap-2.5 text-sm text-[#1C1716]">
                <input
                  type="checkbox"
                  checked={cfgAllowReauction}
                  onChange={(e) => setCfgAllowReauction(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CEC3AF] accent-[#5E1725]"
                />
                <span>Allow unsold players to be returned to the auction queue</span>
              </label>

              <div className="mt-5">
                <GlassButton
                  type="button"
                  variant="primary"
                  disabled={isPending}
                  onClick={() =>
                    runAdminAction('Save configuration', () =>
                      updateAuctionConfigAction({
                        defaultBasePrice: croresToRupees(Number(cfgBaseCr)),
                        bidIncrement: croresToRupees(Number(cfgIncCr)),
                        timerDurationSeconds: Number(cfgTimer),
                        maxSquadSize: cfgMaxSquad.trim() ? Number(cfgMaxSquad) : null,
                        clearMaxSquadSize: !cfgMaxSquad.trim(),
                        allowUnsoldReauction: cfgAllowReauction,
                      })
                    )
                  }
                >
                  Save Rules
                </GlassButton>
              </div>
            </GlassCard>

            <GlassCard className="flex flex-col justify-between gap-4 border-[#E6BEBE] bg-[#FCF7F7] p-5 sm:p-6 lg:col-span-5">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-base font-semibold text-[#8A2424]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Pre-Event Test Data Reset</span>
                </div>
                <p className="text-xs leading-relaxed text-[#5F554F]">
                  Clears pre-event test logs, resets stage version to 0, and sets phase back to{' '}
                  <code className="font-mono text-[#1C1716]">not_started</code> before the actual tournament starts.
                </p>
                <p className="text-xs text-[#6A605A]">
                  Protected automatically: the database refuses reset if any active player purchase exists.
                </p>
              </div>

              <GlassButton
                type="button"
                variant="danger"
                disabled={isPending || snapshot.purchases.length > 0 || state?.status === 'open'}
                onClick={() => setResetOpen(true)}
              >
                <RotateCcw className="h-4 w-4" />
                <span>
                  {snapshot.purchases.length > 0
                    ? `Blocked (${snapshot.purchases.length} Active Purchases)`
                    : 'Reset Pre-Event Test State'}
                </span>
              </GlassButton>
            </GlassCard>
          </div>
        ) : null}

        {/* TAB 5: AUDIT LOG */}
        {tab === 'audit' ? (
          <GlassCard className="p-5 sm:p-6">
            <h2 className="mb-3 border-b border-[#EAE2D3] pb-2.5 text-base font-semibold text-[#1C1716]">
              Immutable Auction Audit Log
            </h2>
            <div className="max-h-[520px] divide-y divide-[#EFE9DC] overflow-y-auto text-xs">
              {snapshot.events.map((ev) => {
                const pl = snapshot.players.find((p) => p.id === ev.player_id);
                const tm = snapshot.teams.find((t) => t.id === ev.team_id);
                return (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#5E1725]">{ev.event_type}</span>
                      {pl ? <span className="ml-2 font-semibold text-[#1C1716]">{pl.name}</span> : null}
                      {tm ? <span className="ml-2 text-[#5F554F]">({tm.name})</span> : null}
                      {ev.reason ? (
                        <div className="text-[#7D5110]">Reason: {ev.reason}</div>
                      ) : null}
                    </div>
                    <span className="font-mono text-[#7B7069]">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        ) : null}
      </main>

      {/* SETTLEMENT & LIFECYCLE CONFIRMATION MODAL */}
      <GlassModal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'sold'
            ? 'Confirm Player Sale'
            : confirmAction === 'unsold'
              ? 'Confirm Mark Unsold'
              : confirmAction === 'skip'
                ? 'Confirm Skip Player'
                : 'Complete Entire Auction'
        }
        subtitle={
          confirmAction === 'sold'
            ? 'This permanently records the purchase and deducts the team purse.'
            : confirmAction === 'unsold'
              ? 'No purse deduction occurs; bid history is preserved.'
              : confirmAction === 'skip'
                ? 'Removes player from stage and marks them skipped.'
                : 'Closes bidding and finalizes the TSL Season 3 results.'
        }
      >
        <div className="space-y-4 text-sm text-[#4E4540]">
          {confirmAction === 'sold' && currentPlayer && leadingTeam ? (
            <div className="space-y-1 rounded-md border border-[#DEC0C7] bg-[#F8EDF0] p-4">
              <div>
                Player: <strong className="text-[#1C1716]">{currentPlayer.name}</strong>
              </div>
              <div>
                Winning Team: <strong className="text-[#1C1716]">{leadingTeam.name}</strong>
              </div>
              <div>
                Final Price:{' '}
                <strong className="font-mono text-[#5E1725]">
                  {formatAuctionPrice(state?.current_highest_bid)}
                </strong>
              </div>
            </div>
          ) : currentPlayer && (confirmAction === 'unsold' || confirmAction === 'skip') ? (
            <p>
              Are you sure you want to mark <strong className="text-[#1C1716]">{currentPlayer.name}</strong> as{' '}
              <strong>{confirmAction.toUpperCase()}</strong>?
            </p>
          ) : (
            <p>
              Are you sure you want to mark the entire TSL Season 3 auction as{' '}
              <strong className="text-[#1C1716]">COMPLETED</strong>?
            </p>
          )}

          <div className="flex justify-end gap-2">
            <GlassButton
              type="button"
              variant="secondary"
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant={confirmAction === 'sold' ? 'primary' : 'danger'}
              disabled={isPending}
              onClick={() => {
                const action = confirmAction;
                setConfirmAction(null);
                if (action === 'sold' && currentPlayer) {
                  runAdminAction('Mark SOLD', () => markSoldAction(currentPlayer.id));
                } else if (action === 'unsold' && currentPlayer) {
                  runAdminAction('Mark UNSOLD', () => markUnsoldAction(currentPlayer.id));
                } else if (action === 'skip' && currentPlayer) {
                  runAdminAction('Skip player', () => skipPlayerAction(currentPlayer.id));
                } else if (action === 'complete') {
                  runAdminAction('Complete auction', () => completeAuctionAction());
                }
              }}
            >
              Confirm
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* UNDO MODAL */}
      <GlassModal
        open={undoOpen}
        onClose={() => setUndoOpen(false)}
        title="Undo Last Auction Transaction"
        subtitle="Creates a compensating audit event and refunds team purse without deleting history."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#4E4540]">
              Mandatory Audit Reason
            </label>
            <GlassInput
              value={undoReason}
              onChange={(e) => setUndoReason(e.target.value)}
              placeholder="e.g., Accidental SOLD click before final bid closed"
            />
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="secondary" onClick={() => setUndoOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="danger"
              disabled={isPending || !undoReason.trim()}
              onClick={() =>
                runAdminAction('Undo last transaction', async () => {
                  const res = await undoLastTransactionAction(undoReason);
                  if (res.ok) {
                    setUndoOpen(false);
                    setUndoReason('');
                  }
                  return res;
                })
              }
            >
              Confirm Audited Undo
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* PRE-EVENT TEST RESET MODAL */}
      <GlassModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Pre-Event Test Data"
        subtitle="Clears test bids/events and resets phase to not_started. Refuses if live purchases exist."
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-semibold text-[#4E4540]">
              Type <code className="font-mono text-[#8A2424]">RESET TSL3</code> to confirm
            </label>
            <GlassInput
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET TSL3"
            />
          </div>
          <label className="flex items-center gap-2 text-[#4E4540]">
            <input
              type="checkbox"
              checked={resetBasePrices}
              onChange={(e) => setResetBasePrices(e.target.checked)}
              className="h-4 w-4 rounded border-[#CEC3AF] accent-[#5E1725]"
            />
            <span>
              Also reset modified player base prices back to category defaults (B ₹10L · B+ ₹20L · A ₹50L · A+/Others {cfgBaseCr} Cr)
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="danger"
              disabled={isPending || resetConfirmText.trim() !== 'RESET TSL3'}
              onClick={() =>
                runAdminAction('Pre-event test reset', async () => {
                  const res = await resetTestAuctionAction({
                    confirmation: resetConfirmText,
                    resetBasePrices,
                  });
                  if (res.ok) {
                    setResetOpen(false);
                    setResetConfirmText('');
                  }
                  return res;
                })
              }
            >
              Reset Test Data
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* PLAYER CREATE/EDIT MODAL */}
      <GlassModal
        open={playerModalOpen}
        onClose={() => setPlayerModalOpen(false)}
        title={editingPlayer ? `Edit ${editingPlayer.name}` : 'Add New Player'}
      >
        <form onSubmit={handleSavePlayer} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">Full Name</label>
            <GlassInput required value={pName} onChange={(e) => setPName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">
              Alternative Name (optional)
            </label>
            <GlassInput value={pAltName} onChange={(e) => setPAltName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Academic Year</label>
              <GlassSelect
                value={pYear}
                onChange={(e) => setPYear(e.target.value as AcademicYear)}
              >
                <option value="4th Year">4th Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="1st Year">1st Year</option>
              </GlassSelect>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Category</label>
              <GlassSelect
                value={pCat}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setPCat(nextCat);
                  const fallback = croresToRupees(Number(cfgBaseCr) || 1);
                  const autoBase = getCategoryBasePrice(
                    (nextCat || null) as PlayerCategory | null,
                    fallback
                  );
                  setPBaseCr(String(rupeesToCrores(autoBase)));
                }}
              >
                <option value="">None (Standard)</option>
                <option value="A+">A+ (₹1 Cr)</option>
                <option value="A">A (₹50 Lakh)</option>
                <option value="B+">B+ (₹20 Lakh)</option>
                <option value="B">B (₹10 Lakh)</option>
              </GlassSelect>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Department</label>
              <GlassInput required value={pDept} onChange={(e) => setPDept(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Cricket Role</label>
              <GlassInput required value={pRole} onChange={(e) => setPRole(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Base Price (Crore)</label>
              <GlassInput
                type="number"
                step="0.05"
                min="0.1"
                required
                value={pBaseCr}
                onChange={(e) => setPBaseCr(e.target.value)}
              />
              <p className="mt-1 text-[11px] text-[#6A605A]">
                B: 0.1 (₹10L) · B+: 0.2 (₹20L) · A: 0.5 (₹50L) · A+: 1 (₹1 Cr)
              </p>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#4E4540]">Upload Photo</label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#CEC3AF] bg-[#F7F3EA] px-3 py-2.5 font-semibold text-[#1C1716] hover:bg-[#EFE9DC]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingPhoto ? 'Uploading…' : 'Choose File'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          {pPhotoUrl ? (
            <div className="truncate font-mono text-[11px] text-[#1B5E3C]">
              Photo URL: {pPhotoUrl}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton
              type="button"
              variant="secondary"
              onClick={() => setPlayerModalOpen(false)}
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="submit"
              variant="primary"
              disabled={isPending || uploadingPhoto}
            >
              {editingPlayer ? 'Save Changes' : 'Create Player'}
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* EDIT TEAM PRE-AUCTION MODAL */}
      <GlassModal
        open={Boolean(editTeamId)}
        onClose={() => setEditTeamId(null)}
        title="Edit Team Details (Pre-Auction)"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">Team Name</label>
            <GlassInput value={tName} onChange={(e) => setTName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">Captain Name</label>
            <GlassInput value={tCaptain} onChange={(e) => setTCaptain(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">Logo URL</label>
            <GlassInput value={tLogo} onChange={(e) => setTLogo(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#4E4540]">Accent Color</label>
            <GlassInput value={tColor} onChange={(e) => setTColor(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="secondary" onClick={() => setEditTeamId(null)}>
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="primary"
              disabled={isPending}
              onClick={() =>
                editTeamId &&
                runAdminAction('Update team details', async () => {
                  const res = await updateTeamDetailsAction({
                    teamId: editTeamId,
                    name: tName,
                    captainName: tCaptain,
                    logoUrl: tLogo || null,
                    primaryColor: tColor || null,
                  });
                  if (res.ok) setEditTeamId(null);
                  return res;
                })
              }
            >
              Save Team
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
