// engine/src/distributions/triangular.ts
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
		{
			key: 'min',
			label: 'Min',
			hint: 'Pessimistic lower bound',
			default: base => base * 0.7,
			format: 'absolute',
		},
		{
			key: 'mode',
			label: 'Likely',
			hint: 'Most probable value',
			default: base => base,
			format: 'absolute',
		},
		{
			key: 'max',
			label: 'Max',
			hint: 'Optimistic upper bound',
			default: base => base * 1.3,
			format: 'absolute',
		},
	],
	sample(params, base, rng) {
		const min = params.min ?? base * 0.7;
		const mode = params.mode ?? base;
		const max = params.max ?? base * 1.3;
		return sampleTriangular(min, mode, max, rng);
	},
	pdf(x, params, base) {
		return triangularPDF(x, params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
	curve(params, base) {
		return triangularCurvePoints(params.min ?? base * 0.7, params.mode ?? base, params.max ?? base * 1.3);
	},
	icdf(p, params, base) {
		const min = params.min ?? base * 0.7;
		const mode = params.mode ?? base;
		const max = params.max ?? base * 1.3;
		if (min >= max) return mode;

		const F = (mode - min) / (max - min);
		if (p < F) {
			return min + Math.sqrt(p * (max - min) * (mode - min));
		} else {
			return max - Math.sqrt((1 - p) * (max - min) * (max - mode));
		}
	},
};