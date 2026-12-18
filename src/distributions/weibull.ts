// src/distributions/weibull.ts
// Weibull distribution — reliability engineering's workhorse. Shape k < 1:
// infant mortality; k = 1: exponential; k > 1: wear-out failures.
// Scale is derived so that mean = base:  scale = base / Γ(1 + 1/k).
import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma } from '../math/special';

export function weibullScaleForMean(mean: number, shape: number): number {
	return mean / Math.exp(logGamma(1 + 1 / shape));
}

export function sampleWeibull(shape: number, scale: number, rng: RngFn): number {
	if (shape <= 0 || scale <= 0) return 0;
	return scale * Math.pow(-Math.log1p(-rng()), 1 / shape);
}

export function weibullPDF(x: number, shape: number, scale: number): number {
	if (shape <= 0 || scale <= 0 || x < 0) return 0;
	if (x === 0) return shape < 1 ? Infinity : shape === 1 ? 1 / scale : 0;
	const t = x / scale;
	// log space: t^(k−1) alone overflows for large k
	return Math.exp(Math.log(shape / scale) + (shape - 1) * Math.log(t) - Math.pow(t, shape));
}

export function weibullCDF(x: number, shape: number, scale: number): number {
	if (shape <= 0 || scale <= 0) return x >= 0 ? 1 : 0;
	if (x <= 0) return 0;
	return -Math.expm1(-Math.pow(x / scale, shape));
}

export function weibullICDF(p: number, shape: number, scale: number): number {
	if (shape <= 0 || scale <= 0 || p <= 0) return 0;
	if (p >= 1) return Infinity;
	return scale * Math.pow(-Math.log1p(-p), 1 / shape);
}

export function weibullMoments(shape: number, scale: number) {
	const g1 = Math.exp(logGamma(1 + 1 / shape));
	const g2 = Math.exp(logGamma(1 + 2 / shape));
	const mean = scale * g1;
	const variance = scale * scale * (g2 - g1 * g1);
	return { mean, stdDev: Math.sqrt(Math.max(0, variance)) };
}

export function weibullCurvePoints(shape: number, scale: number, n = 60): Point[] {
	const { mean, stdDev } = weibullMoments(shape, scale);
	const hi = mean + 4 * stdDev;
	const lo = hi * 0.001;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: weibullPDF(x, shape, scale) };
	});
}

/** Below ~0.05, Γ(1 + 1/k) overflows the mean anchor; clamp. */
const MIN_SHAPE = 0.05;

export const weibullDef: DistributionDef = {
	id: 'weibull',
	label: 'Weibull',
	tier: 'pro',
	hint: 'Reliability & lifetimes. Shape < 1 = early failures, > 1 = wear-out. Mean anchored to the base value.',
	params: [
		{ key: 'shape', label: 'Shape (k)', hint: '<1 early failures · 1 = exponential · >1 wear-out', default: () => 2, min: 0.1, max: 20, step: 0.1, format: 'absolute' },
	],
	sample(params, base, rng) {
		if (base <= 0) return 0;
		const k = Math.max(MIN_SHAPE, params.shape ?? 2);
		return sampleWeibull(k, weibullScaleForMean(base, k), rng);
	},
	pdf(x, params, base) {
		if (base <= 0) return 0;
		const k = Math.max(MIN_SHAPE, params.shape ?? 2);
		return weibullPDF(x, k, weibullScaleForMean(base, k));
	},
	cdf(x, params, base) {
		if (base <= 0) return x >= 0 ? 1 : 0;
		const k = Math.max(MIN_SHAPE, params.shape ?? 2);
		return weibullCDF(x, k, weibullScaleForMean(base, k));
	},
	curve(params, base) {
		if (base <= 0) return [];
		const k = Math.max(MIN_SHAPE, params.shape ?? 2);
		return weibullCurvePoints(k, weibullScaleForMean(base, k));
	},
	icdf(p, params, base) {
		if (base <= 0) return 0;
		const k = Math.max(MIN_SHAPE, params.shape ?? 2);
		return weibullICDF(p, k, weibullScaleForMean(base, k));
	},
};
