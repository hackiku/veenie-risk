// src/distributions/triangular.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleTriangular(min: number, mode: number, max: number, rng: RngFn): number {
	if (min >= max) return mode;
	const range = max - min;
	const fc = (mode - min) / range;
	const u = rng();
	return u < fc
		? min + Math.sqrt(u * range * (mode - min))
		: max - Math.sqrt((1 - u) * range * (max - mode));
}

export function triangularPDF(x: number, min: number, mode: number, max: number): number {
	if (x < min || x > max) return 0;
	const range = max - min;
	if (range === 0) return 0;
	if (x < mode) return (2 * (x - min)) / (range * (mode - min));
	if (x === mode) return 2 / range;
	return (2 * (max - x)) / (range * (max - mode));
}

export function triangularCDF(x: number, min: number, mode: number, max: number): number {
	if (min >= max) return x >= mode ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	const range = max - min;
	if (x <= mode) {
		const d = mode - min;
		return d === 0 ? (x - min) ** 2 / (range * 1e-12) : (x - min) ** 2 / (range * d);
	}
	const d = max - mode;
	return d === 0 ? 1 : 1 - (max - x) ** 2 / (range * d);
}

export function triangularICDF(p: number, min: number, mode: number, max: number): number {
	if (min >= max) return mode;
	const F = (mode - min) / (max - min);
	if (p < F) return min + Math.sqrt(p * (max - min) * (mode - min));
	return max - Math.sqrt((1 - p) * (max - min) * (max - mode));
}

export function triangularCurvePoints(min: number, mode: number, max: number): Point[] {
	return [
		{ x: min, y: 0 },
		{ x: mode, y: triangularPDF(mode, min, mode, max) },
		{ x: max, y: 0 },
	];
}

export const triangularDef: DistributionDef = {
	id: 'triangular',
	label: 'Triangular',
	tier: 'free',
	hint: 'Set min / likely / max. Great for project estimates and ranges you can reason about.',
	params: [
		{ key: 'min', label: 'Min', hint: 'Pessimistic lower bound', default: base => base * 0.7, format: 'absolute' },
		{ key: 'mode', label: 'Likely', hint: 'Most probable value', default: base => base, format: 'absolute' },
		{ key: 'max', label: 'Max', hint: 'Optimistic upper bound', default: base => base * 1.3, format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleTriangular(params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3, rng);
	},
	pdf(x, params, base) {
		return triangularPDF(x, params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
	cdf(x, params, base) {
		return triangularCDF(x, params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
	curve(params, base) {
		return triangularCurvePoints(params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
	icdf(p, params, base) {
		return triangularICDF(p, params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
};
