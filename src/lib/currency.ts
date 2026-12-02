import type { PlayerCategory } from '@/types/auction';

export const ONE_LAKH = 100_000;
export const ONE_CRORE = 10_000_000;
export const TEAM_STARTING_PURSE = 100 * ONE_CRORE; // ₹100 Crore = 1,000,000,000 rupees
export const TOTAL_AUCTION_BUDGET = 6 * TEAM_STARTING_PURSE; // ₹600 Crore

export const CATEGORY_BASE_PRICES: Record<PlayerCategory, number> = {
  'A+': 1 * ONE_CRORE, // ₹1 Cr
  A: 50 * ONE_LAKH, // ₹50 Lakh
  'B+': 20 * ONE_LAKH, // ₹20 Lakh
  B: 10 * ONE_LAKH, // ₹10 Lakh
};

export function getCategoryBasePrice(
  category: PlayerCategory | null | undefined,
  fallback = 1 * ONE_CRORE
): number {
  if (!category) return fallback;
  return CATEGORY_BASE_PRICES[category] ?? fallback;
}

export const QUICK_BID_INCREMENTS = [
  { label: '+10 Lakh', shortLabel: '+10L', amount: 10 * ONE_LAKH },
  { label: '+20 Lakh', shortLabel: '+20L', amount: 20 * ONE_LAKH },
  { label: '+50 Lakh', shortLabel: '+50L', amount: 50 * ONE_LAKH },
  { label: '+1 Cr', shortLabel: '+1 Cr', amount: 1 * ONE_CRORE },
] as const;

/**
 * Formats an integer rupee amount into Crore display format.
 * Examples:
 * - 1000000000 -> "₹100 Cr"
 * - 125000000  -> "₹12.5 Cr"
 * - 11000000   -> "₹1.1 Cr"
 * - 1000000    -> "₹0.1 Cr"
 */
export function formatCrore(rupees: number | null | undefined, compact = false): string {
  if (rupees === null || rupees === undefined || !Number.isFinite(rupees)) {
    return '₹0 Cr';
  }
  const crores = rupees / ONE_CRORE;
  if (Number.isInteger(crores)) {
    return `₹${crores} Cr`;
  }
  const fixed = crores.toFixed(compact ? 1 : 2).replace(/\.?0+$/, '');
  return `₹${fixed} Cr`;
}

/**
 * Formats an integer rupee amount using Indian Lakh/Crore auction units:
 * - Below ₹1 Cr (e.g. 1,000,000) -> "₹10 Lakh" (or "₹10L" compact)
 * - ₹1 Cr and above (or 0)      -> "₹1 Cr", "₹1.2 Cr", "₹100 Cr"
 */
export function formatAuctionPrice(rupees: number | null | undefined, compact = false): string {
  if (rupees === null || rupees === undefined || !Number.isFinite(rupees)) {
    return '₹0 Cr';
  }
  if (rupees > 0 && rupees < ONE_CRORE) {
    const lakhs = rupees / ONE_LAKH;
    const fixed = Number.isInteger(lakhs)
      ? String(lakhs)
      : lakhs.toFixed(compact ? 1 : 2).replace(/\.?0+$/, '');
    return compact ? `₹${fixed}L` : `₹${fixed} Lakh`;
  }
  return formatCrore(rupees, compact);
}

/**
 * Converts a Crore numeric input (e.g., 2.5) to exact integer rupees (25_000_000).
 */
export function croresToRupees(crores: number): number {
  if (!Number.isFinite(crores) || crores < 0) {
    throw new Error('Invalid Crore amount');
  }
  return Math.round(crores * ONE_CRORE);
}

/**
 * Converts integer rupees to Crore number for form defaults.
 */
export function rupeesToCrores(rupees: number): number {
  return Number((rupees / ONE_CRORE).toFixed(4));
}
