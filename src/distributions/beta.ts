// src/distributions/beta.ts
import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma, regularizedIncompleteBeta, inverseCDFBisect } from '../math/special';
import { sampleGamma } from './gamma';

export function sampleBeta(alpha: number, beta: number, rng: RngFn): number {
	if (alpha <= 0 || beta <= 0) return alpha / (alpha + beta);
	const g1 = sampleGamma(alpha, rng);
	const g2 = sampleGamma(beta, rng);
	return g1 / (g1 + g2);
}

function toAlphaBeta(center: number, concentration: number) {
	const mu = Math.max(0.001, Math.min(0.999, center));
	const k = Math.max(2.01, concentration);
	return { alpha: mu * k, beta: (1 - mu) * k };
}

export function betaPDF(x: number, alpha: number, beta: number): number {
	if (x <= 0 || x >= 1) return 0;
	const lnB = logGamma(alpha) + logGamma(beta) - logGamma(alpha + beta);
	return Math.exp((alpha - 1) * Math.log(x) + (beta - 1) * Math.log(1 - x) - lnB);
}

/** Beta CDF — regularized incomplete beta I_x(a,b). Signature kept from v0.1. */
export function betaCDF(x: number, a: number, b: number): number {
	return regularizedIncompleteBeta(a, b, x);
}

/** Beta quantile via bisection — converges below double precision in ≤100 iters. */
export function betaICDF(p: number, a: number, b: number): number {
	if (p <= 0) return 0;
	if (p >= 1) return 1;
	return inverseCDFBisect(x => regularizedIncompleteBeta(a, b, x), p, 0, 1);
}

export function betaCurvePoints(alpha: number, beta: number, n = 60): Point[] {
	return Array.from({ length: n }, (_, i) => {
		const x = 0.001 + (i / (n - 1)) * 0.998;
		return { x, y: betaPDF(x, alpha, beta) };
	});
}

export const betaDef: DistributionDef = {
	id: 'beta', label: 'Beta', tier: 'pro',
	hint: 'Bounded 0–1. Perfect for conversion rates, market share, win probability.',
	params: [
		{ key: 'center', label: 'Center', default: base => Math.max(0.01, Math.min(0.99, base)), min: 0.01, max: 0.99, step: 0.01, format: 'absolute' },
		{ key: 'concentration', label: 'Confidence', default: () => 10, min: 2.01, max: 200, step: 1, format: 'absolute' },
	],
	sample(params, base, rng) {
		const { alpha, beta } = toAlphaBeta(params.center ?? Math.max(0.01, Math.min(0.99, base)), params.concentration ?? 10);
		return sampleBeta(alpha, beta, rng);
	},
	pdf(x, params, base) {
		const { alpha, beta } = toAlphaBeta(params.center ?? Math.max(0.01, Math.min(0.99, base)), params.concentration ?? 10);
		return betaPDF(x, alpha, beta);
	},
	cdf(x, params, base) {
		const { alpha, beta } = toAlphaBeta(params.center ?? Math.max(0.01, Math.min(0.99, base)), params.concentration ?? 10);
		return betaCDF(x, alpha, beta);
	},
	curve(params, base) {
		const { alpha, beta } = toAlphaBeta(params.center ?? Math.max(0.01, Math.min(0.99, base)), params.concentration ?? 10);
		return betaCurvePoints(alpha, beta);
	},
	icdf(p, params, base) {
		const { alpha, beta } = toAlphaBeta(params.center ?? Math.max(0.01, Math.min(0.99, base)), params.concentration ?? 10);
		return betaICDF(p, alpha, beta);
	},
};
