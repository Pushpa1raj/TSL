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

export async function getAuthContext(): Promise<AuthContext> {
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle<Profile>();

  let team: Team | null = null;
  if (profile?.team_id) {
    const { data: teamRow } = await supabase
      .from('teams')
      .select('*')
      .eq('id', profile.team_id)
      .maybeSingle<Team>();
    team = teamRow ?? null;
  }

  return {
    configured: true,
    userId: user.id,
    email: user.email ?? null,
    profile: profile ?? null,
    team,
  };
}
