// Word lengths. The dictionary (src/data/dict-data.ts) covers every length in
// ALL_LENGTHS. Which of them players actually see in the picker is controlled by
// the admin (see length_config in Supabase / the admin "Uzunluqlar" tab); those
// not overridden fall back to DEFAULT_ENABLED. Kept as plain data so the header
// can render instantly.
export const ALL_LENGTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

// Enabled out of the box (the rest — 2, 13, 14, 15 — are opt-in via /admin).
export const DEFAULT_ENABLED = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export const DEFAULT_LENGTH = 5

/** A length is enabled if the admin config says so, else by the default set. */
export function computeEnabledLengths(config: Record<number, boolean>): number[] {
  return ALL_LENGTHS.filter((n) => config[n] ?? DEFAULT_ENABLED.includes(n))
}
