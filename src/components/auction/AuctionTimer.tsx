'use client';

import React, { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';

export function AuctionTimer({
  timerEndsAt,
  status,
}: {
  timerEndsAt: string | null;
  status: string;
}) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!timerEndsAt || status !== 'open') return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timerEndsAt, status]);

  if (!timerEndsAt || status !== 'open') return null;

  const secondsLeft = Math.max(
    0,
    Math.ceil((new Date(timerEndsAt).getTime() - now) / 1000)
  );
  const urgent = secondsLeft <= 7;

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
        urgent
          ? 'border-rose-300/60 bg-rose-500/20 text-rose-100 animate-pulse'
          : 'border-white/20 bg-white/10 text-white/90'
      }`}
    >
      <Timer className="h-3.5 w-3.5" />
      <span>{secondsLeft}s</span>
    </div>
  );
}
