'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1716]/55 p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#D4C9B4] border-t-4 border-t-[#5E1725] bg-[#FFFDF9] p-5 text-[#1C1716] shadow-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#EAE2D3] pb-3.5">
          <div>
            <h2 className="font-editorial text-xl font-semibold tracking-tight text-[#1C1716]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-xs leading-relaxed text-[#5F554F]">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md border border-[#DDD4C2] bg-[#F7F3EA] p-1.5 text-[#5F554F] transition-colors hover:bg-[#EFE9DC] hover:text-[#1C1716]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
