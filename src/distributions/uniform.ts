// src/distributions/uniform.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleUniform(min: number, max: number, rng: RngFn): number {
	return min + rng() * (max - min);
}

export function uniformPDF(x: number, min: number, max: number): number {
	if (max <= min) return 0;
	return (x >= min && x <= max) ? 1 / (max - min) : 0;
}

export function uniformCDF(x: number, min: number, max: number): number {
	if (max <= min) return x >= min ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	return (x - min) / (max - min);
}

export function uniformCurvePoints(min: number, max: number): Point[] {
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

export const uniformDef: DistributionDef = {
	id: 'uniform',
	label: 'Uniform',
	tier: 'free',
	hint: 'Equal probability across a range. Good for total unknowns and regulatory ranges.',
	params: [
		{ key: 'min', label: 'Min', hint: 'Lower bound (inclusive)', default: base => base * 0.8, format: 'absolute' },
		{ key: 'max', label: 'Max', hint: 'Upper bound (inclusive)', default: base => base * 1.2, format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleUniform(params.min ?? base * 0.8, params.max ?? base * 1.2, rng);
	},
	pdf(x, params, base) {
		return uniformPDF(x, params.min ?? base * 0.8, params.max ?? base * 1.2);
	},
	cdf(x, params, base) {
		return uniformCDF(x, params.min ?? base * 0.8, params.max ?? base * 1.2);
	},
	curve(params, base) {
		return uniformCurvePoints(params.min ?? base * 0.8, params.max ?? base * 1.2);
	},
	icdf(p, params, base) {
		const min = params.min ?? base * 0.8;
		const max = params.max ?? base * 1.2;
		return min + p * (max - min);
	},
};
