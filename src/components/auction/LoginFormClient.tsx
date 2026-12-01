'use client';

import React, { useActionState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { loginAction, type LoginActionState } from '@/app/actions/auth';
import { LiquidGlassArea } from '@/components/glass/LiquidGlassArea';
import { GlassButton, GlassCard, GlassInput } from '@/components/glass/GlassPrimitives';

const initialState: LoginActionState = { error: null };

export function LoginFormClient({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <LiquidGlassArea
      className="mx-auto w-full max-w-md rounded-[2rem] border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
      options={{
        rimWidth: 38,
        bend: 1.4,
        dispersion: 0.22,
        zoom: 1.06,
        highlight: 0.9,
      }}
    >
      <GlassCard className="p-7 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-400/15 text-sky-200">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              TSL Season 3 Sign In
            </h1>
            <p className="text-xs text-white/65">
              Restricted to the 6 team captains and auction administrator
            </p>
          </div>
        </div>

        {!configured ? (
          <div className="mb-4 rounded-2xl border border-amber-300/40 bg-amber-400/10 p-3 text-xs text-amber-100">
            Supabase environment variables are not configured yet. Add them in{' '}
            <code>.env.local</code> before signing in.
          </div>
        ) : null}

        {state.error ? (
          <div className="mb-4 rounded-2xl border border-rose-400/45 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-100">
            {state.error}
          </div>
        ) : null}

        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="identifier" className="block text-xs font-medium text-white/80">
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
            <label htmlFor="password" className="block text-xs font-medium text-white/80">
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
            className="w-full bg-sky-400/20 py-3 hover:bg-sky-400/30"
          >
            <Lock className="h-4 w-4" />
            <span>{pending ? 'Signing in…' : 'Sign In to Dashboard'}</span>
          </GlassButton>
        </form>

        <p className="mt-5 text-center text-[11px] text-white/50">
          Public registration is disabled. Accounts are provisioned exclusively by the TSL Season 3 administrator.
        </p>
      </GlassCard>
    </LiquidGlassArea>
  );
}
