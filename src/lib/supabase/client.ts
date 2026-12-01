'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseEnv, isSupabaseConfigured } from './config';

let cachedClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    const { url, anonKey } = getSupabaseEnv();
    cachedClient = createBrowserClient(url, anonKey);
  }
  return cachedClient;
}
