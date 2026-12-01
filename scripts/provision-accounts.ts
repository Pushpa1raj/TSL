import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

interface AccountCredential {
  role: 'admin' | 'captain';
  teamSlug?: string;
  username: string;
  displayName: string;
  email?: string;
  password: string;
}

/**
 * Provisions the 6 predefined team captains and 1 admin account into Supabase Auth + profiles.
 * Reads credentials from scripts/credentials.json (gitignored) so secrets are never committed.
 */
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    console.error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
    process.exit(1);
  }

  const credPath = path.join(process.cwd(), 'scripts', 'credentials.json');
  if (!fs.existsSync(credPath)) {
    console.error(
      `Missing ${credPath}. Create it with an array of { role, teamSlug?, username, displayName, email?, password } entries.`
    );
    process.exit(1);
  }

  const accounts = JSON.parse(fs.readFileSync(credPath, 'utf8')) as AccountCredential[];
  const adminClient = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

  const { data: teams, error: teamsErr } = await adminClient.from('teams').select('id, slug, name');
  if (teamsErr || !teams) {
    console.error('Could not load teams table. Run SQL migrations first.', teamsErr?.message);
    process.exit(1);
  }

  const { data: existingUsers } = await adminClient.auth.admin.listUsers({ perPage: 200 });

  for (const acc of accounts) {
    const cleanUsername = acc.username.trim().toLowerCase().replace(/\s+/g, '');
    const resolvedEmail = (acc.email?.trim() || `${cleanUsername}@tsl-auction.app`).toLowerCase();

    let teamId: string | null = null;
    if (acc.role === 'captain') {
      const team = teams.find((t) => t.slug === acc.teamSlug);
      if (!team) {
        console.error(`Team slug "${acc.teamSlug}" not found for captain ${acc.displayName}`);
        process.exit(1);
      }
      teamId = team.id;
    }

    const existing = existingUsers?.users.find(
      (u) => u.email?.toLowerCase() === resolvedEmail
    );

    let userId: string;
    if (existing) {
      const { data: updated, error: updErr } = await adminClient.auth.admin.updateUserById(
        existing.id,
        {
          password: acc.password,
          email_confirm: true,
        }
      );
      if (updErr || !updated.user) {
        console.error(`Failed updating ${cleanUsername}:`, updErr?.message);
        process.exit(1);
      }
      userId = updated.user.id;
    } else {
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: resolvedEmail,
        password: acc.password,
        email_confirm: true,
      });
      if (createErr || !created.user) {
        console.error(`Failed creating ${cleanUsername}:`, createErr?.message);
        process.exit(1);
      }
      userId = created.user.id;
    }

    const { error: profileErr } = await adminClient.from('profiles').upsert(
      {
        auth_user_id: userId,
        username: cleanUsername,
        role: acc.role,
        team_id: teamId,
        display_name: acc.displayName,
      },
      { onConflict: 'auth_user_id' }
    );

    if (profileErr) {
      console.error(`Failed upserting profile for ${cleanUsername}:`, profileErr.message);
      process.exit(1);
    }

    console.log(
      `Provisioned ${acc.role.toUpperCase()}: username="${cleanUsername}" (${acc.displayName})`
    );
  }

  console.log('All accounts provisioned successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
