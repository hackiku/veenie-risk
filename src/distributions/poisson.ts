// engine/src/distributions/poisson.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function samplePoisson(lambda: number, rng: RngFn): number {
	if (lambda <= 0) return 0;
	if (lambda < 30) {
		const L = Math.exp(-lambda);
		let k = 0, p = 1;
		do { k++; p *= rng(); } while (p > L);
		return k - 1;
	}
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
	return Math.exp(k * Math.log(lambda) - lambda - logFactorial(k));
}

export function poissonCurvePoints(lambda: number): Point[] {
	const kMax = Math.ceil(lambda + 4 * Math.sqrt(lambda) + 2);
	return Array.from({ length: kMax + 1 }, (_, k) => ({ x: k, y: poissonPMF(k, lambda) }));
}

export const poissonDef: DistributionDef = {
	id: 'poisson',
	label: 'Poisson',
	tier: 'pro',
	hint: 'Integer count of events per period. Good for support tickets, customer arrivals, defects.',
	params: [
		{ key: 'lambda', label: 'λ (rate)', default: base => Math.max(1, Math.round(base)), min: 0.1, step: 0.5, format: 'absolute' },
	],
	sample(params, base, rng) { return samplePoisson(params.lambda ?? Math.max(1, base), rng); },
	pdf(x, params, base) { return poissonPMF(Math.round(x), params.lambda ?? Math.max(1, base)); },
	curve(params, base) { return poissonCurvePoints(params.lambda ?? Math.max(1, base)); },
	// NEW: Poisson ICDF via Cumulative PMF addition
	icdf(p, params, base) {
		const lambda = params.lambda ?? Math.max(1, base);
		let k = 0;
		let pmf = Math.exp(-lambda);
		let cdf = pmf;
		// Advance k until the cumulative probability exceeds our target p
		while (cdf < p && k < 100000) { // arbitrary safeguard
			k++;
			pmf *= lambda / k;
			cdf += pmf;
		}
		return k;
	}
};