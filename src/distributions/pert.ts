// engine/src/distributions/pert.ts
//
// PERT (Program Evaluation and Review Technique) distribution.
// A Beta distribution shaped by min/likely/max — smoother than triangular,
// more realistic for project estimation. The "likely" value is weighted 4x.
//
// Shape parameters:
//   μ  = (min + 4·mode + max) / 6   (weighted mean)
//   α  = 6 · (μ - min) / (max - min)
//   β  = 6 · (max - μ) / (max - min)
//
// Sampling via Wilson-Hilferty (Beta from two Gammas via rejection sampling).


import type { DistributionDef, Point, RngFn } from '../types';
import { betaICDF, sampleBeta } from './beta';

function pertParams(min: number, mode: number, max: number) {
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

function logGamma(z: number): number {
	const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
	let x = z, y = z, tmp = x + 5.5;
	tmp -= (x + 0.5) * Math.log(tmp);
	let ser = 1.000000000190015;
	for (const cv of c) { y++; ser += cv / y; }
	return -tmp + Math.log(2.5066282746310005 * ser / x);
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
	curve(params, base) {
		return pertCurvePoints(params.min ?? base * 0.6, params.mode ?? base, params.max ?? base * 1.4);
	},
	// NEW: ICDF leverages Beta ICDF, scaling it back up to the min/max range
	icdf(p, params, base) {
		const min = params.min ?? base * 0.6;
		const mode = params.mode ?? base;
		const max = params.max ?? base * 1.4;
		if (min >= max) return mode;

		const { alpha, beta } = pertParams(min, mode, max);
		const betaVal = betaICDF(p, alpha, beta);
		return min + betaVal * (max - min);
	}
};