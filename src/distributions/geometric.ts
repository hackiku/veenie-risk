// src/distributions/geometric.ts
// Geometric — number of trials UNTIL (and including) the first success.
// Support {1, 2, 3, ...}, mean = 1/p. "How many pitches until a close?"
import type { DistributionDef, Point, RngFn } from '../types';

function clampP(v: number): number {
	return Math.max(0.001, Math.min(0.999, v));
}

export function geometricPMF(k: number, p: number): number {
	if (!Number.isInteger(k) || k < 1) return 0;
	return p * Math.pow(1 - p, k - 1);
}

export function geometricCDF(x: number, p: number): number {
	const k = Math.floor(x);
	if (k < 1) return 0;
	return -Math.expm1(k * Math.log1p(-p));
}

/** Closed-form quantile: smallest k ≥ 1 with 1 − (1−p)^k ≥ u. */
export function geometricICDF(u: number, p: number): number {
	if (u <= 0) return 1;
	if (u >= 1) return Infinity;
	let k = Math.max(1, Math.ceil(Math.log1p(-u) / Math.log1p(-p)));
	// The log ratio can land a hair off an integer at the CDF jump points;
	// nudge k so it is exactly the smallest k with CDF(k) ≥ u.
	while (k > 1 && geometricCDF(k - 1, p) >= u) k--;
	while (geometricCDF(k, p) < u) k++;
	return k;
}

export function sampleGeometric(p: number, rng: RngFn): number {
	return geometricICDF(rng(), p);
}

export function geometricCurvePoints(p: number): Point[] {
	const kMax = Math.min(200, Math.ceil(geometricICDF(0.995, p)));
	return Array.from({ length: kMax }, (_, i) => ({ x: i + 1, y: geometricPMF(i + 1, p) }));
}

export const geometricDef: DistributionDef = {
	id: 'geometric',
	label: 'Geometric',
	tier: 'pro',
	discrete: true,
	hint: 'Trials until first success. Pitches until a close, attempts until a hit. Mean = 1/p.',
	params: [
		{ key: 'p', label: 'Probability', hint: 'Success chance per trial. Default targets mean ≈ base.', default: base => clampP(base > 1 ? 1 / base : base), min: 0.001, max: 0.999, step: 0.001, format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleGeometric(clampP(params.p ?? (base > 1 ? 1 / base : base)), rng);
	},
	pdf(x, params, base) {
		return geometricPMF(Math.round(x), clampP(params.p ?? (base > 1 ? 1 / base : base)));
	},
	cdf(x, params, base) {
		return geometricCDF(x, clampP(params.p ?? (base > 1 ? 1 / base : base)));
	},
	curve(params, base) {
		return geometricCurvePoints(clampP(params.p ?? (base > 1 ? 1 / base : base)));
	},
	icdf(u, params, base) {
		return geometricICDF(u, clampP(params.p ?? (base > 1 ? 1 / base : base)));
	},
};
