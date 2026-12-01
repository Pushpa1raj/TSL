'use client';

import React, { createContext, useContext } from 'react';

const RefreshContext = createContext<(() => void) | null>(null);

export function useLiquidGlassRefresh() {
  return useContext(RefreshContext);
}

interface AreaProps extends React.HTMLAttributes<HTMLDivElement> {
  options?: Record<string, unknown>;
  children: React.ReactNode;
}

/**
 * Clean editorial section wrapper preserving component API without WebGL/blur overhead.
 */
export function LiquidGlassArea({
  options: _options,
  className = '',
  children,
  ...rest
}: AreaProps) {
  void _options;
  return (
    <RefreshContext.Provider value={null}>
      <div className={className} {...rest}>
        {children}
      </div>
    </RefreshContext.Provider>
  );
}
