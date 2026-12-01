'use client';

import React, { createContext, useContext, useEffect, useRef } from 'react';
import { initLiquidGlass, type LiquidGlassInstance, type LiquidGlassOptions } from '@/lib/liquidGlass';

const LiquidGlassContext = createContext<(() => void) | null>(null);

export function useLiquidGlassRefresh() {
  return useContext(LiquidGlassContext);
}

interface LiquidGlassAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  options?: LiquidGlassOptions;
  children: React.ReactNode;
}

export function LiquidGlassArea({
  options,
  className = '',
  children,
  ...rest
}: LiquidGlassAreaProps) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<LiquidGlassInstance | null>(null);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;

    const glass = initLiquidGlass(el, options);
    instanceRef.current = glass;

    // Refresh shader rects if children mutate or images load inside the area
    const mo = new MutationObserver(() => {
      glass.refresh();
    });
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'data-glass'] });

    return () => {
      mo.disconnect();
      glass.destroy();
      instanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (options && instanceRef.current) {
      instanceRef.current.set(options);
    }
  }, [options]);

  const refresh = () => instanceRef.current?.refresh();

  return (
    <LiquidGlassContext.Provider value={refresh}>
      <div ref={areaRef} className={`relative isolate overflow-hidden ${className}`} {...rest}>
        {children}
      </div>
    </LiquidGlassContext.Provider>
  );
}
