// src/distributions/student-t.ts
// Location-scale Student-t: fat-tailed returns. The finance staple for
// modeling asset returns where Normal underestimates tail risk.
//   X = base + scale·T(ν),  scale = |base|·spread
// Variance is finite for ν > 2: Var = scale²·ν/(ν−2).
import type { DistributionDef, Point, RngFn } from '../types';
import { logGamma, regularizedIncompleteBeta } from '../math/special';
import { sampleNormal, normalICDF } from './normal';
import { sampleGamma } from './gamma';
import { betaICDF } from './beta';

/** Standard Student-t variate: Z / sqrt(χ²ν / ν). */
export function sampleStudentT(df: number, rng: RngFn): number {
	const z = sampleNormal(0, 1, rng);
	const chi2 = 2 * sampleGamma(df / 2, rng); // χ²(ν) = Gamma(ν/2, scale 2)
	return z / Math.sqrt(chi2 / df);
}

export function studentTPDF(t: number, df: number): number {
	const lnC = logGamma((df + 1) / 2) - logGamma(df / 2) - 0.5 * Math.log(df * Math.PI);
	return Math.exp(lnC - ((df + 1) / 2) * Math.log(1 + (t * t) / df));
}

/** Standard t CDF via the incomplete beta identity. Machine precision. */
export function studentTCDF(t: number, df: number): number {
	if (t === 0) return 0.5;
	const x = df / (df + t * t);
	const ib = regularizedIncompleteBeta(df / 2, 0.5, x);
	return t > 0 ? 1 - 0.5 * ib : 0.5 * ib;
}

/** Standard t quantile via the inverse incomplete beta (exact inversion). */
export function studentTICDF(p: number, df: number): number {
	if (p <= 0) return -Infinity;
	if (p >= 1) return Infinity;
	if (p === 0.5) return 0;
	if (p < 0.5) {
		const x = betaICDF(2 * p, df / 2, 0.5);
		return -Math.sqrt(df * (1 - x) / x);
	}
	const x = betaICDF(2 * (1 - p), df / 2, 0.5);
	return Math.sqrt(df * (1 - x) / x);
}

export function studentTCurvePoints(loc: number, scale: number, df: number, n = 60): Point[] {
	if (!(scale > 0)) return [{ x: loc, y: 1 }];
	const lo = loc - 6 * scale;
	const hi = loc + 6 * scale;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: studentTPDF((x - loc) / scale, df) / scale };
	});
}

/** ν must be > 0; clamp instead of returning NaN for bad input. */
const nu = (df: number | undefined) => Math.max(0.1, df ?? 5);

export const studentTDef: DistributionDef = {
	id: 'student-t',
	label: 'Student-t',
	tier: 'pro',
	hint: 'Fat-tailed bell curve. Asset returns and anything where extreme moves happen more often than Normal predicts.',
	params: [
		{ key: 'spread', label: 'Scale', hint: 'Scale relative to base (like Normal spread, but tails are fatter)', default: () => 0.1, min: 0.001, max: 1, step: 0.01, format: 'percent' },
		{ key: 'df', label: 'Tails (ν)', hint: 'Degrees of freedom — lower = fatter tails. Variance infinite below 2.', default: () => 5, min: 2.1, max: 200, step: 0.5, format: 'absolute' },
	],
	sample(params, base, rng) {
		const scale = Math.abs(base * (params.spread ?? 0.1));
		return base + scale * sampleStudentT(nu(params.df), rng);
	},
	pdf(x, params, base) {
		const scale = Math.abs(base * (params.spread ?? 0.1));
		if (scale <= 0) return x === base ? 1 : 0;
		return studentTPDF((x - base) / scale, nu(params.df)) / scale;
	},
	cdf(x, params, base) {
		const scale = Math.abs(base * (params.spread ?? 0.1));
		if (scale <= 0) return x < base ? 0 : 1;
		return studentTCDF((x - base) / scale, nu(params.df));
	},
	curve(params, base) {
		return studentTCurvePoints(base, Math.abs(base * (params.spread ?? 0.1)), nu(params.df));
	},
	icdf(p, params, base) {
		const scale = Math.abs(base * (params.spread ?? 0.1));
		return base + scale * studentTICDF(p, nu(params.df));
	},
};
