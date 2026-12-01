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
  Shield,
  SkipForward,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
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
  formatCrore,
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

  // Stage state
  const [selectedNextId, setSelectedNextId] = useState<string>('');
  const [basePriceCrOverride, setBasePriceCrOverride] = useState<string>('');
  const [incrementCrInput, setIncrementCrInput] = useState<string>(
    String(rupeesToCrores(initialSnapshot.auctionState?.bid_increment ?? 1_000_000))
  );

  // Sync increment input when live auctionState updates remotely
  const [lastSyncedInc, setLastSyncedInc] = useState(snapshot.auctionState?.bid_increment);
  if (snapshot.auctionState?.bid_increment && snapshot.auctionState.bid_increment !== lastSyncedInc) {
    setLastSyncedInc(snapshot.auctionState.bid_increment);
    setIncrementCrInput(String(rupeesToCrores(snapshot.auctionState.bid_increment)));
  }

  // Confirmation Modals for Destructive / Final Settlement Actions
  const [confirmAction, setConfirmAction] = useState<
    null | 'sold' | 'unsold' | 'skip' | 'complete'
  >(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoReason, setUndoReason] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetBasePrices, setResetBasePrices] = useState(true);

  // Player Management Modal / Search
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

  // Config form state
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

  // Team editing modal
  const [editTeamId, setEditTeamId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tCaptain, setTCaptain] = useState('');
  const [tLogo, setTLogo] = useState('');
  const [tColor, setTColor] = useState('#38bdf8');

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

      <main className="mx-auto mt-4 flex w-full max-w-7xl flex-col gap-5 px-3 sm:mt-5 sm:px-6">
        {/* Top Admin Header */}
        <LiquidGlassArea className="rounded-3xl">
          <GlassCard className="p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-2xl">
                    Auctioneer Control Center
                  </h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/65">
                    <span>
                      Phase:{' '}
                      <strong className="uppercase text-white">
                        {snapshot.config?.auction_phase?.replace('_', ' ') ?? 'not started'}
                      </strong>
                    </span>
                    <span>Sold: {snapshot.purchases.length}</span>
                    <span>Pending: {pendingPlayers.length}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <GlassButton
                  type="button"
                  variant="secondary"
                  useGlass={false}
                  onClick={() => exportAuctionCsv(snapshot)}
                  className="bg-white/10 px-3 text-xs"
                >
                  <Download className="h-4 w-4" />
                  <span>CSV</span>
                </GlassButton>
                <GlassButton
                  type="button"
                  variant="secondary"
                  useGlass={false}
                  onClick={() => exportAuctionPdf(snapshot)}
                  className="bg-white/10 px-3 text-xs"
                >
                  <FileText className="h-4 w-4" />
                  <span>PDF</span>
                </GlassButton>
                <form action={logoutAction}>
                  <GlassButton
                    type="submit"
                    variant="danger"
                    useGlass={false}
                    className="bg-rose-500/15 px-3 text-xs"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </GlassButton>
                </form>
              </div>
            </div>

            {statusBanner ? (
              <div
                className={`mt-4 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
                  statusBanner.ok
                    ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100'
                    : 'border-rose-300/40 bg-rose-500/15 text-rose-100'
                }`}
              >
                {statusBanner.text}
              </div>
            ) : null}
          </GlassCard>
        </LiquidGlassArea>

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
          <LiquidGlassArea className="rounded-3xl">
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Primary Centerpiece: Current Player & Grouped Controls */}
              <GlassCard className="space-y-6 p-4 sm:p-6 lg:col-span-8">
                {/* Status Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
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
                  <span className="text-xs font-medium text-white/70">
                    Min Increment: <strong className="text-white">{formatCrore(state?.bid_increment ?? 0)}</strong>
                  </span>
                </div>

                {/* Current Player Spotlight */}
                {currentPlayer ? (
                  <div className="grid items-center gap-5 sm:grid-cols-12">
                    <div className="flex items-center gap-4 sm:col-span-7">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-white/[0.06] sm:h-24 sm:w-24">
                        {currentPlayer.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentPlayer.photo_url}
                            alt={currentPlayer.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-white/80">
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
                        <h2 className="mt-2 truncate text-2xl font-bold tracking-tight text-white sm:text-3xl">
                          {currentPlayer.name}
                        </h2>
                        {currentPlayer.alt_name ? (
                          <p className="text-xs text-white/55">Alt: {currentPlayer.alt_name}</p>
                        ) : null}
                        <p className="mt-0.5 text-sm text-white/80">
                          {currentPlayer.cricket_role} · Base{' '}
                          <span className="font-semibold text-white">
                            {formatCrore(currentPlayer.base_price)}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Prominent Current Bid + Highest Team */}
                    <div className="rounded-2xl border border-sky-300/30 bg-sky-400/10 p-4 sm:col-span-5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/80">
                        {state?.status === 'sold' ? 'Sold Price' : 'Current Highest Bid'}
                      </div>
                      <div className="mt-1 text-3xl font-bold tabular-nums text-white">
                        {state?.highest_bid_team_id
                          ? formatCrore(state.current_highest_bid)
                          : 'No Bids Yet'}
                      </div>
                      {leadingTeam ? (
                        <div className="mt-2.5 flex items-center gap-2 border-t border-white/15 pt-2.5">
                          <TeamLogo team={leadingTeam} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-white">
                              {leadingTeam.name}
                            </div>
                            <div className="text-[11px] text-emerald-200">
                              {formatCrore(leadingTeam.remaining_purse)} left
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 text-xs text-white/65">
                          Opening bid at {formatCrore(currentPlayer.base_price)}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/20 px-4 py-8 text-center">
                    <Gavel className="mx-auto mb-2 h-7 w-7 text-white/50" />
                    <div className="text-sm font-semibold text-white">No Player Selected on Stage</div>
                    <p className="mt-1 text-xs text-white/60">
                      Choose a pending player below and click Stage Player to prepare the next lot.
                    </p>
                  </div>
                )}

                {/* Group 1: Bidding Flow + Final Settlement */}
                <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                      1. Bidding Flow
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <GlassButton
                        type="button"
                        variant="success"
                        useGlass={false}
                        disabled={isPending || !canOpen}
                        onClick={() => runAdminAction('Open bidding', () => openBiddingAction())}
                        className="bg-emerald-500/20"
                      >
                        <Play className="h-4 w-4" />
                        <span>{state?.status === 'paused' ? 'Start / Resume' : 'Start'}</span>
                      </GlassButton>

                      <GlassButton
                        type="button"
                        variant="secondary"
                        useGlass={false}
                        disabled={isPending || !canPause}
                        onClick={() => runAdminAction('Pause bidding', () => pauseBiddingAction())}
                        className="bg-amber-400/15"
                      >
                        <Pause className="h-4 w-4" />
                        <span>Pause</span>
                      </GlassButton>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                      2. Final Settlement (Confirmed)
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <GlassButton
                        type="button"
                        variant="primary"
                        useGlass={false}
                        disabled={isPending || !canSold}
                        onClick={() => setConfirmAction('sold')}
                        className="bg-sky-500/25"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Mark SOLD</span>
                      </GlassButton>

                      <GlassButton
                        type="button"
                        variant="danger"
                        useGlass={false}
                        disabled={isPending || !canSettle}
                        onClick={() => setConfirmAction('unsold')}
                        className="bg-rose-500/20"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Mark UNSOLD</span>
                      </GlassButton>
                    </div>
                  </div>
                </div>

                {/* Group 2: Next Player Selection & Bid Increment */}
                <div className="space-y-3 border-t border-white/10 pt-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                    3. Stage Next Player & Increment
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
                              {p.category ? ` ${p.category}` : ''}) · {formatCrore(p.base_price)}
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
                        useGlass={false}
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
                        className="w-full bg-sky-400/20"
                      >
                        <Gavel className="h-4 w-4" />
                        <span>Stage Player</span>
                      </GlassButton>
                    </div>
                  </div>

                  {/* Quick Increment Presets + Custom */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-white/65">Min Increment:</span>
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
                        className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold transition ${
                          state?.bid_increment === preset.rupees
                            ? 'border-sky-300/60 bg-sky-400/20 text-white'
                            : 'border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/10'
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
                        className="min-h-[34px] w-20 py-1 text-xs"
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
                        className="min-h-[34px] rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
                      >
                        Set Cr
                      </button>
                    </div>
                  </div>
                </div>

                {/* Group 3: Exception & Lifecycle Actions (Guarded) */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <GlassButton
                      type="button"
                      variant="secondary"
                      useGlass={false}
                      disabled={isPending || !canSettle}
                      onClick={() => setConfirmAction('skip')}
                      className="bg-white/[0.08] px-3 text-xs"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip Player</span>
                    </GlassButton>

                    <GlassButton
                      type="button"
                      variant="secondary"
                      useGlass={false}
                      disabled={isPending}
                      onClick={() => setUndoOpen(true)}
                      className="bg-white/[0.08] px-3 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Undo Last</span>
                    </GlassButton>
                  </div>

                  <GlassButton
                    type="button"
                    variant="danger"
                    useGlass={false}
                    disabled={isPending || state?.status === 'open' || state?.status === 'completed'}
                    onClick={() => setConfirmAction('complete')}
                    className="bg-rose-500/15 px-3 text-xs"
                  >
                    Complete Auction
                  </GlassButton>
                </div>
              </GlassCard>

              {/* Right Column: Current Player Bids & Unsold Pool */}
              <GlassCard className="flex flex-col gap-5 p-4 sm:p-6 lg:col-span-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Bids on Current Player ({currentPlayerBids.length})
                  </h3>
                  <div className="mt-2.5 max-h-56 divide-y divide-white/10 overflow-y-auto text-xs">
                    {currentPlayerBids.length > 0 ? (
                      currentPlayerBids.map((b, idx) => {
                        const tm = snapshot.teams.find((t) => t.id === b.team_id);
                        return (
                          <div
                            key={b.id}
                            className={`flex items-center justify-between py-2 ${
                              idx === 0 ? 'font-semibold text-sky-200' : 'text-white/80'
                            }`}
                          >
                            <span className="truncate">{tm?.name ?? 'Team'}</span>
                            <span className="shrink-0 tabular-nums">{formatCrore(b.amount)}</span>
                          </div>
                        );
                      })
                    ) : (
                      <p className="py-4 text-white/55">No bids recorded for the active player.</p>
                    )}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h3 className="text-sm font-semibold text-white">
                    Unsold / Skipped Pool ({unsoldOrSkippedPlayers.length})
                  </h3>
                  <div className="mt-2.5 max-h-60 divide-y divide-white/10 overflow-y-auto text-xs">
                    {unsoldOrSkippedPlayers.length > 0 ? (
                      unsoldOrSkippedPlayers.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{p.name}</div>
                            <div className="text-[11px] text-white/55">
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
                            className="min-h-[32px] shrink-0 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                          >
                            Return
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="py-4 text-white/55">No unsold or skipped players.</p>
                    )}
                  </div>
                </div>
              </GlassCard>
            </div>
          </LiquidGlassArea>
        ) : null}

        {/* TAB 2: PLAYER MANAGEMENT */}
        {tab === 'players' ? (
          <LiquidGlassArea className="rounded-3xl">
            <GlassCard className="p-4 sm:p-6">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                  <GlassInput
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder="Search players…"
                    className="w-full sm:w-60"
                  />
                  <GlassSelect
                    value={playerStatusFilter}
                    onChange={(e) => setPlayerStatusFilter(e.target.value)}
                    className="w-full sm:w-40"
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
                  useGlass={false}
                  onClick={openCreatePlayer}
                  className="w-full bg-sky-400/20 sm:w-auto"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Player</span>
                </GlassButton>
              </div>

              {/* Mobile Player Cards (< md) */}
              <div className="divide-y divide-white/10 md:hidden">
                {filteredPlayers.map((p) => (
                  <div key={p.id} className="space-y-2.5 py-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">{p.name}</div>
                        <div className="text-white/65">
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
                        {p.auction_status.toUpperCase()}
                      </GlassBadge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums text-white">
                        Base: {formatCrore(p.base_price)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {p.auction_status === 'pending' && state?.status !== 'open' ? (
                          <button
                            type="button"
                            onClick={() =>
                              runAdminAction('Stage player', () => selectPlayerAction(p.id))
                            }
                            className="min-h-[36px] rounded-xl border border-sky-300/35 bg-sky-400/15 px-3 py-1.5 font-semibold text-sky-100"
                          >
                            Stage
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEditPlayer(p)}
                          className="min-h-[36px] rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 font-semibold text-white"
                        >
                          Edit
                        </button>
                        {p.auction_status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() =>
                              runAdminAction('Delete player', () => deletePlayerAction(p.id))
                            }
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-rose-300/35 bg-rose-500/15 text-rose-200"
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

              {/* Desktop Player Table (>= md) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-white/15 text-white/60">
                    <tr>
                      <th className="py-2.5 pr-3">Name</th>
                      <th className="py-2.5 px-3">Year / Cat</th>
                      <th className="py-2.5 px-3">Dept / Role</th>
                      <th className="py-2.5 px-3">Base Price</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredPlayers.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-semibold text-white">
                          {p.name}
                          {p.alt_name ? (
                            <span className="block text-[11px] font-normal text-white/55">
                              Alt: {p.alt_name}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 text-white/80">
                          {p.academic_year}
                          {p.category ? ` (${p.category})` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-white/75">
                          {p.department} · {p.cricket_role}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-white">
                          {formatCrore(p.base_price)}
                        </td>
                        <td className="py-2.5 px-3">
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
                            {p.auction_status.toUpperCase()}
                          </GlassBadge>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {p.auction_status === 'pending' && state?.status !== 'open' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  runAdminAction('Stage player', () => selectPlayerAction(p.id))
                                }
                                className="rounded-lg border border-sky-300/35 bg-sky-400/15 px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-400/25"
                              >
                                Stage
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEditPlayer(p)}
                              className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                            >
                              Edit
                            </button>
                            {p.auction_status === 'pending' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  runAdminAction('Delete player', () => deletePlayerAction(p.id))
                                }
                                className="rounded-lg border border-rose-300/35 bg-rose-500/15 p-1 text-rose-200 hover:bg-rose-500/25"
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
          </LiquidGlassArea>
        ) : null}

        {/* TAB 3: TEAM MANAGEMENT */}
        {tab === 'teams' ? (
          <LiquidGlassArea className="rounded-3xl">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {snapshot.teams.map((team) => {
                const squad = snapshot.purchases.filter((p) => p.team_id === team.id);
                const spent = team.starting_purse - team.remaining_purse;
                return (
                  <GlassCard key={team.id} className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamLogo team={team} size="md" />
                        <div className="min-w-0">
                          <h3 className="truncate font-bold text-white">{team.name}</h3>
                          <p className="truncate text-xs text-white/65">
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
                            setTColor(team.primary_color ?? '#38bdf8');
                          }}
                          className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
                        >
                          Edit
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-xs">
                      <div>
                        <div className="text-white/55">Spent</div>
                        <div className="font-bold text-amber-200">{formatCrore(spent)}</div>
                      </div>
                      <div>
                        <div className="text-white/55">Remaining</div>
                        <div className="font-bold text-emerald-200">
                          {formatCrore(team.remaining_purse)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 text-xs text-white/75">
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
          </LiquidGlassArea>
        ) : null}

        {/* TAB 4: AUCTION CONFIGURATION & SAFE PRE-EVENT RESET */}
        {tab === 'config' ? (
          <LiquidGlassArea className="rounded-3xl">
            <div className="grid gap-5 lg:grid-cols-12">
              <GlassCard className="p-5 sm:p-6 lg:col-span-7">
                <div className="mb-4 flex items-center gap-2 text-base font-semibold text-white">
                  <Settings className="h-4 w-4 text-sky-300" />
                  <span>Auction Rules Configuration</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-white/70">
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
                    <label className="mb-1 block text-xs text-white/70">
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
                    <label className="mb-1 block text-xs text-white/70">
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
                    <label className="mb-1 block text-xs text-white/70">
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

                <label className="mt-4 flex items-center gap-2.5 text-sm text-white/85">
                  <input
                    type="checkbox"
                    checked={cfgAllowReauction}
                    onChange={(e) => setCfgAllowReauction(e.target.checked)}
                    className="h-4 w-4 rounded border-white/25 bg-white/10"
                  />
                  <span>Allow unsold players to be returned to the auction queue</span>
                </label>

                <div className="mt-5">
                  <GlassButton
                    type="button"
                    variant="primary"
                    useGlass={false}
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
                    className="bg-sky-400/20"
                  >
                    Save Rules
                  </GlassButton>
                </div>
              </GlassCard>

              <GlassCard className="flex flex-col justify-between gap-4 border-rose-400/30 p-5 sm:p-6 lg:col-span-5">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-base font-semibold text-rose-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Pre-Event Test Data Reset</span>
                  </div>
                  <p className="text-xs leading-relaxed text-white/70">
                    Use this only before the live auction begins to clear pre-event test logs, return phase to{' '}
                    <code className="text-white">not_started</code>, and reset stage version to 0.
                  </p>
                  <p className="text-xs text-white/60">
                    Protected automatically: the database refuses reset if any active player purchase exists.
                  </p>
                </div>

                <GlassButton
                  type="button"
                  variant="danger"
                  useGlass={false}
                  disabled={isPending || snapshot.purchases.length > 0 || state?.status === 'open'}
                  onClick={() => setResetOpen(true)}
                  className="bg-rose-500/20"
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
          </LiquidGlassArea>
        ) : null}

        {/* TAB 5: AUDIT LOG */}
        {tab === 'audit' ? (
          <LiquidGlassArea className="rounded-3xl">
            <GlassCard className="p-4 sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-white">
                Immutable Auction Audit Log
              </h2>
              <div className="max-h-[520px] divide-y divide-white/10 overflow-y-auto text-xs">
                {snapshot.events.map((ev) => {
                  const pl = snapshot.players.find((p) => p.id === ev.player_id);
                  const tm = snapshot.teams.find((t) => t.id === ev.team_id);
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <span className="font-semibold text-sky-200">{ev.event_type}</span>
                        {pl ? <span className="ml-2 text-white">{pl.name}</span> : null}
                        {tm ? <span className="ml-2 text-white/75">({tm.name})</span> : null}
                        {ev.reason ? (
                          <div className="text-amber-200">Reason: {ev.reason}</div>
                        ) : null}
                      </div>
                      <span className="text-white/50">
                        {new Date(ev.created_at).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          </LiquidGlassArea>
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
        <div className="space-y-4 text-sm text-white/85">
          {confirmAction === 'sold' && currentPlayer && leadingTeam ? (
            <div className="rounded-2xl border border-sky-300/30 bg-sky-400/10 p-4">
              <div>
                Player: <strong className="text-white">{currentPlayer.name}</strong>
              </div>
              <div>
                Winning Team: <strong className="text-white">{leadingTeam.name}</strong>
              </div>
              <div>
                Final Price:{' '}
                <strong className="text-sky-200">{formatCrore(state?.current_highest_bid)}</strong>
              </div>
            </div>
          ) : currentPlayer && (confirmAction === 'unsold' || confirmAction === 'skip') ? (
            <p>
              Are you sure you want to mark <strong className="text-white">{currentPlayer.name}</strong> as{' '}
              <strong>{confirmAction.toUpperCase()}</strong>?
            </p>
          ) : (
            <p>
              Are you sure you want to mark the entire TSL Season 3 auction as{' '}
              <strong className="text-white">COMPLETED</strong>?
            </p>
          )}

          <div className="flex justify-end gap-2">
            <GlassButton
              type="button"
              variant="secondary"
              useGlass={false}
              onClick={() => setConfirmAction(null)}
              className="bg-white/10"
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant={confirmAction === 'sold' ? 'primary' : 'danger'}
              useGlass={false}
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
              className={confirmAction === 'sold' ? 'bg-sky-500/30' : 'bg-rose-500/25'}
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
            <label className="mb-1.5 block text-xs font-medium text-white/80">
              Mandatory Audit Reason
            </label>
            <GlassInput
              value={undoReason}
              onChange={(e) => setUndoReason(e.target.value)}
              placeholder="e.g., Accidental SOLD click before final bid closed"
            />
          </div>
          <div className="flex justify-end gap-2">
            <GlassButton
              type="button"
              variant="secondary"
              useGlass={false}
              onClick={() => setUndoOpen(false)}
              className="bg-white/10"
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="danger"
              useGlass={false}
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
              className="bg-rose-500/25"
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
            <label className="mb-1.5 block font-medium text-white/80">
              Type <code className="text-rose-200">RESET TSL3</code> to confirm
            </label>
            <GlassInput
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET TSL3"
            />
          </div>
          <label className="flex items-center gap-2 text-white/80">
            <input
              type="checkbox"
              checked={resetBasePrices}
              onChange={(e) => setResetBasePrices(e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-white/10"
            />
            <span>Also reset modified player base prices back to default ({cfgBaseCr} Cr)</span>
          </label>
          <div className="flex justify-end gap-2">
            <GlassButton
              type="button"
              variant="secondary"
              useGlass={false}
              onClick={() => setResetOpen(false)}
              className="bg-white/10"
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="danger"
              useGlass={false}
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
              className="bg-rose-500/25"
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
            <label className="mb-1 block text-white/75">Full Name</label>
            <GlassInput required value={pName} onChange={(e) => setPName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-white/75">Alternative Name (optional)</label>
            <GlassInput value={pAltName} onChange={(e) => setPAltName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-white/75">Academic Year</label>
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
              <label className="mb-1 block text-white/75">Category (1st Year)</label>
              <GlassSelect value={pCat} onChange={(e) => setPCat(e.target.value)}>
                <option value="">None</option>
                <option value="A+">A+</option>
                <option value="A">A</option>
                <option value="B+">B+</option>
                <option value="B">B</option>
              </GlassSelect>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-white/75">Department</label>
              <GlassInput required value={pDept} onChange={(e) => setPDept(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-white/75">Cricket Role</label>
              <GlassInput required value={pRole} onChange={(e) => setPRole(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-white/75">Base Price (Crore)</label>
              <GlassInput
                type="number"
                step="0.1"
                min="0.1"
                required
                value={pBaseCr}
                onChange={(e) => setPBaseCr(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-white/75">Upload Photo</label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-3 py-2.5 text-white hover:bg-white/15">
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
            <div className="truncate text-[11px] text-emerald-200">Photo URL: {pPhotoUrl}</div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton
              type="button"
              variant="secondary"
              useGlass={false}
              onClick={() => setPlayerModalOpen(false)}
              className="bg-white/10"
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="submit"
              variant="primary"
              useGlass={false}
              disabled={isPending || uploadingPhoto}
              className="bg-sky-400/25"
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
            <label className="mb-1 block text-white/75">Team Name</label>
            <GlassInput value={tName} onChange={(e) => setTName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-white/75">Captain Name</label>
            <GlassInput value={tCaptain} onChange={(e) => setTCaptain(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-white/75">Logo URL</label>
            <GlassInput value={tLogo} onChange={(e) => setTLogo(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-white/75">Accent Color</label>
            <GlassInput value={tColor} onChange={(e) => setTColor(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton
              type="button"
              variant="secondary"
              useGlass={false}
              onClick={() => setEditTeamId(null)}
              className="bg-white/10"
            >
              Cancel
            </GlassButton>
            <GlassButton
              type="button"
              variant="primary"
              useGlass={false}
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
              className="bg-sky-400/25"
            >
              Save Team
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
}
