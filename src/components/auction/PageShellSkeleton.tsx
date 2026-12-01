import React from 'react';

export function PageShellSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="min-h-screen px-3 pt-3 sm:px-6">
      <div className={`mx-auto space-y-5 ${compact ? 'max-w-5xl' : 'max-w-7xl'}`}>
        <div className="h-16 animate-pulse rounded-3xl border border-white/15 bg-white/[0.06] backdrop-blur-md" />
        <div className="h-56 animate-pulse rounded-[2rem] border border-white/15 bg-white/[0.06] backdrop-blur-md" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-40 animate-pulse rounded-3xl border border-white/15 bg-white/[0.05]" />
          <div className="h-40 animate-pulse rounded-3xl border border-white/15 bg-white/[0.05]" />
          <div className="hidden h-40 animate-pulse rounded-3xl border border-white/15 bg-white/[0.05] lg:block" />
        </div>
      </div>
    </div>
  );
}
