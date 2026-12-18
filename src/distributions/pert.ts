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

import type { DistributionDef, InputParams, Point, RngFn } from '../types';
import { orderedTriple, lowerOf, upperOf } from './range';
import { logGamma } from '../math/special';
import { betaICDF, betaCDF, sampleBeta } from './beta';

// All functions accept bounds in either order and clamp the mode into them.

export function pertParams(a: number, m: number, b: number) {
	const [min, mode, max] = orderedTriple(a, m, b);
	const range = max - min;
	if (range <= 0) return { alpha: 2, beta: 2, mu: mode };
	const mu = (min + 4 * mode + max) / 6;
	const alpha = 6 * (mu - min) / range;
	const beta = 6 * (max - mu) / range;
	return { alpha: Math.max(0.001, alpha), beta: Math.max(0.001, beta), mu };
}

export function samplePert(a: number, m: number, b: number, rng: RngFn): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return mode;
	const { alpha, beta } = pertParams(min, mode, max);
	return min + sampleBeta(alpha, beta, rng) * (max - min);
}

export function pertPDF(x: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (x <= min || x >= max) return 0;
	const range = max - min;
	const { alpha, beta } = pertParams(min, mode, max);
	const t = (x - min) / range;
	const lnB = logGamma(alpha) + logGamma(beta) - logGamma(alpha + beta);
	return Math.exp((alpha - 1) * Math.log(t) + (beta - 1) * Math.log(1 - t) - lnB) / range;
}

export function pertCDF(x: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return x >= mode ? 1 : 0;
	if (x <= min) return 0;
	if (x >= max) return 1;
	const { alpha, beta } = pertParams(min, mode, max);
	return betaCDF((x - min) / (max - min), alpha, beta);
}

export function pertICDF(p: number, a: number, m: number, b: number): number {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return mode;
	const { alpha, beta } = pertParams(min, mode, max);
	return min + betaICDF(p, alpha, beta) * (max - min);
}

export function pertCurvePoints(a: number, m: number, b: number, n = 60): Point[] {
	const [min, mode, max] = orderedTriple(a, m, b);
	if (min >= max) return [{ x: mode, y: 1 }];
	const lo = min + (max - min) * 0.001;
	const hi = max - (max - min) * 0.001;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: pertPDF(x, min, mode, max) };
	});
}

function triple(params: InputParams, base: number): [number, number, number] {
	return orderedTriple(
		params.min ?? lowerOf(base, 0.6, 1.4),
		params.mode ?? base,
		params.max ?? upperOf(base, 0.6, 1.4)
	);
}

export const pertDef: DistributionDef = {
	id: 'pert',
	label: 'PERT',
	tier: 'pro',
	hint: 'Smoother than triangular. Weights the likely value 4× — ideal for project timelines and cost estimates.',
	params: [
		{ key: 'min', label: 'Min', default: base => lowerOf(base, 0.6, 1.4), format: 'absolute' },
		{ key: 'mode', label: 'Likely', default: base => base, format: 'absolute' },
		{ key: 'max', label: 'Max', default: base => upperOf(base, 0.6, 1.4), format: 'absolute' },
	],
	sample(params, base, rng) {
		return samplePert(...triple(params, base), rng);
	},
	pdf(x, params, base) {
		return pertPDF(x, ...triple(params, base));
	},
	cdf(x, params, base) {
		return pertCDF(x, ...triple(params, base));
	},
	curve(params, base) {
		return pertCurvePoints(...triple(params, base));
	},
	icdf(p, params, base) {
		return pertICDF(p, ...triple(params, base));
	},
};
