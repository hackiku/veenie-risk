// src/distributions/discrete-uniform.ts
import type { DistributionDef, InputParams, Point, RngFn } from '../types';
import { orderedRange, lowerOf, upperOf } from './range';

// All functions accept bounds in either order.

/** Integer support [lo, hi] for real-valued bounds given in either order. */
function support(a: number, b: number): [number, number] {
	const [min, max] = orderedRange(a, b);
	return [Math.ceil(min), Math.floor(max)];
}

export function sampleDiscreteUniform(min: number, max: number, rng: RngFn): number {
	const [lo, hi] = support(min, max);
	if (lo > hi) return lo;
	return Math.floor(rng() * (hi - lo + 1)) + lo;
}

export function discreteUniformPMF(k: number, min: number, max: number): number {
	const [lo, hi] = support(min, max);
	const n = hi - lo + 1;
	if (n <= 0) return 0;
	return Number.isInteger(k) && k >= lo && k <= hi ? 1 / n : 0;
}

export function discreteUniformCDF(x: number, min: number, max: number): number {
	const [lo, hi] = support(min, max);
	const n = hi - lo + 1;
	if (n <= 0) return x >= lo ? 1 : 0;
	const k = Math.floor(x);
	if (k < lo) return 0;
	if (k >= hi) return 1;
	return (k - lo + 1) / n;
}

/** Standard right-continuous inverse: smallest k with CDF(k) ≥ p. */
export function discreteUniformICDF(p: number, min: number, max: number): number {
	const [lo, hi] = support(min, max);
	if (lo > hi) return lo;
	const n = hi - lo + 1;
	// j = ceil(p·n) can overshoot by one when p·n carries rounding error
	// (0.7·10 = 7.000000000000001); step back if the CDF already reaches p.
	let j = Math.max(1, Math.ceil(p * n));
	if (j > 1 && (j - 1) / n >= p) j--;
	return Math.min(hi, lo + j - 1);
}

export function discreteUniformCurvePoints(min: number, max: number): Point[] {
	const [lo, hi] = support(min, max);
	const n = hi - lo + 1;
	if (n <= 0) return [];
	const p = 1 / n;
	// Wide ranges: one flat block instead of 4 points per integer.
	if (n > 200) return [
		{ x: lo - 0.5, y: 0 }, { x: lo - 0.5, y: p }, { x: hi + 0.5, y: p }, { x: hi + 0.5, y: 0 },
	];
	const points: Point[] = [];
	for (let k = lo; k <= hi; k++) {
		points.push({ x: k - 0.4, y: 0 });
		points.push({ x: k - 0.4, y: p });
		points.push({ x: k + 0.4, y: p });
		points.push({ x: k + 0.4, y: 0 });
	}
	return points;
}

const defMin = (base: number) => Math.floor(lowerOf(base, 0.8, 1.2));
const defMax = (base: number) => Math.ceil(upperOf(base, 0.8, 1.2));
const bounds = (params: InputParams, base: number): [number, number] =>
	[params.min ?? defMin(base), params.max ?? defMax(base)];

export const discreteUniformDef: DistributionDef = {
	id: 'discrete-uniform',
	label: 'Discrete Uniform',
	tier: 'free',
	discrete: true,
	hint: 'Equal probability for each whole number in the range. Good for headcount, unit counts, or any integer quantity.',
	params: [
		{ key: 'min', label: 'Min', default: defMin, format: 'integer' },
		{ key: 'max', label: 'Max', default: defMax, format: 'integer' },
	],
	sample(params, base, rng) {
		return sampleDiscreteUniform(...bounds(params, base), rng);
	},
	pdf(x, params, base) {
		return discreteUniformPMF(Math.round(x), ...bounds(params, base));
	},
	cdf(x, params, base) {
		return discreteUniformCDF(x, ...bounds(params, base));
	},
	curve(params, base) {
		return discreteUniformCurvePoints(...bounds(params, base));
	},
	icdf(p, params, base) {
		return discreteUniformICDF(p, ...bounds(params, base));
	},
};
