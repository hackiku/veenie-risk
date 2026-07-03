// src/distributions/gamma.ts
//
// Gamma distribution, parameterized for the app as mean = base with a
// coefficient-of-variation "spread": shape = 1/cv², scale = base·cv².
// This keeps the base-anchored UX identical to Normal/Log-Normal.
//
// Sampling: Marsaglia–Tsang (2000) squeeze method — exact, fast.
// CDF: regularized incomplete gamma P(shape, x/scale) (machine precision).
// ICDF: Wilson–Hilferty initial guess + safeguarded bisection.

import type { DistributionDef, Point, RngFn } from '../types';
import { gammaP, logGamma, inverseCDFBisect } from '../math/special';
import { sampleNormal, normalICDF } from './normal';

/** Marsaglia–Tsang gamma variate, shape k > 0, scale 1. */
export function sampleGamma(shape: number, rng: RngFn): number {
	if (shape <= 0) return 0;
	if (shape < 1) {
		// Boost trick: G(a) = G(a+1) · U^(1/a)
		return sampleGamma(shape + 1, rng) * Math.pow(rng(), 1 / shape);
	}
	const d = shape - 1 / 3;
	const c = 1 / Math.sqrt(9 * d);
	while (true) {
		let x: number, v: number;
		do {
			x = sampleNormal(0, 1, rng);
			v = 1 + c * x;
		} while (v <= 0);
		v = v * v * v;
		const u = rng();
		if (u < 1 - 0.0331 * x * x * x * x) return d * v;
		if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
	}
}

export function gammaPDFRaw(x: number, shape: number, scale: number): number {
	if (x < 0 || shape <= 0 || scale <= 0) return 0;
	if (x === 0) return shape < 1 ? Infinity : shape === 1 ? 1 / scale : 0;
	return Math.exp((shape - 1) * Math.log(x / scale) - x / scale - logGamma(shape)) / scale;
}

export function gammaCDFRaw(x: number, shape: number, scale: number): number {
	if (x <= 0) return 0;
	return gammaP(shape, x / scale);
}

/** Gamma quantile: Wilson–Hilferty guess bracketed, then bisection. */
export function gammaICDFRaw(p: number, shape: number, scale: number): number {
	if (p <= 0) return 0;
	if (p >= 1) return Infinity;
	// Wilson–Hilferty: X ≈ shape·(1 − 1/(9k) + z·√(1/(9k)))³
	const z = normalICDF(p, 0, 1);
	const t = 1 - 1 / (9 * shape) + z / (3 * Math.sqrt(shape));
	let guess = shape * t * t * t;
	if (!(guess > 0)) guess = shape * Math.exp(z / Math.sqrt(shape)); // small-shape fallback
	// Bracket
	let hi = Math.max(guess * 2, shape + 1);
	let guard = 0;
	while (gammaP(shape, hi) < p && guard++ < 200) hi *= 2;
	const x = inverseCDFBisect(v => gammaP(shape, v), p, 0, hi);
	return x * scale;
}

function shapeScale(base: number, cv: number) {
	const c = Math.max(1e-4, cv);
	return { shape: 1 / (c * c), scale: base * c * c };
}

export function gammaCurvePoints(base: number, cv: number, n = 60): Point[] {
	const { shape, scale } = shapeScale(base, cv);
	const sd = base * cv;
	const lo = Math.max(1e-9, base - 3 * sd) * 0.001;
	const hi = base + 4 * sd;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: gammaPDFRaw(x, shape, scale) };
	});
}

export const gammaDef: DistributionDef = {
	id: 'gamma',
	label: 'Gamma',
	tier: 'pro',
	hint: 'Right-skewed, floor at zero. Insurance losses, waiting times, rainfall — heavier control over skew than Log-Normal.',
	params: [
		{
			key: 'spread',
			label: 'Spread',
			hint: 'Coefficient of variation — higher = more right skew',
			default: () => 0.3,
			min: 0.01,
			max: 5,
			step: 0.01,
			format: 'percent',
		},
	],
	sample(params, base, rng) {
		if (base <= 0) return 0;
		const { shape, scale } = shapeScale(base, params.spread ?? 0.3);
		return sampleGamma(shape, rng) * scale;
	},
	pdf(x, params, base) {
		if (base <= 0) return 0;
		const { shape, scale } = shapeScale(base, params.spread ?? 0.3);
		return gammaPDFRaw(x, shape, scale);
	},
	cdf(x, params, base) {
		if (base <= 0) return x >= 0 ? 1 : 0;
		const { shape, scale } = shapeScale(base, params.spread ?? 0.3);
		return gammaCDFRaw(x, shape, scale);
	},
	curve(params, base) {
		if (base <= 0) return [];
		return gammaCurvePoints(base, params.spread ?? 0.3);
	},
	icdf(p, params, base) {
		if (base <= 0) return 0;
		const { shape, scale } = shapeScale(base, params.spread ?? 0.3);
		return gammaICDFRaw(p, shape, scale);
	},
};
