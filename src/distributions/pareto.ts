// src/distributions/pareto.ts
// Pareto (Type I) — power-law tails: wealth, insurance catastrophes, city
// sizes, file sizes. Scale x_m derived so that mean = base (requires α > 1):
//   x_m = base · (α − 1) / α
// NOTE: variance is infinite for α ≤ 2, mean infinite for α ≤ 1.
import type { DistributionDef, Point, RngFn } from '../types';

/** Smallest α accepted by the base-anchored def (mean is infinite at α ≤ 1). */
const MIN_ALPHA = 1.0001;
const tailAlpha = (alpha: number | undefined) => Math.max(MIN_ALPHA, alpha ?? 3);

export function paretoXmForMean(mean: number, alpha: number): number {
	const a = Math.max(MIN_ALPHA, alpha);
	return mean * (a - 1) / a;
}

export function sampleParetoRaw(xm: number, alpha: number, rng: RngFn): number {
	return xm * Math.pow(1 - rng(), -1 / alpha);
}

export function paretoPDF(x: number, xm: number, alpha: number): number {
	if (x < xm || xm <= 0 || alpha <= 0) return 0;
	return (alpha / x) * Math.pow(xm / x, alpha); // ratio form: no overflow at large α
}

export function paretoCDF(x: number, xm: number, alpha: number): number {
	if (x <= xm) return 0;
	return 1 - Math.pow(xm / x, alpha);
}

export function paretoICDF(p: number, xm: number, alpha: number): number {
	if (p <= 0) return xm;
	if (p >= 1) return Infinity;
	return xm * Math.pow(1 - p, -1 / alpha);
}

export function paretoCurvePoints(xm: number, alpha: number, n = 60): Point[] {
	const hi = paretoICDF(0.99, xm, alpha);
	return Array.from({ length: n }, (_, i) => {
		const x = xm + (i / (n - 1)) * (hi - xm);
		return { x, y: paretoPDF(x, xm, alpha) };
	});
}

export const paretoDef: DistributionDef = {
	id: 'pareto',
	label: 'Pareto',
	tier: 'pro',
	discrete: false,
	hint: 'Power-law tail — 80/20 phenomena, catastrophic losses, whale customers. Heavier tail than Log-Normal.',
	params: [
		{ key: 'alpha', label: 'Tail (α)', hint: 'Lower α = fatter tail. Variance infinite below 2.', default: () => 3, min: 1.1, max: 20, step: 0.1, format: 'absolute' },
	],
	sample(params, base, rng) {
		if (base <= 0) return 0;
		const a = tailAlpha(params.alpha);
		return sampleParetoRaw(paretoXmForMean(base, a), a, rng);
	},
	pdf(x, params, base) {
		if (base <= 0) return 0;
		const a = tailAlpha(params.alpha);
		return paretoPDF(x, paretoXmForMean(base, a), a);
	},
	cdf(x, params, base) {
		if (base <= 0) return x >= 0 ? 1 : 0;
		const a = tailAlpha(params.alpha);
		return paretoCDF(x, paretoXmForMean(base, a), a);
	},
	curve(params, base) {
		if (base <= 0) return [];
		const a = tailAlpha(params.alpha);
		return paretoCurvePoints(paretoXmForMean(base, a), a);
	},
	icdf(p, params, base) {
		if (base <= 0) return 0;
		const a = tailAlpha(params.alpha);
		return paretoICDF(p, paretoXmForMean(base, a), a);
	},
};
