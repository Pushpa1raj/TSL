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
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
        urgent
          ? 'border-[#D99B9B] bg-[#FCEEEE] text-[#8A2424]'
          : 'border-[#D4C9B4] bg-[#F7F3EA] text-[#1C1716]'
      }`}
    >
      <Timer className="h-3.5 w-3.5" />
      <span>{secondsLeft}s</span>
    </div>
  );
}
