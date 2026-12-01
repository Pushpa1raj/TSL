'use server';

import { revalidatePath } from 'next/cache';
import { getAuthContext, createServerSupabaseClient } from '@/lib/supabase/server';
import type { AcademicYear, PlayerCategory } from '@/types/auction';
import type { ActionResult } from './bidding';

async function requireAdminClient() {
  const auth = await getAuthContext();
  if (!auth.configured) {
    return { error: 'Supabase is not configured.' as const };
  }
  if (!auth.userId || !auth.profile || auth.profile.role !== 'admin') {
    return { error: 'Administrator access required.' as const };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: 'Supabase client unavailable.' as const };
  }
  return { supabase, profile: auth.profile };
}

function parseRpcError(err: { message?: string } | null): string {
  const raw = err?.message ?? 'Operation failed';
  const match = raw.match(/^[A-Z0-9_]+:\s*(.*)$/);
  return match ? match[1] : raw;
}

function revalidateAllAuctionRoutes() {
  revalidatePath('/');
  revalidatePath('/teams');
  revalidatePath('/admin');
  revalidatePath('/captain/dashboard');
  revalidatePath('/players');
  revalidatePath('/results');
}

export async function selectPlayerAction(
  playerId: string,
  basePriceOverride?: number | null
): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_select_player', {
    p_player_id: playerId,
    p_base_price_override: basePriceOverride ?? null,
  });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function openBiddingAction(): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_open_bidding');
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function pauseBiddingAction(): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_pause_bidding');
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function markSoldAction(playerId: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_mark_sold', { p_player_id: playerId });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function markUnsoldAction(playerId: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_mark_unsold', { p_player_id: playerId });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function skipPlayerAction(playerId: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_skip_player', { p_player_id: playerId });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function requeuePlayerAction(playerId: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_requeue_player', { p_player_id: playerId });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function undoLastTransactionAction(reason: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  if (!reason.trim()) {
    return { ok: false, error: 'Please provide an audit reason before undoing.' };
  }

  const { error } = await ctx.supabase.rpc('admin_undo_last_transaction', {
    p_reason: reason.trim(),
  });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function updateAuctionConfigAction(input: {
  defaultBasePrice?: number;
  bidIncrement?: number;
  timerDurationSeconds?: number;
  maxSquadSize?: number | null;
  clearMaxSquadSize?: boolean;
  allowUnsoldReauction?: boolean;
}): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_update_auction_config', {
    p_default_base_price: input.defaultBasePrice ?? null,
    p_bid_increment: input.bidIncrement ?? null,
    p_timer_duration_seconds: input.timerDurationSeconds ?? null,
    p_max_squad_size: input.maxSquadSize ?? null,
    p_clear_max_squad_size: input.clearMaxSquadSize ?? false,
    p_allow_unsold_reauction: input.allowUnsoldReauction ?? null,
  });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function completeAuctionAction(): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_complete_auction');
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function resetTestAuctionAction(input: {
  confirmation: string;
  resetBasePrices: boolean;
}): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_reset_test_auction', {
    p_confirmation: input.confirmation.trim(),
    p_reset_player_base_prices: input.resetBasePrices,
  });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function updateTeamDetailsAction(input: {
  teamId: string;
  name: string;
  captainName: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
}): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.rpc('admin_update_team_details', {
    p_team_id: input.teamId,
    p_name: input.name,
    p_captain_name: input.captainName,
    p_logo_url: input.logoUrl ?? null,
    p_primary_color: input.primaryColor ?? null,
  });
  if (error) return { ok: false, error: parseRpcError(error) };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function createPlayerAction(input: {
  name: string;
  altName?: string | null;
  department: string;
  academicYear: AcademicYear;
  cricketRole: string;
  category?: PlayerCategory | null;
  basePrice: number;
  photoUrl?: string | null;
}): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.from('players').insert({
    name: input.name.trim(),
    alt_name: input.altName?.trim() || null,
    department: input.department.trim(),
    academic_year: input.academicYear,
    cricket_role: input.cricketRole.trim(),
    category: input.academicYear === '1st Year' ? input.category ?? null : input.category ?? null,
    base_price: input.basePrice,
    photo_url: input.photoUrl?.trim() || null,
    auction_status: 'pending',
  });

  if (error) return { ok: false, error: error.message };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function updatePlayerAction(input: {
  id: string;
  name: string;
  altName?: string | null;
  department: string;
  academicYear: AcademicYear;
  cricketRole: string;
  category?: PlayerCategory | null;
  basePrice: number;
  photoUrl?: string | null;
}): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase
    .from('players')
    .update({
      name: input.name.trim(),
      alt_name: input.altName?.trim() || null,
      department: input.department.trim(),
      academic_year: input.academicYear,
      cricket_role: input.cricketRole.trim(),
      category: input.category ?? null,
      base_price: input.basePrice,
      photo_url: input.photoUrl?.trim() || null,
    })
    .eq('id', input.id);

  if (error) return { ok: false, error: error.message };

  revalidateAllAuctionRoutes();
  return { ok: true };
}

export async function deletePlayerAction(playerId: string): Promise<ActionResult> {
  const ctx = await requireAdminClient();
  if ('error' in ctx) return { ok: false, error: ctx.error };

  const { error } = await ctx.supabase.from('players').delete().eq('id', playerId);
  if (error) {
    return {
      ok: false,
      error: 'Only pending players with no bid or purchase history can be deleted.',
    };
  }

  revalidateAllAuctionRoutes();
  return { ok: true };
}
