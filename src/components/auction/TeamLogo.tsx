'use client';

import React, { useState } from 'react';
import type { Team } from '@/types/auction';

export function TeamLogo({
  team,
  size = 'md',
}: {
  team: Pick<Team, 'name' | 'logo_url' | 'primary_color'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-lg'
        : 'h-11 w-11 text-sm';

  const initials = team.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (team.logo_url && !imgError) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/10 ${dims}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={team.logo_url}
          alt={`${team.name} logo`}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-2xl border border-white/25 font-bold tracking-tight text-white shadow-inner ${dims}`}
      style={{
        background: `linear-gradient(135deg, ${team.primary_color || '#38bdf8'}55, rgba(15,23,42,0.85))`,
      }}
    >
      {initials}
    </div>
  );
}
