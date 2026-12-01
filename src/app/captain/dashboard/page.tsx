import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAuthContext } from '@/lib/supabase/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { CaptainDashboardClient } from '@/components/auction/CaptainDashboardClient';
import { PageShellSkeleton } from '@/components/auction/PageShellSkeleton';

async function CaptainDashboardContent() {
  await connection();
  const [auth, snapshot] = await Promise.all([getAuthContext(), fetchAuctionSnapshot()]);

  if (!auth.configured) {
    redirect('/login');
  }
  if (!auth.userId || !auth.profile) {
    redirect('/login?next=/captain/dashboard');
  }
  if (auth.profile.role === 'admin') {
    redirect('/admin');
  }
  if (auth.profile.role !== 'captain' || !auth.profile.team_id) {
    redirect('/login');
  }

  return (
    <CaptainDashboardClient
      initialSnapshot={snapshot}
      teamId={auth.profile.team_id}
      captainName={auth.profile.display_name ?? auth.team?.captain_name ?? 'Captain'}
    />
  );
}

export default function CaptainDashboardPage() {
  return (
    <Suspense fallback={<PageShellSkeleton compact />}>
      <CaptainDashboardContent />
    </Suspense>
  );
}
