// engine/src/distributions/bernoulli.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleBernoulli(p: number, rng: RngFn): number {
	return rng() < p ? 1 : 0;
}

export function bernoulliPMF(k: number, p: number): number {
	if (k === 1) return p;
	if (k === 0) return 1 - p;
	return 0;
}

export function bernoulliCurvePoints(p: number): Point[] {
	return [
		{ x: 0, y: 1 - p },
		{ x: 1, y: p },
	];
}

export const bernoulliDef: DistributionDef = {
	id: 'bernoulli',
	label: 'Bernoulli',
	tier: 'pro',
	hint: 'Binary: 1 (success) or 0 (failure). Model yes/no events — deal closes, churn, feature launches.',
	params: [
		{
			key: 'p',
			label: 'Probability',
			hint: 'Chance of success (returning 1). E.g. 0.3 = 30% chance.',
			default: base => Math.max(0.01, Math.min(0.99, base)),
			min: 0.01,
			max: 0.99,
			step: 0.01,
			format: 'absolute',
		},
	],
	sample(params, base, rng) {
		return sampleBernoulli(params.p ?? Math.max(0.01, Math.min(0.99, base)), rng);
	},
	pdf(x, params, base) {
		return bernoulliPMF(Math.round(x), params.p ?? Math.max(0.01, Math.min(0.99, base)));
	},
	curve(params, base) {
		return bernoulliCurvePoints(params.p ?? Math.max(0.01, Math.min(0.99, base)));
	},
	// NEW: Inverse CDF. 
	// If the random probability is lower than the failure rate (1 - p), return 0. Else return 1.
	icdf(p, params, base) {
		const probSuccess = params.p ?? Math.max(0.01, Math.min(0.99, base));
		return p <= (1 - probSuccess) ? 0 : 1;
	}
};