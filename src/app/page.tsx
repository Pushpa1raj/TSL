import React, { Suspense } from 'react';
import { connection } from 'next/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { getAuthContext } from '@/lib/supabase/server';
import { PublicLiveAuctionClient } from '@/components/auction/PublicLiveAuctionClient';
import { PageShellSkeleton } from '@/components/auction/PageShellSkeleton';

async function LiveAuctionContent() {
  await connection();
  const [snapshot, auth] = await Promise.all([fetchAuctionSnapshot(), getAuthContext()]);

  return (
    <PublicLiveAuctionClient
      initialSnapshot={snapshot}
      role={auth.profile?.role ?? null}
      myTeamName={auth.team?.name ?? null}
      myTeamId={auth.profile?.team_id ?? null}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageShellSkeleton />}>
      <LiveAuctionContent />
    </Suspense>
  );
}
