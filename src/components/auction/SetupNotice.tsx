import React from 'react';
import { Database, KeyRound } from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassPrimitives';

export function SetupNotice({ message }: { message?: string }) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12">
      <GlassCard accentTop className="p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#E2D1A9] bg-[#F7F0E0] text-[#7D5B1B]">
            <Database className="h-6 w-6" />
          </div>
          <div className="space-y-3">
            <h1 className="font-editorial text-2xl font-semibold text-[#1C1716]">
              Connect Supabase to Activate Live Auction Persistence
            </h1>
            <p className="text-sm leading-relaxed text-[#5F554F]">
              {message ||
                'Add your Supabase credentials to .env.local and run the SQL migrations in supabase/migrations/ to enable live bidding, authentication, and real-time synchronization.'}
            </p>
            <div className="rounded-md border border-[#DDD4C2] bg-[#F7F3EA] p-4 font-mono text-xs text-[#1C1716]">
              <div className="mb-1.5 flex items-center gap-1.5 text-[#7B7069]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>Required in .env.local</span>
              </div>
              <pre className="overflow-x-auto leading-relaxed">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key`}
              </pre>
            </div>
          </div>
        </div>
      </GlassCard>
    </main>
  );
}
