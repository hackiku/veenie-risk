// src/distributions/binomial.ts
// Binomial(n, p) — successes in n independent trials. Wins out of N deals,
// conversions out of N visitors, defects out of N units.
import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma, regularizedIncompleteBeta, discreteICDFSearch } from '../math/special';

function logChoose(n: number, k: number): number {
	return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
}

export function binomialPMF(k: number, n: number, p: number): number {
	if (!Number.isInteger(k) || k < 0 || k > n) return 0;
	if (p <= 0) return k === 0 ? 1 : 0;
	if (p >= 1) return k === n ? 1 : 0;
	return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Exact CDF via the incomplete beta identity: P(X ≤ k) = I_{1−p}(n−k, k+1). */
export function binomialCDF(x: number, n: number, p: number): number {
	const k = Math.floor(x);
	if (k < 0) return 0;
	if (k >= n) return 1;
	if (p <= 0) return 1;
	if (p >= 1) return 0;
	return regularizedIncompleteBeta(n - k, k + 1, 1 - p);
}

export function binomialICDF(prob: number, n: number, p: number): number {
	if (prob <= 0) return 0;
	if (prob >= 1) return n;
	const found = discreteICDFSearch(k => binomialCDF(k, n, p), prob, 0, n);
	return Math.min(n, found);
}

export function sampleBinomial(n: number, p: number, rng: RngFn): number {
	if (n <= 0) return 0;
	if (n <= 64) {
		// Direct summation — fastest at small n
		let k = 0;
		for (let i = 0; i < n; i++) if (rng() < p) k++;
		return k;
	}
	// Inverse-CDF sampling: exact for any n (log₂n CDF evaluations)
	return binomialICDF(rng(), n, p);
}

export function binomialCurvePoints(n: number, p: number): Point[] {
	const mu = n * p;
	const sd = Math.sqrt(n * p * (1 - p));
	const lo = Math.max(0, Math.floor(mu - 4 * sd));
	const hi = Math.min(n, Math.ceil(mu + 4 * sd));
	const pts: Point[] = [];
	for (let k = lo; k <= hi; k++) pts.push({ x: k, y: binomialPMF(k, n, p) });
	return pts;
}

export const binomialDef: DistributionDef = {
	id: 'binomial',
	label: 'Binomial',
	tier: 'pro',
	discrete: true,
	hint: 'Successes out of N trials. Deals won from a pipeline, conversions from N visitors.',
	params: [
		{ key: 'n', label: 'Trials (N)', default: base => Math.max(1, Math.round(base)), min: 1, step: 1, format: 'integer' },
		{ key: 'p', label: 'Probability', hint: 'Success chance per trial', default: () => 0.5, min: 0.001, max: 0.999, step: 0.01, format: 'absolute' },
	],
	sample(params, base, rng) {
		return sampleBinomial(Math.round(params.n ?? Math.max(1, base)), params.p ?? 0.5, rng);
	},
	pdf(x, params, base) {
		return binomialPMF(Math.round(x), Math.round(params.n ?? Math.max(1, base)), params.p ?? 0.5);
	},
	cdf(x, params, base) {
		return binomialCDF(x, Math.round(params.n ?? Math.max(1, base)), params.p ?? 0.5);
	},
	curve(params, base) {
		return binomialCurvePoints(Math.round(params.n ?? Math.max(1, base)), params.p ?? 0.5);
	},
	icdf(p, params, base) {
		return binomialICDF(p, Math.round(params.n ?? Math.max(1, base)), params.p ?? 0.5);
	},
};
