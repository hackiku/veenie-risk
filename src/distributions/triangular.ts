// src/distributions/triangular.ts
import type { DistributionDef, InputParams, Point, RngFn } from '../types';
import { orderedTriple, lowerOf, upperOf } from './range';

// All functions accept bounds in either order and clamp the mode into them.

export function sampleTriangular(a: number, m: number, b: number, rng: RngFn): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return mode;
	const range = max - min;
	const fc = (mode - min) / range;
	const u = rng();
	return u < fc
		? min + Math.sqrt(u * range * (mode - min))
		: max - Math.sqrt((1 - u) * range * (max - mode));
}

export function triangularPDF(x: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (x < min || x > max) return 0;
	const range = max - min;
	if (range === 0) return 0;
	if (x < mode) return (2 * (x - min)) / (range * (mode - min));
	if (x === mode) return 2 / range;
	return (2 * (max - x)) / (range * (max - mode));
}

export function triangularCDF(x: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return x >= mode ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	const range = max - min;
	if (x <= mode) {
		const d = mode - min;
		return (x - min) ** 2 / (range * d); // d > 0 here: x > min and x ≤ mode
	}
	const d = max - mode;
	return d === 0 ? 1 : 1 - (max - x) ** 2 / (range * d);
}

export function triangularICDF(p: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return mode;
	const F = (mode - min) / (max - min);
	if (p < F) return min + Math.sqrt(p * (max - min) * (mode - min));
	return max - Math.sqrt((1 - p) * (max - min) * (max - mode));
}

export function triangularCurvePoints(a: number, m: number, b: number): Point[] {
	const [min, mode, max] = orderedTriple(a, m, b);
	return [
		{ x: min, y: 0 },
		{ x: mode, y: triangularPDF(mode, min, mode, max) },
		{ x: max, y: 0 },
	];
}

function triple(params: InputParams, base: number): [number, number, number] {
	return orderedTriple(
		params.min ?? lowerOf(base, 0.7, 1.3),
		params.mode ?? base,
		params.max ?? upperOf(base, 0.7, 1.3)
	);
}

export const triangularDef: DistributionDef = {
	id: 'triangular',
	label: 'Triangular',
	tier: 'free',
	hint: 'Set min / likely / max. Great for project estimates and ranges you can reason about.',
	params: [
		{ key: 'min', label: 'Min', hint: 'Pessimistic lower bound', default: base => lowerOf(base, 0.7, 1.3), format: 'absolute' },
		{ key: 'mode', label: 'Likely', hint: 'Most probable value', default: base => base, format: 'absolute' },
		{ key: 'max', label: 'Max', hint: 'Optimistic upper bound', default: base => upperOf(base, 0.7, 1.3), format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleTriangular(...triple(params, base), rng);
	},
	pdf(x, params, base) {
		return triangularPDF(x, ...triple(params, base));
	},
	cdf(x, params, base) {
		return triangularCDF(x, ...triple(params, base));
	},
	curve(params, base) {
		return triangularCurvePoints(...triple(params, base));
	},
	icdf(p, params, base) {
		return triangularICDF(p, ...triple(params, base));
	},
};
