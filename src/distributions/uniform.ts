// src/distributions/uniform.ts
import type { DistributionDef, InputParams, Point, RngFn } from '../types';
import { orderedRange, lowerOf, upperOf } from './range';

export function sampleUniform(a: number, b: number, rng: RngFn): number {
	const [min, max] = orderedRange(a, b);
	return min + rng() * (max - min);
}

export function uniformPDF(x: number, a: number, b: number): number {
	const [min, max] = orderedRange(a, b);
	if (max <= min) return 0;
	return (x >= min && x <= max) ? 1 / (max - min) : 0;
}

export function uniformCDF(x: number, a: number, b: number): number {
	const [min, max] = orderedRange(a, b);
	if (max <= min) return x >= min ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	return (x - min) / (max - min);
}

/** Uniform quantile; bounds may be given in either order. */
export function uniformICDF(p: number, a: number, b: number): number {
	const [min, max] = orderedRange(a, b);
	return min + p * (max - min);
}

export function uniformCurvePoints(a: number, b: number): Point[] {
	const [min, max] = orderedRange(a, b);
	const h = uniformPDF(min, min, max);
	const pad = (max - min) * 0.05;
	return [
		{ x: min - pad, y: 0 },
		{ x: min, y: 0 },
		{ x: min, y: h },
		{ x: max, y: h },
		{ x: max, y: 0 },
		{ x: max + pad, y: 0 },
	];
}

function bounds(params: InputParams, base: number): [number, number] {
	return orderedRange(params.min ?? lowerOf(base, 0.8, 1.2), params.max ?? upperOf(base, 0.8, 1.2));
}

export const uniformDef: DistributionDef = {
	id: 'uniform',
	label: 'Uniform',
	tier: 'free',
	hint: 'Equal probability across a range. Good for total unknowns and regulatory ranges.',
	params: [
		{ key: 'min', label: 'Min', hint: 'Lower bound (inclusive)', default: base => lowerOf(base, 0.8, 1.2), format: 'absolute' },
		{ key: 'max', label: 'Max', hint: 'Upper bound (inclusive)', default: base => upperOf(base, 0.8, 1.2), format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleUniform(...bounds(params, base), rng);
	},
	pdf(x, params, base) {
		return uniformPDF(x, ...bounds(params, base));
	},
	cdf(x, params, base) {
		return uniformCDF(x, ...bounds(params, base));
	},
	curve(params, base) {
		return uniformCurvePoints(...bounds(params, base));
	},
	icdf(p, params, base) {
		return uniformICDF(p, ...bounds(params, base));
	},
};
