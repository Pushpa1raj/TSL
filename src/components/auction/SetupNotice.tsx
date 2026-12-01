import React from 'react';
import { Database, KeyRound } from 'lucide-react';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassCard } from '@/components/glass/GlassPrimitives';

export function SetupNotice({ message }: { message?: string }) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12">
      <LiquidGlassArea className="rounded-3xl border border-white/15">
        <GlassCard className="p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/40 bg-amber-400/15 text-amber-200">
              <Database className="h-6 w-6" />
            </div>
            <div className="space-y-3">
              <h1 className="text-xl font-semibold text-white">
                Connect Supabase to Activate Live Auction Persistence
              </h1>
              <p className="text-sm leading-relaxed text-white/75">
                {message ||
                  'Add your Supabase credentials to .env.local and run the SQL migrations in supabase/migrations/ to enable live bidding, authentication, and real-time synchronization.'}
              </p>
              <div className="rounded-2xl border border-white/15 bg-black/30 p-4 font-mono text-xs text-sky-100">
                <div className="mb-1.5 flex items-center gap-1.5 text-white/60">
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
      </LiquidGlassArea>
    </main>
  );
}
