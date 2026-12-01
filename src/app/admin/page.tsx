import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAuthContext } from '@/lib/supabase/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { AdminDashboardClient } from '@/components/auction/AdminDashboardClient';
import { PageShellSkeleton } from '@/components/auction/PageShellSkeleton';

async function AdminContent() {
  await connection();
  const [auth, snapshot] = await Promise.all([getAuthContext(), fetchAuctionSnapshot()]);

  if (!auth.configured) {
    redirect('/login');
  }
  if (!auth.userId || !auth.profile) {
    redirect('/login?next=/admin');
  }
  if (auth.profile.role === 'captain') {
    redirect('/captain/dashboard');
  }
  if (auth.profile.role !== 'admin') {
    redirect('/login');
  }

  return <AdminDashboardClient initialSnapshot={snapshot} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageShellSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
