'use client';

import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  accentTop?: boolean;
  children: React.ReactNode;
}

export function GlassCard({
  interactive = false,
  accentTop = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`min-w-0 rounded-lg border border-[#DDD4C2] bg-[#FFFDF9] text-[#1C1716] shadow-[0_1px_2px_rgba(28,23,22,0.04)] ${
        accentTop ? 'border-t-2 border-t-[#5E1725]' : ''
      } ${interactive ? 'transition-colors duration-150 hover:border-[#BFA980]' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost' | 'gold';
  useGlass?: boolean;
}

export function GlassButton({
  variant = 'secondary',
  useGlass: _useGlass,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  void _useGlass;
  const variantClasses = {
    primary:
      'border-[#5E1725] bg-[#5E1725] text-[#FFFDF9] hover:bg-[#47101B] hover:border-[#47101B]',
    secondary:
      'border-[#CEC3AF] bg-[#FFFDF9] text-[#1C1716] hover:bg-[#EFE9DC] hover:border-[#B5A68C]',
    danger:
      'border-[#942626] bg-[#942626] text-[#FFFDF9] hover:bg-[#751B1B] hover:border-[#751B1B]',
    success:
      'border-[#1B5E3C] bg-[#1B5E3C] text-[#FFFDF9] hover:bg-[#14472D] hover:border-[#14472D]',
    gold:
      'border-[#D5BC84] bg-[#F4ECDA] text-[#4C3812] hover:bg-[#EBDDBB] hover:border-[#B3924F]',
    ghost:
      'border-[#E4DCCB] bg-[#F7F3EA] text-[#7D726B] hover:bg-[#EFE9DC] hover:text-[#1C1716]',
  };

  return (
    <button
      disabled={disabled}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold tracking-tight transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5E1725] disabled:cursor-not-allowed disabled:opacity-45 active:translate-y-px ${variantClasses[variant]} ${className}`}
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
      className={`min-h-[44px] w-full rounded-md border border-[#CEC3AF] bg-[#FFFDF9] px-3.5 py-2 text-base text-[#1C1716] placeholder:text-[#8E837A] transition-colors focus:border-[#5E1725] focus:outline-none focus:ring-2 focus:ring-[#5E1725]/15 sm:text-sm ${className}`}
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
      className={`min-h-[44px] w-full rounded-md border border-[#CEC3AF] bg-[#FFFDF9] px-3.5 py-2 text-base text-[#1C1716] transition-colors focus:border-[#5E1725] focus:outline-none focus:ring-2 focus:ring-[#5E1725]/15 sm:text-sm ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
}

interface TabsProps<T extends string> {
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
}: TabsProps<T>) {
  return (
    <div
      className={`flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto border-b border-[#DDD4C2] sm:gap-2 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`min-h-[42px] shrink-0 border-b-2 px-3.5 py-2 text-xs font-semibold tracking-wide transition-colors sm:px-4 sm:text-sm ${
              active
                ? 'border-[#5E1725] text-[#5E1725]'
                : 'border-transparent text-[#6A605A] hover:border-[#C9BCA4] hover:text-[#1C1716]'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' ? (
              <span
                className={`ml-2 rounded-sm px-1.5 py-0.5 font-mono text-[11px] ${
                  active ? 'bg-[#5E1725]/10 text-[#5E1725]' : 'bg-[#EFE9DC] text-[#5F554F]'
                }`}
              >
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
    neutral: 'border-[#D8CEBC] bg-[#F1ECE1] text-[#4E4540]',
    live: 'border-[#B4D6C2] bg-[#EAF4EE] text-[#175536]',
    sold: 'border-[#DEC0C7] bg-[#F8EDF0] text-[#5E1725]',
    unsold: 'border-[#E6BEBE] bg-[#FCEEEE] text-[#8A2424]',
    paused: 'border-[#E3CE9E] bg-[#FBF3E0] text-[#7D5110]',
    gold: 'border-[#D8BF84] bg-[#F6EED9] text-[#5B4212]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
