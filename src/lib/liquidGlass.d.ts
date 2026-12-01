export interface LiquidGlassOptions {
  rimWidth?: number;
  bend?: number;
  dispersion?: number;
  zoom?: number;
  highlight?: number;
  backgroundImage?: string | null;
  palette?: [number, number, number][];
}

export interface LiquidGlassInstance {
  set: (options: LiquidGlassOptions) => void;
  refresh: () => void;
  destroy: () => void;
}

export function initLiquidGlass(
  areaElement: HTMLElement,
  initialOptions?: LiquidGlassOptions
): LiquidGlassInstance;
