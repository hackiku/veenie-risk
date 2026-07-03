// src/distributions/discrete-uniform.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleDiscreteUniform(min: number, max: number, rng: RngFn): number {
	const lo = Math.ceil(min);
	const hi = Math.floor(max);
	if (lo > hi) return lo;
	return Math.floor(rng() * (hi - lo + 1)) + lo;
}

export function discreteUniformPMF(k: number, min: number, max: number): number {
	const lo = Math.ceil(min);
	const hi = Math.floor(max);
	const n = hi - lo + 1;
	if (n <= 0) return 0;
	return Number.isInteger(k) && k >= lo && k <= hi ? 1 / n : 0;
}

export function discreteUniformCDF(x: number, min: number, max: number): number {
	const lo = Math.ceil(min);
	const hi = Math.floor(max);
	const n = hi - lo + 1;
	if (n <= 0) return x >= lo ? 1 : 0;
	const k = Math.floor(x);
	if (k < lo) return 0;
	if (k >= hi) return 1;
	return (k - lo + 1) / n;
}

export function discreteUniformCurvePoints(min: number, max: number): Point[] {
	const lo = Math.ceil(min);
	const hi = Math.floor(max);
	const n = hi - lo + 1;
	if (n <= 0) return [];
	const p = 1 / n;
	const points: Point[] = [];
	for (let k = lo; k <= hi; k++) {
		points.push({ x: k - 0.4, y: 0 });
		points.push({ x: k - 0.4, y: p });
		points.push({ x: k + 0.4, y: p });
		points.push({ x: k + 0.4, y: 0 });
	}
	return points;
}

export const discreteUniformDef: DistributionDef = {
	id: 'discrete-uniform',
	label: 'Discrete Uniform',
	tier: 'free',
	discrete: true,
	hint: 'Equal probability for each whole number in the range. Good for headcount, unit counts, or any integer quantity.',
	params: [
		{ key: 'min', label: 'Min', default: base => Math.floor(base * 0.8), format: 'integer' },
		{ key: 'max', label: 'Max', default: base => Math.ceil(base * 1.2), format: 'integer' },
	],
	sample(params, base, rng) {
		return sampleDiscreteUniform(params.min ?? Math.floor(base * 0.8), params.max ?? Math.ceil(base * 1.2), rng);
	},
	pdf(x, params, base) {
		return discreteUniformPMF(Math.round(x), params.min ?? Math.floor(base * 0.8), params.max ?? Math.ceil(base * 1.2));
	},
	cdf(x, params, base) {
		return discreteUniformCDF(x, params.min ?? Math.floor(base * 0.8), params.max ?? Math.ceil(base * 1.2));
	},
	curve(params, base) {
		return discreteUniformCurvePoints(params.min ?? Math.floor(base * 0.8), params.max ?? Math.ceil(base * 1.2));
	},
	// Standard right-continuous inverse: smallest k with CDF(k) >= p
	icdf(p, params, base) {
		const lo = Math.ceil(params.min ?? Math.floor(base * 0.8));
		const hi = Math.floor(params.max ?? Math.ceil(base * 1.2));
		if (lo > hi) return lo;
		const n = hi - lo + 1;
		const k = lo + Math.max(0, Math.ceil(p * n) - 1);
		return Math.min(hi, Math.max(lo, k));
	},
};
