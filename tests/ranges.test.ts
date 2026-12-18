// tests/ranges.test.ts — regression tests from the 0.2.x hardening pass.

import { describe, it, expect } from 'vitest';
import {
	makeRng,
	getDist,
	defaultParams,
	generateCorrelatedSamples,
	spearman,
	mean,
	stdDev,
} from '../src/index';

// ── Negative base values ─────────────────────────────────────────────────────

describe('negative base values (costs, losses)', () => {
	it('normal: CDF/PDF/ICDF work with a negative base', () => {
		const d = getDist('normal');
		const p = { spread: 0.1 };
		expect(d.cdf(-90, p, -100)).toBeCloseTo(0.8413447460685429, 10);
		expect(d.pdf(-100, p, -100)).toBeCloseTo(1 / (10 * Math.sqrt(2 * Math.PI)), 12);
		expect(d.icdf(0.1, p, -100)).toBeLessThan(d.icdf(0.9, p, -100));
		expect(d.icdf(0.9, p, -100)).toBeCloseTo(-87.18448434, 6);
	});

	it('student-t: CDF/ICDF are monotone increasing with a negative base', () => {
		const d = getDist('student-t');
		const p = { spread: 0.1, df: 5 };
		expect(d.icdf(0.1, p, -100)).toBeLessThan(d.icdf(0.9, p, -100));
		expect(d.cdf(-90, p, -100)).toBeGreaterThan(0.5);
		expect(d.cdf(-90, p, -100)).toBeLessThan(1);
		expect(d.pdf(-100, p, -100)).toBeGreaterThan(0);
	});

	it('Gaussian copula keeps the requested sign for a negative-base input', () => {
		for (const distId of ['normal', 'student-t']) {
			const vars = [
				{ distId, params: defaultParams(distId, 100), base: 100 },
				{ distId, params: defaultParams(distId, -100), base: -100 },
			];
			const S = generateCorrelatedSamples(3000, vars, [[1, 0.8], [0.8, 1]], 'sign');
			expect(spearman(S.map(r => r[0]), S.map(r => r[1]))).toBeGreaterThan(0.7);
		}
	});

	it.each(['triangular', 'uniform', 'discrete-uniform', 'pert'])(
		'%s: defaultParams with a negative base gives a real range, not a point mass',
		distId => {
			const d = getDist(distId);
			const base = -50;
			const params = defaultParams(distId, base);
			expect(params.min).toBeLessThan(params.max);
			const rng = makeRng(7);
			const xs = Array.from({ length: 4000 }, () => d.icdf(rng(), params, base));
			expect(stdDev(xs)).toBeGreaterThan(2);
			expect(Math.abs(mean(xs) - base)).toBeLessThan(1.5);
			expect(d.icdf(0.1, params, base)).toBeLessThan(d.icdf(0.9, params, base));
		}
	);
});

// ── Invalid / swapped range params ───────────────────────────────────────────

describe('swapped or inconsistent range params', () => {
	it('uniform with min > max behaves like the ordered range', () => {
		const d = getDist('uniform');
		const p = { min: 10, max: 0 };
		expect(d.cdf(5, p, 5)).toBeCloseTo(0.5, 12);
		expect(d.pdf(5, p, 5)).toBeCloseTo(0.1, 12);
		expect(d.icdf(0.1, p, 5)).toBeCloseTo(1, 12);
		expect(d.icdf(0.9, p, 5)).toBeCloseTo(9, 12);
	});

	it('triangular / PERT with swapped bounds behave like the ordered range', () => {
		for (const distId of ['triangular', 'pert']) {
			const d = getDist(distId);
			const swapped = { min: 130, mode: 100, max: 70 };
			const ordered = { min: 70, mode: 100, max: 130 };
			for (const u of [0.05, 0.3, 0.7, 0.95]) {
				expect(d.icdf(u, swapped, 100)).toBeCloseTo(d.icdf(u, ordered, 100), 10);
			}
			expect(d.cdf(110, swapped, 100)).toBeCloseTo(d.cdf(110, ordered, 100), 10);
		}
	});

	it('triangular / PERT with mode outside [min, max] never leave the range', () => {
		for (const distId of ['triangular', 'pert']) {
			const d = getDist(distId);
			const p = { min: 0, mode: 20, max: 10 };
			const rng = makeRng(3);
			for (let i = 0; i < 2000; i++) {
				const x = d.sample(p, 10, rng);
				const y = d.icdf(rng(), p, 10);
				for (const v of [x, y]) {
					expect(v).toBeGreaterThanOrEqual(0);
					expect(v).toBeLessThanOrEqual(10);
				}
			}
			expect(d.cdf(10, p, 10)).toBe(1);
		}
	});

	it('discrete-uniform with min > max uses the ordered range', () => {
		const d = getDist('discrete-uniform');
		const p = { min: 10, max: 1 };
		expect(d.icdf(0.05, p, 5)).toBe(1);
		expect(d.icdf(0.95, p, 5)).toBe(10);
		expect(d.cdf(5, p, 5)).toBeCloseTo(0.5, 12);
	});

	it('pareto α ≤ 1 is clamped consistently (scale and tail use the same α)', () => {
		const d = getDist('pareto');
		for (const u of [0.1, 0.5, 0.9]) {
			expect(d.icdf(u, { alpha: 0.8 }, 100)).toBeCloseTo(d.icdf(u, { alpha: 1.0001 }, 100), 8);
		}
	});
});
