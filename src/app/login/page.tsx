import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getAuthContext } from '@/lib/supabase/server';
import { GlassNav } from '@/components/glass/GlassNav';
import { LoginFormClient } from '@/components/auction/LoginFormClient';

async function LoginContent() {
  await connection();
  const auth = await getAuthContext();

  if (auth.profile?.role === 'admin') {
    redirect('/admin');
  }
  if (auth.profile?.role === 'captain') {
    redirect('/captain/dashboard');
  }

  return (
    <div className="min-h-screen pb-16">
      <GlassNav role={null} teamName={null} />
      <main className="mx-auto mt-12 w-full max-w-7xl px-4">
        <LoginFormClient configured={auth.configured} />
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F7F3EA] text-sm text-[#5F554F]">
          Loading sign-in…
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
