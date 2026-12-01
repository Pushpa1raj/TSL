'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/auction';

export interface LoginActionState {
  error: string | null;
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const rawIdentifier = String(formData.get('identifier') ?? formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!rawIdentifier || !password) {
    return { error: 'Please enter both your username and password.' };
  }

  // Support clean username login by mapping usernames to internal Supabase Auth emails
  const email = rawIdentifier.includes('@')
    ? rawIdentifier
    : `${rawIdentifier.replace(/\s+/g, '')}@tsl-auction.app`;

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: 'Supabase is not configured yet. Please set environment variables first.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: error?.message ?? 'Invalid credentials.' };
  }

  const { data: profile, error: profileErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('auth_user_id', data.user.id)
    .maybeSingle<Profile>();

  if (profileErr || !profile) {
    await supabase.auth.signOut();
    return {
      error:
        'Account has no assigned captain or admin profile. Contact the TSL administrator.',
    };
  }

  revalidatePath('/', 'layout');
  if (profile.role === 'admin') {
    redirect('/admin');
  }
  redirect('/captain/dashboard');
}

export async function logoutAction() {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath('/', 'layout');
  redirect('/');
}
