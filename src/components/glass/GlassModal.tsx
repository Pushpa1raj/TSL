'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { LiquidGlassArea } from './LiquidGlassArea';

interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
}: GlassModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-2.5 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <LiquidGlassArea
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/20 shadow-2xl"
        options={{
          palette: [
            [0.05, 0.045, 0.085],
            [0.30, 0.17, 0.56],
            [0.45, 0.15, 0.31],
            [0.09, 0.33, 0.38],
          ],
        }}
      >
        <div data-glass="" className="rounded-3xl p-5 text-white sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-white">{title}</h2>
              {subtitle ? (
                <p className="mt-0.5 text-sm text-white/65">{subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {children}
        </div>
      </LiquidGlassArea>
    </div>
  );
}
