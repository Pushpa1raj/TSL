import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { getSupabaseEnv, isSupabaseConfigured } from './config';
import type { Profile, Team } from '@/types/auction';

export async function createServerSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Server Components cannot mutate cookies during render; proxy.ts handles refresh
        }
      },
    },
  });
}

export interface AuthContext {
  configured: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  team: Team | null;
}

interface ProfileWithTeam extends Profile {
  team: Team | null;
}

export async function getAuthContext(): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    return { configured: false, userId: null, email: null, profile: null, team: null };
  }

  // Fast path: skip Supabase Auth round-trip when visitor has no Supabase session cookie
  const cookieStore = await cookies();
  const hasSessionCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'));
  if (!hasSessionCookie) {
    return { configured: true, userId: null, email: null, profile: null, team: null };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, userId: null, email: null, profile: null, team: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { configured: true, userId: null, email: null, profile: null, team: null };
  }

  // Single joined query for profile + team
  const { data: profileWithTeam } = await supabase
    .from('profiles')
    .select('*, team:teams(*)')
    .eq('auth_user_id', user.id)
    .maybeSingle<ProfileWithTeam>();

  const team = profileWithTeam?.team ?? null;
  const profile: Profile | null = profileWithTeam
    ? {
        id: profileWithTeam.id,
        auth_user_id: profileWithTeam.auth_user_id,
        username: profileWithTeam.username,
        role: profileWithTeam.role,
        team_id: profileWithTeam.team_id,
        display_name: profileWithTeam.display_name,
        created_at: profileWithTeam.created_at,
      }
    : null;

  return {
    configured: true,
    userId: user.id,
    email: user.email ?? null,
    profile,
    team,
  };
}
