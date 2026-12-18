// src/distributions/poisson.ts
import type { DistributionDef, Point, RngFn } from '../types';
import { gammaQ, discreteICDFSearch } from '../math/special';

export function samplePoisson(lambda: number, rng: RngFn): number {
	if (lambda <= 0) return 0;
	if (lambda < 30) {
		const L = Math.exp(-lambda);
		let k = 0, p = 1;
		do { k++; p *= rng(); } while (p > L);
		return k - 1;
	}
	// Atkinson's rejection method for large lambda
	const c = 0.767 - 3.36 / lambda;
	const beta = Math.PI / Math.sqrt(3 * lambda);
	const alpha = beta * lambda;
	const k = Math.log(c) - lambda - Math.log(beta);
	while (true) {
		const u = rng();
		const x = (alpha - Math.log((1 - u) / u)) / beta;
		const n = Math.floor(x + 0.5);
		if (n < 0) continue;
		const v = rng();
		const y = alpha - beta * x;
		const lhs = y + Math.log(v / Math.pow(1 + Math.exp(y), 2));
		const rhs = k + n * Math.log(lambda) - logFactorial(n);
		if (lhs <= rhs) return n;
	}
}

const LF_CACHE = [0];
function logFactorial(n: number): number {
	if (n < 0) return Infinity;
	if (n < LF_CACHE.length) return LF_CACHE[n];
	for (let i = LF_CACHE.length; i <= n; i++) {
		LF_CACHE.push(LF_CACHE[i - 1] + Math.log(i));
	}
	return LF_CACHE[n];
}

export function poissonPMF(k: number, lambda: number): number {
	if (k < 0 || !Number.isInteger(k)) return 0;
	if (!(lambda > 0)) return k === 0 ? 1 : 0;
	return Math.exp(k * Math.log(lambda) - lambda - logFactorial(k));
}

/**
 * Exact Poisson CDF via the incomplete-gamma identity:
 *   P(X ≤ k) = Q(k+1, λ)
 * Machine precision for ANY λ — no underflow at large λ (the old cumulative
 * PMF summation started from exp(−λ), which is 0 in doubles for λ > ~745).
 */
export function poissonCDF(x: number, lambda: number): number {
	const k = Math.floor(x);
	if (k < 0) return 0;
	if (lambda <= 0) return 1;
	return gammaQ(k + 1, lambda);
}

export function poissonCurvePoints(lambda: number): Point[] {
	// ±4σ window (was 0 … λ+4σ: a million points for λ = 1e6)
	const sd = Math.sqrt(Math.max(0, lambda));
	const kMin = Math.max(0, Math.floor(lambda - 4 * sd - 2));
	const kMax = Math.ceil(Math.max(0, lambda) + 4 * sd + 2);
	return Array.from({ length: kMax - kMin + 1 }, (_, i) => ({ x: kMin + i, y: poissonPMF(kMin + i, lambda) }));
}

/** Poisson quantile: binary search on the exact CDF. Robust for any λ. */
export function poissonICDF(p: number, lambda: number): number {
	if (lambda <= 0 || p <= 0) return 0;
	if (p >= 1) return Infinity;
	const hi = Math.ceil(lambda + 12 * Math.sqrt(lambda) + 20);
	return discreteICDFSearch(k => poissonCDF(k, lambda), p, 0, hi);
}

export const poissonDef: DistributionDef = {
	id: 'poisson',
	label: 'Poisson',
	tier: 'pro',
	discrete: true,
	hint: 'Integer count of events per period. Good for support tickets, customer arrivals, defects.',
	params: [
		{ key: 'lambda', label: 'λ (rate)', default: base => Math.max(1, Math.round(base)), min: 0.1, step: 0.5, format: 'absolute' },
	],
	sample(params, base, rng) { return samplePoisson(params.lambda ?? Math.max(1, base), rng); },
	pdf(x, params, base) { return poissonPMF(Math.round(x), params.lambda ?? Math.max(1, base)); },
	cdf(x, params, base) { return poissonCDF(x, params.lambda ?? Math.max(1, base)); },
	curve(params, base) { return poissonCurvePoints(params.lambda ?? Math.max(1, base)); },
	icdf(p, params, base) { return poissonICDF(p, params.lambda ?? Math.max(1, base)); },
};
