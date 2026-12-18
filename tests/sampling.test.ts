// tests/sampling.test.ts — LHS, Iman–Conover, copula, seeding and the
// statistics helpers the app reads results through.

import { describe, it, expect } from 'vitest';
import {
	lhsUniform,
	imanConover,
	generateCorrelatedSamples,
	normalizeCorrelationMatrix,
	makeRng,
	rank,
	spearman,
	mean,
	stdDev,
	skewness,
	kurtosis,
	tailMean,
	probabilityAbove,
	probabilityBelow,
	quantile,
	computeStats,
} from '../src/index';
import type { NortaVariable } from '../src/index';

const col = (S: Float64Array[], j: number) => S.map(r => r[j]);
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);

describe('Latin Hypercube', () => {
	it('puts exactly one point in every stratum of every column', () => {
		const n = 500;
		const U = lhsUniform(n, 4, makeRng(9));
		for (let j = 0; j < 4; j++) {
			const hits = new Array(n).fill(0);
			for (const row of U) hits[Math.floor(row[j] * n)]++;
			expect(hits.every(h => h === 1)).toBe(true);
		}
	});

	it('pins the sample mean far tighter than plain Monte Carlo', () => {
		const v: NortaVariable[] = [{ distId: 'normal', params: { spread: 0.1 }, base: 100 }];
		let lhsErr = 0;
		let mcErr = 0;
		for (let s = 0; s < 20; s++) {
			lhsErr += Math.abs(mean(col(generateCorrelatedSamples(1000, v, undefined, `s${s}`, { method: 'lhs' }), 0)) - 100);
			mcErr += Math.abs(mean(col(generateCorrelatedSamples(1000, v, undefined, `s${s}`), 0)) - 100);
		}
		expect(lhsErr).toBeLessThan(mcErr / 10);
	});
});

describe('Iman–Conover', () => {
	it('only permutes values (marginals preserved exactly) and hits the rank target', () => {
		const n = 3000;
		const rng = makeRng(5);
		const S = Array.from({ length: n }, () => new Float64Array([rng(), -Math.log(rng()), rng() ** 3]));
		const target = normalizeCorrelationMatrix(
			[[1, 0.7, -0.4], [0.7, 1, 0], [-0.4, 0, 1]], 3, 'spearman'
		)!;
		const out = imanConover(S, target, makeRng(6));
		for (let j = 0; j < 3; j++) expect(sorted(col(out, j))).toEqual(sorted(col(S, j)));
		expect(spearman(col(out, 0), col(out, 1))).toBeCloseTo(0.7, 1);
		expect(spearman(col(out, 0), col(out, 2))).toBeCloseTo(-0.4, 1);
		expect(Math.abs(spearman(col(out, 1), col(out, 2)))).toBeLessThan(0.05);
	});

	it('LHS + Iman–Conover keeps the stratification and the requested Spearman', () => {
		const n = 2000;
		const vars: NortaVariable[] = [
			{ distId: 'uniform', params: { min: 0, max: 1 }, base: 0.5 },
			{ distId: 'uniform', params: { min: 0, max: 1 }, base: 0.5 },
		];
		const S = generateCorrelatedSamples(n, vars, [[1, 0.6], [0.6, 1]], 'ic', {
			method: 'lhs', copula: 'iman-conover', correlationInput: 'spearman',
		});
		for (let j = 0; j < 2; j++) {
			const hits = new Array(n).fill(0);
			for (const row of S) hits[Math.min(n - 1, Math.floor(row[j] * n))]++;
			expect(hits.every(h => h === 1)).toBe(true);
		}
		expect(spearman(col(S, 0), col(S, 1))).toBeCloseTo(0.6, 1);
	});
});

describe('Gaussian copula', () => {
	it("correlationInput 'spearman' reproduces the requested rank correlation", () => {
		const vars: NortaVariable[] = [
			{ distId: 'lognormal', params: { spread: 0.8 }, base: 100 },
			{ distId: 'gamma', params: { spread: 0.5 }, base: 10 },
		];
		const S = generateCorrelatedSamples(20000, vars, [[1, 0.5], [0.5, 1]], 'gc', { correlationInput: 'spearman' });
		expect(Math.abs(spearman(col(S, 0), col(S, 1)) - 0.5)).toBeLessThan(0.02);
	});
});

