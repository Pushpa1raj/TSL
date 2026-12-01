import React, { Suspense } from 'react';
import { connection } from 'next/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { getAuthContext } from '@/lib/supabase/server';
import { TeamsListClient } from '@/components/auction/TeamsListClient';
import { PageShellSkeleton } from '@/components/auction/PageShellSkeleton';

async function TeamsContent() {
  await connection();
  const [snapshot, auth] = await Promise.all([fetchAuctionSnapshot(), getAuthContext()]);

  return (
    <TeamsListClient
      initialSnapshot={snapshot}
      role={auth.profile?.role ?? null}
      myTeamName={auth.team?.name ?? null}
      myTeamId={auth.profile?.team_id ?? null}
    />
  );
}

export default function TeamsPage() {
  return (
    <Suspense fallback={<PageShellSkeleton />}>
      <TeamsContent />
    </Suspense>
  );
}
