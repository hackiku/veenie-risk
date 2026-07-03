// src/distributions/exponential.ts
// Exponential distribution: memoryless waiting times, time-to-failure,
// time between arrivals. Parameterized by its mean (defaults to base).
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleExponential(mean: number, rng: RngFn): number {
	if (mean <= 0) return 0;
	return -mean * Math.log(1 - rng());
}

export function exponentialPDF(x: number, mean: number): number {
	if (mean <= 0 || x < 0) return 0;
	return Math.exp(-x / mean) / mean;
}

export function exponentialCDF(x: number, mean: number): number {
	if (mean <= 0) return x >= 0 ? 1 : 0;
	if (x <= 0) return 0;
	return 1 - Math.exp(-x / mean);
}

export function exponentialICDF(p: number, mean: number): number {
	if (mean <= 0) return 0;
	if (p <= 0) return 0;
	if (p >= 1) return Infinity;
	return -mean * Math.log(1 - p);
}

export function exponentialCurvePoints(mean: number, n = 60): Point[] {
	const hi = mean * 5;
	return Array.from({ length: n }, (_, i) => {
		const x = (i / (n - 1)) * hi;
		return { x, y: exponentialPDF(x, mean) };
	});
}

export const exponentialDef: DistributionDef = {
	id: 'exponential',
	label: 'Exponential',
	tier: 'pro',
	hint: 'Memoryless waiting time. Time between arrivals, time-to-failure, time-to-churn.',
	params: [
		{ key: 'mean', label: 'Mean', hint: 'Average value (also the standard deviation)', default: base => base, format: 'absolute' },
	],
	sample(params, base, rng) { return sampleExponential(params.mean ?? base, rng); },
	pdf(x, params, base) { return exponentialPDF(x, params.mean ?? base); },
	cdf(x, params, base) { return exponentialCDF(x, params.mean ?? base); },
	curve(params, base) { return exponentialCurvePoints(params.mean ?? base); },
	icdf(p, params, base) { return exponentialICDF(p, params.mean ?? base); },
};