describe('seeding', () => {
	const vars: NortaVariable[] = [
		{ distId: 'pert', params: { min: 1, mode: 2, max: 5 }, base: 2 },
		{ distId: 'poisson', params: { lambda: 4 }, base: 4 },
	];
	const C = [[1, 0.3], [0.3, 1]];
	for (const opts of [{}, { method: 'lhs' as const }, { method: 'lhs' as const, copula: 'gaussian' as const }]) {
		it(`same seed → identical matrix (${JSON.stringify(opts)})`, () => {
			const a = generateCorrelatedSamples(300, vars, C, 'seed', opts);
			const b = generateCorrelatedSamples(300, vars, C, 'seed', opts);
			expect(a).toEqual(b);
			const c = generateCorrelatedSamples(300, vars, C, 'other', opts);
			expect(c).not.toEqual(a);
		});
	}
	it('empty / whitespace seed is unseeded (fresh draws each call)', () => {
		const a = generateCorrelatedSamples(50, vars, undefined, '');
		const b = generateCorrelatedSamples(50, vars, undefined, '  ');
		expect(a).not.toEqual(b);
	});
});

describe('correlation matrix normalization', () => {
	it('rejects wrong dimensions, symmetrizes, clamps, fixes the diagonal', () => {
		expect(normalizeCorrelationMatrix([[1, 0.5]], 2, 'pearson')).toBeNull();
		const C = normalizeCorrelationMatrix([[7, 0.2], [0.6, 7]], 2, 'pearson')!;
		expect(C[0][0]).toBe(1);
		expect(C[0][1]).toBeCloseTo(0.4, 15);
		expect(C[1][0]).toBeCloseTo(0.4, 15);
		const D = normalizeCorrelationMatrix([[1, 5], [5, 1]], 2, 'pearson')!;
		expect(D[0][1]).toBeLessThan(1);
		const E = normalizeCorrelationMatrix([[1, NaN], [NaN, 1]], 2, 'pearson')!;
		expect(E[0][1]).toBe(0);
	});
});

describe('ranks and statistics', () => {
	it('rank() averages ties and spearman() uses them', () => {
		expect(rank([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
		// hand-computed: 4.5 / √(4.5·5)
		expect(spearman([1, 2, 2, 3], [1, 3, 2, 4])).toBeCloseTo(4.5 / Math.sqrt(22.5), 14);
		expect(spearman([1, 1, 1], [1, 2, 3])).toBe(0);
	});

	it('population moments: skewness and EXCESS kurtosis', () => {
		const xs = [1, 2, 3, 4, 10];
		expect(stdDev(xs)).toBeCloseTo(Math.sqrt(10), 14);
		expect(skewness(xs)).toBeCloseTo(1.1384199576606164, 12);
		expect(kurtosis(xs)).toBeCloseTo(-0.212, 12);
		const u = Array.from({ length: 10001 }, (_, i) => i / 10000);
		expect(kurtosis(u)).toBeCloseTo(-1.2, 3);
	});

	it('tail / probability helpers', () => {
		const xs = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100
		expect(tailMean(xs, 0.05, 'lower')).toBe(3);
		expect(tailMean(xs, 0.05, 'upper')).toBe(98);
		expect(probabilityBelow(xs, 10)).toBe(0.09);
		expect(probabilityAbove(xs, 90)).toBe(0.1);
		expect(quantile(xs, 0.5)).toBe(50.5);
	});

	it('computeStats histogram counts every sample, including the max', () => {
		const xs = Array.from({ length: 1000 }, (_, i) => Math.sin(i) * 50);
		const s = computeStats(xs);
		expect(s.histogram.reduce((a, b) => a + b.count, 0)).toBe(1000);
		expect(s.p10).toBeLessThan(s.p50);
		expect(s.p50).toBeLessThan(s.p90);
	});
});
