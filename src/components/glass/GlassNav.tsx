'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Gavel,
  LogIn,
  Shield,
  ShieldCheck,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LiquidGlassArea } from './LiquidGlassArea';
import { getSavedMuteState, saveMuteState, subscribeMuteState } from '@/lib/sound';
import type { UserRole } from '@/types/auction';

interface GlassNavProps {
  role?: UserRole | null;
  teamName?: string | null;
  muted?: boolean;
  onToggleMute?: (nextMuted: boolean) => void;
}

export function GlassNav({ role, teamName, muted: controlledMuted, onToggleMute }: GlassNavProps) {
  const pathname = usePathname();
  const storedMuted = useSyncExternalStore(
    subscribeMuteState,
    getSavedMuteState,
    () => false
  );

  const isMuted = controlledMuted ?? storedMuted;

  const handleMuteClick = () => {
    const next = !isMuted;
    saveMuteState(next);
    onToggleMute?.(next);
  };

  const links = [
    { href: '/', label: 'Live Stage', shortLabel: 'Live', icon: Gavel },
    { href: '/teams', label: 'Teams', shortLabel: 'Teams', icon: Shield },
    { href: '/players', label: 'Players', shortLabel: 'Players', icon: Users },
    { href: '/results', label: 'Results', shortLabel: 'Results', icon: Trophy },
  ];

  return (
    <header className="sticky top-2 z-40 mx-auto w-full max-w-7xl px-2.5 sm:top-3 sm:px-6">
      <LiquidGlassArea
        className="rounded-3xl border border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
        options={{
          rimWidth: 34,
          bend: 1.35,
          dispersion: 0.22,
          zoom: 1.05,
          highlight: 0.9,
          palette: [
            [0.045, 0.04, 0.075],
            [0.28, 0.16, 0.54],
            [0.44, 0.15, 0.30],
            [0.10, 0.34, 0.38],
          ],
        }}
      >
        <div
          data-glass=""
          className="flex flex-col gap-2 rounded-3xl px-3.5 py-2.5 sm:px-6"
        >
          {/* Primary Top Row */}
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-400/15 text-xs font-bold tracking-tight text-sky-100">
                TSL
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-tight text-white">
                  TSL Season 3
                </div>
                <div className="truncate text-[11px] font-medium text-white/60">
                  Live Cricket Auction
                </div>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden items-center gap-1.5 md:flex">
              {links.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border border-white/25 bg-white/15 text-white'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleMuteClick}
                aria-label={isMuted ? 'Unmute auction sounds' : 'Mute auction sounds'}
                title={isMuted ? 'Unmute sounds' : 'Mute sounds'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-white/18 bg-white/[0.06] text-white/85 transition hover:bg-white/15 hover:text-white"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-rose-300" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-300" />
                )}
              </button>

              {role === 'admin' ? (
                <Link
                  href="/admin"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Admin Console</span>
                  <span className="sm:hidden">Admin</span>
                </Link>
              ) : role === 'captain' ? (
                <Link
                  href="/captain/dashboard"
                  className="inline-flex min-h-[36px] max-w-[140px] items-center gap-1.5 rounded-2xl border border-sky-300/40 bg-sky-400/15 px-3 py-1.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-400/25 sm:max-w-none"
                >
                  <Gavel className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{teamName ? `${teamName}` : 'Captain Desk'}</span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Captain / Admin Login</span>
                  <span className="sm:hidden">Sign In</span>
                </Link>
              )}
            </div>
          </div>

          {/* Mobile Touch-Friendly Bottom Strip */}
          <nav
            aria-label="Mobile navigation"
            className="grid grid-cols-4 gap-1 border-t border-white/10 pt-2 md:hidden"
          >
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-2xl px-2 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border border-white/25 bg-white/15 text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </LiquidGlassArea>
    </header>
  );
}
