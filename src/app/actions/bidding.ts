'use server';

import { revalidatePath } from 'next/cache';
import { getAuthContext, createServerSupabaseClient } from '@/lib/supabase/server';

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  code?: string;
  data?: T;
}

function parseRpcError(err: { message?: string } | null): { code: string; message: string } {
  const raw = err?.message ?? 'Transaction failed';
  const match = raw.match(/^([A-Z0-9_]+):\s*(.*)$/);
  if (match) {
    return { code: match[1], message: match[2] };
  }
  return { code: 'RPC_ERROR', message: raw };
}

export async function placeBidAction(input: {
  playerId: string;
  expectedVersion: number;
  bidAmount: number;
}): Promise<ActionResult<{ bid_id: string; amount: number; team_id: string; version: number }>> {
  const auth = await getAuthContext();
  if (!auth.configured) {
    return { ok: false, code: 'NOT_CONFIGURED', error: 'Supabase is not configured.' };
  }
  if (!auth.userId || !auth.profile) {
    return { ok: false, code: 'UNAUTHENTICATED', error: 'You must be signed in as a captain to bid.' };
  }
  if (auth.profile.role !== 'captain' || !auth.profile.team_id) {
    return { ok: false, code: 'FORBIDDEN', error: 'Only assigned team captains can place bids.' };
  }

  if (!Number.isSafeInteger(input.bidAmount) || input.bidAmount <= 0) {
    return { ok: false, code: 'INVALID_AMOUNT', error: 'Invalid bid amount.' };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, code: 'NOT_CONFIGURED', error: 'Supabase client unavailable.' };
  }

  const { data, error } = await supabase.rpc('place_bid', {
    p_player_id: input.playerId,
    p_expected_version: input.expectedVersion,
    p_bid_amount: input.bidAmount,
  });

  if (error) {
    const parsed = parseRpcError(error);
    return { ok: false, code: parsed.code, error: parsed.message };
  }

  revalidatePath('/');
  revalidatePath('/captain/dashboard');
  revalidatePath('/admin');

  return {
    ok: true,
    data: data as { bid_id: string; amount: number; team_id: string; version: number },
  };
}
