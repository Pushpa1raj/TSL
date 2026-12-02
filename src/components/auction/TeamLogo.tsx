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
      ? 'h-9 w-9 text-[11px]'
      : size === 'lg'
        ? 'h-16 w-16 text-base'
        : 'h-12 w-12 text-xs';

  const initials = team.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (team.logo_url && !imgError) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#C9BCA4] bg-[#161920] shadow-[0_1px_2px_rgba(28,23,22,0.12)] ${dims}`}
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
      className={`flex shrink-0 items-center justify-center rounded-md border border-[#D4C9B4] bg-[#EFE9DC] font-editorial font-bold tracking-wider text-[#1C1716] ${dims}`}
      style={{
        borderBottomWidth: '3px',
        borderBottomColor: team.primary_color || '#5E1725',
      }}
    >
      {initials}
    </div>
  );
}
