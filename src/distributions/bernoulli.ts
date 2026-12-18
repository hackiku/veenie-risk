// src/distributions/bernoulli.ts
import type { DistributionDef, Point, RngFn } from '../types';

export function sampleBernoulli(p: number, rng: RngFn): number {
	return rng() < p ? 1 : 0;
}

export function bernoulliPMF(k: number, p: number): number {
	if (k === 1) return p;
	if (k === 0) return 1 - p;
	return 0;
}

export function bernoulliCDF(x: number, p: number): number {
	if (x < 0) return 0;
	if (x < 1) return 1 - p;
	return 1;
}

export function bernoulliCurvePoints(p: number): Point[] {
	return [
		{ x: 0, y: 1 - p },
		{ x: 1, y: p },
	];
}

function clampP(v: number): number {
	return Math.max(0.01, Math.min(0.99, v));
}

/** User p clamped to [0, 1]; default derived from base. */
const prob = (p: number | undefined, base: number) =>
	p === undefined ? clampP(base) : Math.min(1, Math.max(0, p));

export const bernoulliDef: DistributionDef = {
	id: 'bernoulli',
	label: 'Bernoulli',
	tier: 'pro',
	discrete: true,
	hint: 'Binary: 1 (success) or 0 (failure). Model yes/no events — deal closes, churn, feature launches.',
	params: [
		{
			key: 'p',
			label: 'Probability',
			hint: 'Chance of success (returning 1). E.g. 0.3 = 30% chance.',
			default: base => clampP(base),
			min: 0.01,
			max: 0.99,
			step: 0.01,
			format: 'absolute',
		},
	],
	sample(params, base, rng) {
		return sampleBernoulli(prob(params.p, base), rng);
	},
	pdf(x, params, base) {
		return bernoulliPMF(Math.round(x), prob(params.p, base));
	},
	cdf(x, params, base) {
		return bernoulliCDF(Math.floor(x), prob(params.p, base));
	},
	curve(params, base) {
		return bernoulliCurvePoints(prob(params.p, base));
	},
	icdf(p, params, base) {
		const probSuccess = prob(params.p, base);
		return p <= 1 - probSuccess ? 0 : 1;
	},
};
