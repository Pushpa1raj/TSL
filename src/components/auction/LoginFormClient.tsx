'use client';

import React, { useActionState } from 'react';
import { Lock } from 'lucide-react';
import { loginAction, type LoginActionState } from '@/app/actions/auth';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassButton, GlassCard, GlassInput } from '@/components/glass/GlassPrimitives';

const initialState: LoginActionState = { error: null };

export function LoginFormClient({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <LiquidGlassArea
      className="mx-auto w-full max-w-md"
      options={{
        rimWidth: 38,
        bend: 1.4,
        dispersion: 0.22,
        zoom: 1.06,
        highlight: 0.9,
      }}
    >
      <GlassCard accentTop className="p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tsl-logo.png"
            alt="Techno Super League TSL Logo"
            className="h-12 w-12 shrink-0 rounded-full border border-[#B3924F]/70 bg-[#151A36] object-cover shadow-[0_1px_2px_rgba(28,23,22,0.12)]"
          />
          <div>
            <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#1C1716]">
              TSL Season 3 Sign In
            </h1>
            <p className="mt-0.5 text-xs text-[#6A605A]">
              Restricted to the 6 team captains and auction administrator
            </p>
          </div>
        </div>

        {!configured ? (
          <div className="mb-4 rounded-md border border-[#E3CE9E] bg-[#FBF3E0] p-3 text-xs font-medium text-[#7D5110]">
            Supabase environment variables are not configured yet. Add them in{' '}
            <code>.env.local</code> before signing in.
          </div>
        ) : null}

        {state.error ? (
          <div className="mb-4 rounded-md border border-[#E6BEBE] bg-[#FCEEEE] px-3.5 py-2.5 text-xs font-medium text-[#8A2424]">
            {state.error}
          </div>
        ) : null}

        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="identifier" className="block text-xs font-semibold uppercase tracking-wider text-[#5F554F]">
              Username
            </label>
            <GlassInput
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              placeholder="e.g. arka or admin"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-[#5F554F]">
              Password
            </label>
            <GlassInput
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••••••"
            />
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            useGlass={false}
            disabled={pending || !configured}
            className="w-full py-3"
          >
            <Lock className="h-4 w-4" />
            <span>{pending ? 'Signing in…' : 'Sign In to Dashboard'}</span>
          </GlassButton>
        </form>

        <p className="mt-5 border-t border-[#EAE2D3] pt-4 text-center text-[11px] leading-relaxed text-[#7D726B]">
          Public registration is disabled. Accounts are provisioned exclusively by the TSL Season 3 administrator.
        </p>
      </GlassCard>
    </LiquidGlassArea>
  );
}
