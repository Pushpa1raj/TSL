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
    <header className="sticky top-0 z-40 border-b border-[#DDD4C2] bg-[#FFFDF9]/95 shadow-[0_1px_3px_rgba(28,23,22,0.04)]">
      {/* Subtle Championship Gold Top Accent Line */}
      <div className="h-[3px] w-full bg-gradient-to-r from-[#5E1725] via-[#B3924F] to-[#5E1725]" />

      <div className="mx-auto w-full max-w-7xl px-3 sm:px-6">
        {/* Main Masthead Row */}
        <div className="flex h-16 items-center justify-between gap-3">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/tsl-logo.png"
              alt="Techno Super League TSL Logo"
              className="h-11 w-11 shrink-0 rounded-full border border-[#B3924F]/70 bg-[#151A36] object-cover shadow-[0_1px_2px_rgba(28,23,22,0.12)]"
            />
            <div className="min-w-0">
              <div className="truncate font-editorial text-lg font-semibold leading-tight tracking-tight text-[#1C1716] sm:text-xl">
                TSL Season 3
              </div>
              <div className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8B6D38]">
                Official Cricket Auction
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {links.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex h-16 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#5E1725] text-[#5E1725]'
                      : 'border-transparent text-[#5F554F] hover:border-[#C9BCA4] hover:text-[#1C1716]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleMuteClick}
              aria-label={isMuted ? 'Unmute auction sounds' : 'Mute auction sounds'}
              title={isMuted ? 'Unmute sounds' : 'Mute sounds'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#D8CEBC] bg-[#F7F3EA] text-[#4E4540] transition-colors hover:bg-[#EFE9DC] hover:text-[#1C1716]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-[#8A2424]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#1B5E3C]" />
              )}
            </button>

            {role === 'admin' ? (
              <Link
                href="/admin"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#5E1725] bg-[#5E1725] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] transition-colors hover:bg-[#47101B]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5CFA0]" />
                <span className="hidden sm:inline">Auctioneer Desk</span>
                <span className="sm:hidden">Admin</span>
              </Link>
            ) : role === 'captain' ? (
              <Link
                href="/captain/dashboard"
                className="inline-flex min-h-[40px] max-w-[155px] items-center gap-1.5 rounded-md border border-[#5E1725] bg-[#5E1725] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] transition-colors hover:bg-[#47101B] sm:max-w-none"
              >
                <Gavel className="h-4 w-4 shrink-0 text-[#E5CFA0]" />
                <span className="truncate">{teamName || 'Captain Desk'}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#5E1725] bg-[#FFFDF9] px-3.5 py-2 text-xs font-semibold text-[#5E1725] transition-colors hover:bg-[#5E1725] hover:text-[#FFFDF9]"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Captain / Admin Login</span>
                <span className="sm:hidden">Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Bottom Strip inside Masthead */}
        <nav
          aria-label="Mobile navigation"
          className="grid grid-cols-4 border-t border-[#EAE2D3] md:hidden"
        >
          {links.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 border-b-2 px-1.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#5E1725] text-[#5E1725]'
                    : 'border-transparent text-[#6A605A] hover:text-[#1C1716]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
