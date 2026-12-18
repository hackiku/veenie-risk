// src/distributions/range.ts
//
// Internal helpers for bounded distributions (uniform, triangular, PERT,
// discrete uniform). User-entered bounds are often swapped — most commonly
// because the default "base × 0.7 … base × 1.3" inverts for a negative base —
// and a "likely" value can sit outside the range. Normalizing here keeps
// every pdf/cdf/icdf/sample consistent and the ICDF monotone increasing
// (a decreasing ICDF silently flips the sign of induced correlations).

/** Order a pair of bounds. */
export function orderedRange(a: number, b: number): [number, number] {
	return a <= b ? [a, b] : [b, a];
}

/** Ordered bounds plus a mode clamped into them. */
export function orderedTriple(min: number, mode: number, max: number): [number, number, number] {
	const [lo, hi] = orderedRange(min, max);
	return [lo, Math.min(hi, Math.max(lo, mode)), hi];
}

/** Default lower bound base·f₁ / base·f₂, whichever is smaller (sign-safe). */
export function lowerOf(base: number, f1: number, f2: number): number {
	return Math.min(base * f1, base * f2);
}

/** Default upper bound base·f₁ / base·f₂, whichever is larger (sign-safe). */
export function upperOf(base: number, f1: number, f2: number): number {
	return Math.max(base * f1, base * f2);
}
