import React from 'react';

export function PageShellSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="min-h-screen bg-[#F7F3EA]">
      <div className="h-16 border-b border-[#DDD4C2] bg-[#FFFDF9]" />
      <div className={`mx-auto mt-6 space-y-5 px-3 sm:px-6 ${compact ? 'max-w-5xl' : 'max-w-7xl'}`}>
        <div className="h-56 animate-pulse rounded-lg border border-[#DDD4C2] bg-[#FFFDF9]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-40 animate-pulse rounded-lg border border-[#DDD4C2] bg-[#FFFDF9]" />
          <div className="h-40 animate-pulse rounded-lg border border-[#DDD4C2] bg-[#FFFDF9]" />
          <div className="hidden h-40 animate-pulse rounded-lg border border-[#DDD4C2] bg-[#FFFDF9] lg:block" />
        </div>
      </div>
    </div>
  );
}
