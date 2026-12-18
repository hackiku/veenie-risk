// src/distributions/lognormal.ts
import type { DistributionDef, Point, RngFn } from '../types';
import { sampleNormal, normalICDF, normalCDF } from './normal';

function muSigma(mean: number, std: number) {
	const cv = std / mean;
	const sigma2 = Math.log(1 + cv * cv);
	return { mu: Math.log(mean) - sigma2 / 2, sigma: Math.sqrt(sigma2) };
}

export function sampleLogNormal(mean: number, std: number, rng: RngFn): number {
	if (mean <= 0) return 0;
	const { mu, sigma } = muSigma(mean, std);
	return Math.exp(mu + sigma * sampleNormal(0, 1, rng));
}

export function logNormalPDF(x: number, mean: number, std: number): number {
	if (x <= 0 || mean <= 0) return 0;
	const { mu, sigma } = muSigma(mean, std);
	if (!(sigma > 0)) return x === mean ? 1 : 0; // degenerate (spread 0), like normalPDF
	const lnx = Math.log(x);
	return Math.exp(-0.5 * ((lnx - mu) / sigma) ** 2) / (x * sigma * Math.sqrt(2 * Math.PI));
}

export function logNormalCDF(x: number, mean: number, std: number): number {
	if (x <= 0 || mean <= 0) return 0;
	const { mu, sigma } = muSigma(mean, std);
	return normalCDF(Math.log(x), mu, sigma);
}

export function logNormalICDF(p: number, mean: number, std: number): number {
	if (mean <= 0) return 0;
	const { mu, sigma } = muSigma(mean, std);
	return Math.exp(mu + sigma * normalICDF(p, 0, 1));
}

export function logNormalCurvePoints(mean: number, std: number, n = 60): Point[] {
	const lo = Math.max(0.001, mean - 3 * std);
	const hi = mean + 4 * std;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: logNormalPDF(x, mean, std) };
	});
}

export const lognormalDef: DistributionDef = {
	id: 'lognormal',
	label: 'Log-Normal',
	tier: 'pro',
	hint: 'Right-skewed. Floor at zero, unbounded upside. Perfect for revenue, asset prices, anything that can\'t go negative.',
	params: [
		{
			key: 'spread',
			label: 'Spread',
			hint: 'Coefficient of variation — higher = more right skew',
			default: () => 0.3,
			min: 0.01,
			max: 2,
			step: 0.01,
			format: 'percent',
		},
	],
	sample(params, base, rng) {
		return sampleLogNormal(base, base * (params.spread ?? 0.3), rng);
	},
	pdf(x, params, base) {
		return logNormalPDF(x, base, base * (params.spread ?? 0.3));
	},
	cdf(x, params, base) {
		return logNormalCDF(x, base, base * (params.spread ?? 0.3));
	},
	curve(params, base) {
		return logNormalCurvePoints(base, base * (params.spread ?? 0.3));
	},
	icdf(p, params, base) {
		return logNormalICDF(p, base, base * (params.spread ?? 0.3));
	},
};
