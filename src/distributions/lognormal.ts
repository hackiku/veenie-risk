// engine/src/distributions/lognormal.ts
import type { DistributionDef, Point, RngFn } from '../types';
import { sampleNormal, normalICDF } from './normal';

export function sampleLogNormal(mean: number, std: number, rng: RngFn): number {
	if (mean <= 0) return 0;
	const cv = std / mean;
	const sigma2 = Math.log(1 + cv * cv);
	const mu = Math.log(mean) - sigma2 / 2;
	const z = sampleNormal(0, 1, rng);
	return Math.exp(mu + Math.sqrt(sigma2) * z);
}

export function logNormalPDF(x: number, mean: number, std: number): number {
	if (x <= 0 || mean <= 0) return 0;
	const cv = std / mean;
	const sigma2 = Math.log(1 + cv * cv);
	const mu = Math.log(mean) - sigma2 / 2;
	const sigma = Math.sqrt(sigma2);
	const lnx = Math.log(x);
	return Math.exp(-0.5 * ((lnx - mu) / sigma) ** 2) / (x * sigma * Math.sqrt(2 * Math.PI));
}

export function logNormalICDF(p: number, mean: number, std: number): number {
	if (mean <= 0) return 0;
	const cv = std / mean;
	const sigma2 = Math.log(1 + cv * cv);
	const mu = Math.log(mean) - sigma2 / 2;
	const z = normalICDF(p, 0, 1);
	return Math.exp(mu + Math.sqrt(sigma2) * z);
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
		const std = base * (params.spread ?? 0.3);
		return sampleLogNormal(base, std, rng);
	},
	pdf(x, params, base) {
		return logNormalPDF(x, base, base * (params.spread ?? 0.3));
	},
	curve(params, base) {
		return logNormalCurvePoints(base, base * (params.spread ?? 0.3));
	},
	icdf(p, params, base) {
		return logNormalICDF(p, base, base * (params.spread ?? 0.3));
	},
};