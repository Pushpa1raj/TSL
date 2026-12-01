import React, { Suspense } from 'react';
import { connection } from 'next/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { getAuthContext } from '@/lib/supabase/server';
import { PlayerDirectoryClient } from '@/components/auction/PlayerDirectoryClient';
import { PageShellSkeleton } from '@/components/auction/PageShellSkeleton';

async function PlayersContent() {
  await connection();
  const [snapshot, auth] = await Promise.all([fetchAuctionSnapshot(), getAuthContext()]);

  return (
    <PlayerDirectoryClient
      initialSnapshot={snapshot}
      role={auth.profile?.role ?? null}
      myTeamName={auth.team?.name ?? null}
      myTeamId={auth.profile?.team_id ?? null}
    />
  );
}

export default function PlayersPage() {
  return (
    <Suspense fallback={<PageShellSkeleton />}>
      <PlayersContent />
    </Suspense>
  );
}
