// src/distributions/negative-binomial.ts
// Negative Binomial — number of FAILURES before the r-th success.
// The go-to for overdispersed counts (variance > mean, unlike Poisson):
// claims counts, support tickets with bursts, purchases per customer.
// Sampled exactly as a Gamma–Poisson mixture.
import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma, regularizedIncompleteBeta, discreteICDFSearch } from '../math/special';
import { sampleGamma } from './gamma';
import { samplePoisson } from './poisson';

function clampP(v: number): number {
	return Math.max(0.001, Math.min(0.999, v));
}

export function negBinomialPMF(k: number, r: number, p: number): number {
	if (!Number.isInteger(k) || k < 0) return 0;
	return Math.exp(
		logGamma(k + r) - logGamma(k + 1) - logGamma(r) + r * Math.log(p) + k * Math.log(1 - p)
	);
}

/** Exact CDF via the incomplete beta identity: P(X ≤ k) = I_p(r, k+1). */
export function negBinomialCDF(x: number, r: number, p: number): number {
	const k = Math.floor(x);
	if (k < 0) return 0;
	return regularizedIncompleteBeta(r, k + 1, p);
}

export function negBinomialICDF(prob: number, r: number, p: number): number {
	if (prob <= 0) return 0;
	if (prob >= 1) return Infinity;
	const mean = (r * (1 - p)) / p;
	const sd = Math.sqrt(r * (1 - p)) / p;
	const hi = Math.ceil(mean + 12 * sd + 20);
	return discreteICDFSearch(k => negBinomialCDF(k, r, p), prob, 0, hi);
}

/** Exact sampling via Gamma–Poisson mixture: λ ~ Gamma(r, (1−p)/p), X ~ Poisson(λ). */
export function sampleNegBinomial(r: number, p: number, rng: RngFn): number {
	const lambda = sampleGamma(r, rng) * ((1 - p) / p);
	return samplePoisson(lambda, rng);
}

export function negBinomialCurvePoints(r: number, p: number): Point[] {
	const kMax = Math.min(500, negBinomialICDF(0.995, r, p) + 1);
	return Array.from({ length: kMax + 1 }, (_, k) => ({ x: k, y: negBinomialPMF(k, r, p) }));
}

/** r must be > 0; tiny values are clamped rather than producing NaN. */
const MIN_R = 1e-3;

export const negBinomialDef: DistributionDef = {
	id: 'negative-binomial',
	label: 'Neg. Binomial',
	tier: 'pro',
	discrete: true,
	hint: 'Overdispersed counts — variance bigger than the mean. Bursty tickets, claims, purchases per customer.',
	params: [
		{ key: 'r', label: 'Successes (r)', hint: 'Higher r = closer to Poisson', default: () => 5, min: 0.1, step: 0.5, format: 'absolute' },
		{ key: 'p', label: 'Probability', hint: 'Default targets mean ≈ base: p = r/(r+base)', default: base => clampP(5 / (5 + Math.max(0, base))), min: 0.001, max: 0.999, step: 0.001, format: 'absolute' },
	],
	sample(params, base, rng) {
		const r = Math.max(MIN_R, params.r ?? 5);
		return sampleNegBinomial(r, clampP(params.p ?? r / (r + Math.max(0, base))), rng);
	},
	pdf(x, params, base) {
		const r = Math.max(MIN_R, params.r ?? 5);
		return negBinomialPMF(Math.round(x), r, clampP(params.p ?? r / (r + Math.max(0, base))));
	},
	cdf(x, params, base) {
		const r = Math.max(MIN_R, params.r ?? 5);
		return negBinomialCDF(x, r, clampP(params.p ?? r / (r + Math.max(0, base))));
	},
	curve(params, base) {
		const r = Math.max(MIN_R, params.r ?? 5);
		return negBinomialCurvePoints(r, clampP(params.p ?? r / (r + Math.max(0, base))));
	},
	icdf(prob, params, base) {
		const r = Math.max(MIN_R, params.r ?? 5);
		return negBinomialICDF(prob, r, clampP(params.p ?? r / (r + Math.max(0, base))));
	},
};
