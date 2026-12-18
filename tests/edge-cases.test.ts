// tests/edge-cases.test.ts — regression tests from the 0.2.x hardening pass.

import { describe, it, expect } from 'vitest';
import {
	getDist,
	percentile,
	normalICDF,
	weibullICDF,
	exponentialICDF,
	geometricCDF,
	geometricICDF,
} from '../src/index';

// ── Discrete quantiles at exact CDF boundaries ───────────────────────────────

describe('discrete quantiles are exact at CDF jump points', () => {
	it('discrete-uniform: icdf(cdf(k)) = k (floating p·n used to round up)', () => {
		const d = getDist('discrete-uniform');
		for (let n = 1; n <= 60; n++) {
			const p = { min: 1, max: n };
			for (let k = 1; k <= n; k++) expect(d.icdf(d.cdf(k, p, 1), p, 1)).toBe(k);
		}
	});

	it('geometric: icdf(cdf(k)) = k', () => {
		for (const prob of [0.05, 0.1, 0.3, 0.5, 0.7, 0.9]) {
			for (let k = 1; k <= 40; k++) {
				const c = geometricCDF(k, prob);
				if (c >= 1) continue;
				expect(geometricICDF(c, prob)).toBe(k);
			}
		}
	});
});

// ── Tail precision & edge cases ──────────────────────────────────────────────

describe('tail precision and edge inputs', () => {
	it('weibull / exponential ICDF keep relative precision for tiny p (log1p)', () => {
		expect(exponentialICDF(1e-12, 1) / 1e-12).toBeCloseTo(1, 9);
		expect(weibullICDF(1e-12, 1, 1) / 1e-12).toBeCloseTo(1, 9);
		expect(weibullICDF(1e-12, 2, 1)).toBeCloseTo(1e-6, 12);
	});

	it('normalICDF stays finite for the smallest positive double', () => {
		const z = normalICDF(Number.MIN_VALUE, 0, 1);
		expect(Number.isFinite(z)).toBe(true);
		expect(z).toBeLessThan(-38);
	});

	it('percentile clamps p to [0, 100]', () => {
		expect(percentile([1, 2, 3], 150)).toBe(3);
		expect(percentile([1, 2, 3], -5)).toBe(1);
	});

	it('student-t curve with zero scale is finite', () => {
		const pts = getDist('student-t').curve({ spread: 0.1, df: 5 }, 0);
		for (const pt of pts) {
			expect(Number.isFinite(pt.x)).toBe(true);
			expect(Number.isFinite(pt.y)).toBe(true);
		}
	});
});
