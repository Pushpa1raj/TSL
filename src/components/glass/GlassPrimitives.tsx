'use client';

import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  children: React.ReactNode;
}

export function GlassCard({
  interactive = false,
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  return (
    <div
      data-glass=""
      className={`min-w-0 rounded-3xl border border-white/15 text-white transition-transform duration-200 ${
        interactive ? 'hover:-translate-y-0.5 active:translate-y-0' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
  useGlass?: boolean;
}

export function GlassButton({
  variant = 'secondary',
  useGlass = true,
  className = '',
  children,
  disabled,
  ...rest
}: GlassButtonProps) {
  const variantClasses = {
    primary:
      'border-sky-300/40 text-white shadow-[0_8px_24px_rgba(56,189,248,0.22)] hover:border-sky-200/60',
    secondary: 'border-white/20 text-white hover:border-white/35',
    danger:
      'border-rose-400/45 text-rose-100 shadow-[0_8px_24px_rgba(244,63,94,0.22)] hover:border-rose-300/70',
    success:
      'border-emerald-400/45 text-emerald-50 shadow-[0_8px_24px_rgba(16,185,129,0.22)] hover:border-emerald-300/70',
    ghost: 'border-transparent text-white/80 hover:text-white',
  };

  return (
    <button
      {...(useGlass ? { 'data-glass': '' } : {})}
      disabled={disabled}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold tracking-tight transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:opacity-45 active:scale-[0.98] ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GlassInput({
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-[44px] w-full rounded-2xl border border-white/18 bg-white/[0.06] px-4 py-2.5 text-base text-white placeholder:text-white/45 backdrop-blur-md transition focus:border-sky-300/60 focus:bg-white/[0.1] focus:outline-none sm:text-sm ${className}`}
      {...rest}
    />
  );
}

export function GlassSelect({
  className = '',
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`min-h-[44px] w-full rounded-2xl border border-white/18 bg-slate-900/75 px-4 py-2.5 text-base text-white backdrop-blur-md transition focus:border-sky-300/60 focus:outline-none sm:text-sm ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

interface GlassTabsProps<T extends string> {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function GlassTabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
}: GlassTabsProps<T>) {
  return (
    <div
      className={`flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-white/[0.05] p-1 backdrop-blur-md sm:inline-flex sm:flex-wrap ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              active
                ? 'bg-white/20 text-white shadow-sm'
                : 'text-white/65 hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            {item.label}
            {typeof item.count === 'number' ? (
              <span className="ml-1.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function GlassBadge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: 'neutral' | 'live' | 'sold' | 'unsold' | 'paused' | 'gold';
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    neutral: 'border-white/20 bg-white/10 text-white/90',
    live: 'border-emerald-300/45 bg-emerald-400/20 text-emerald-100',
    sold: 'border-sky-300/45 bg-sky-400/20 text-sky-100',
    unsold: 'border-rose-300/45 bg-rose-400/20 text-rose-100',
    paused: 'border-amber-300/45 bg-amber-400/20 text-amber-100',
    gold: 'border-amber-300/50 bg-amber-400/20 text-amber-100',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
