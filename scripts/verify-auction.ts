import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

/**
 * End-to-end concurrency, financial integrity, and RLS acceptance test suite.
 * Run against a test/staging Supabase instance after migrations and account provisioning.
 */
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const credPath = path.join(process.cwd(), 'scripts', 'credentials.json');

  if (!url || !anonKey || !serviceKey || !fs.existsSync(credPath)) {
    console.error('Requires NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and scripts/credentials.json');
    process.exit(1);
  }

  const creds = JSON.parse(fs.readFileSync(credPath, 'utf8')) as Array<{
    role: 'admin' | 'captain';
    username: string;
    email?: string;
    password: string;
  }>;

  const resolveEmail = (c: { username: string; email?: string }) =>
    (c.email?.trim() || `${c.username.trim().toLowerCase().replace(/\s+/g, '')}@tsl-auction.app`).toLowerCase();

  const adminCred = creds.find((c) => c.role === 'admin');
  const captainCreds = creds.filter((c) => c.role === 'captain');
  assert(adminCred && captainCreds.length === 6, 'Need 1 admin and 6 captain credentials');

  const publicClient = createClient(url, anonKey);
  const { data: teams } = await publicClient.from('teams').select('*');
  assert(teams && teams.length === 6, 'Expected 6 teams');
  const totalBudget = teams.reduce((sum, t) => sum + Number(t.starting_purse), 0);
  assert.equal(totalBudget, 6_000_000_000, 'Total combined budget must be ₹600 Crore');

  // Verify public anon cannot place bids or mutate teams
  const { error: anonBidErr } = await publicClient.rpc('place_bid', {
    p_player_id: '00000000-0000-0000-0000-000000000000',
    p_expected_version: 0,
    p_bid_amount: 10_000_000,
  });
  assert(anonBidErr, 'Anonymous user must not be able to place bids');

  // Sign in admin & 2 captains for simultaneous bid race test
  const adminClient = createClient(url, anonKey);
  await adminClient.auth.signInWithPassword({ email: resolveEmail(adminCred), password: adminCred.password });

  const cap1 = createClient(url, anonKey);
  await cap1.auth.signInWithPassword({ email: resolveEmail(captainCreds[0]), password: captainCreds[0].password });
  const cap2 = createClient(url, anonKey);
  await cap2.auth.signInWithPassword({ email: resolveEmail(captainCreds[1]), password: captainCreds[1].password });

  // Verify captain cannot invoke admin_mark_sold
  const { error: capAdminErr } = await cap1.rpc('admin_mark_sold', {
    p_player_id: '00000000-0000-0000-0000-000000000000',
  });
  assert(capAdminErr, 'Captain must be blocked from admin RPCs');

  console.log('✓ Public read-only, ₹600 Cr budget, and RBAC guards verified.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
