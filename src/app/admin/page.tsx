import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAuthContext } from '@/lib/supabase/server';
import { fetchAuctionSnapshot } from '@/lib/auctionData';
import { AdminDashboardClient } from '@/components/auction/AdminDashboardClient';

async function AdminContent() {
  await connection();
  const auth = await getAuthContext();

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

  const snapshot = await fetchAuctionSnapshot();
  return <AdminDashboardClient initialSnapshot={snapshot} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-white/70">
          Loading Admin Control Center…
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
