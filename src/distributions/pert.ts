// src/distributions/pert.ts
//
// PERT (Program Evaluation and Review Technique) distribution.
// A Beta distribution shaped by min/likely/max — smoother than triangular,
// more realistic for project estimation. The "likely" value is weighted 4x.
//
// Shape parameters:
//   μ  = (min + 4·mode + max) / 6   (weighted mean)
//   α  = 6 · (μ - min) / (max - min)
//   β  = 6 · (max - μ) / (max - min)

import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma } from '../math/special';
import { betaICDF, betaCDF, sampleBeta } from './beta';

export function pertParams(min: number, mode: number, max: number) {
	const range = max - min;
	if (range <= 0) return { alpha: 2, beta: 2, mu: mode };
	const mu = (min + 4 * mode + max) / 6;
	const alpha = 6 * (mu - min) / range;
	const beta = 6 * (max - mu) / range;
	return { alpha: Math.max(0.001, alpha), beta: Math.max(0.001, beta), mu };
}

export function samplePert(min: number, mode: number, max: number, rng: RngFn): number {
	if (min >= max) return mode;
	const { alpha, beta } = pertParams(min, mode, max);
	return min + sampleBeta(alpha, beta, rng) * (max - min);
}

export function pertPDF(x: number, min: number, mode: number, max: number): number {
	if (x <= min || x >= max) return 0;
	const range = max - min;
	const { alpha, beta } = pertParams(min, mode, max);
	const t = (x - min) / range;
	const lnB = logGamma(alpha) + logGamma(beta) - logGamma(alpha + beta);
	return Math.exp((alpha - 1) * Math.log(t) + (beta - 1) * Math.log(1 - t) - lnB) / range;
}

export function pertCDF(x: number, min: number, mode: number, max: number): number {
	if (min >= max) return x >= mode ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	const { alpha, beta } = pertParams(min, mode, max);
	return betaCDF((x - min) / (max - min), alpha, beta);
}

export function pertICDF(p: number, min: number, mode: number, max: number): number {
	if (min >= max) return mode;
	const { alpha, beta } = pertParams(min, mode, max);
	return min + betaICDF(p, alpha, beta) * (max - min);
}

export function pertCurvePoints(min: number, mode: number, max: number, n = 60): Point[] {
	if (min >= max) return [{ x: mode, y: 1 }];
	const lo = min + (max - min) * 0.001;
	const hi = max - (max - min) * 0.001;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: pertPDF(x, min, mode, max) };
	});
}

export const pertDef: DistributionDef = {
	id: 'pert',
	label: 'PERT',
	tier: 'pro',
	hint: 'Smoother than triangular. Weights the likely value 4× — ideal for project timelines and cost estimates.',
	params: [
		{ key: 'min', label: 'Min', default: base => base * 0.6, format: 'absolute' },
		{ key: 'mode', label: 'Likely', default: base => base, format: 'absolute' },
		{ key: 'max', label: 'Max', default: base => base * 1.4, format: 'absolute' },
	],
	sample(params, base, rng) {
		return samplePert(params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4, rng);
	},
	pdf(x, params, base) {
		return pertPDF(x, params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4);
	},
	cdf(x, params, base) {
		return pertCDF(x, params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4);
	},
	curve(params, base) {
		return pertCurvePoints(params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4);
	},
	icdf(p, params, base) {
		return pertICDF(p, params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4);
	},
};
