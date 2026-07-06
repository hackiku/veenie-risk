/**
 * tests/risk.test.ts
 *
 * @veenie/risk validation suite.
 * Run: bun test
 */

import { describe, it, expect } from 'vitest';
import {
	makeRngFromSeed,
	getDist,
	computeStats,
	percentile,
	spearmanSensitivity,
	cholesky,
	generateCorrelatedSamples
} from '../src/index';
import type { NortaVariable } from '../src/index';


// ── 1. RNG Reproducibility ────────────────────────────────────────────────────

describe('RNG (Mulberry32)', () => {
	it('generates identical sequences for identical seeds', () => {
		const rng1 = makeRngFromSeed('apollo-11');
		const rng2 = makeRngFromSeed('apollo-11');

		for (let i = 0; i < 100; i++) {
			expect(rng1()).toBe(rng2());
		}
	});

	it('generates different sequences for different seeds', () => {
		const rng1 = makeRngFromSeed('apollo-11');
		const rng2 = makeRngFromSeed('apollo-13');
		expect(rng1()).not.toBe(rng2());
	});

	it('stays strictly between 0 and 1', () => {
		const rng = makeRngFromSeed('test');
		for (let i = 0; i < 1000; i++) {
			const v = rng();
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(1);
		}
	});
});

// ── 2. Distributions & Inverse CDFs ───────────────────────────────────────────

describe('Distributions (ICDF & Bounds)', () => {
	it('Uniform ICDF maps probabilities correctly', () => {
		const uniform = getDist('uniform');
		const params = { min: 10, max: 20 };
		expect(uniform.icdf(0.0, params, 15)).toBeCloseTo(10);
		expect(uniform.icdf(0.5, params, 15)).toBeCloseTo(15);
		expect(uniform.icdf(1.0, params, 15)).toBeCloseTo(20);
	});

	it('Discrete Uniform samples return integers inclusive of bounds', () => {
		const dUnif = getDist('discrete-uniform');
		const params = { min: 1, max: 5 };
		const rng = makeRngFromSeed('test');

		const samples = new Set();
		for (let i = 0; i < 100; i++) {
			const val = dUnif.sample(params, 3, rng);
			expect(Number.isInteger(val)).toBe(true);
			expect(val).toBeGreaterThanOrEqual(1);
			expect(val).toBeLessThanOrEqual(5);
			samples.add(val);
		}
		expect(samples.size).toBe(5); // 1, 2, 3, 4, 5
	});

	it('Beta ICDF centers correctly', () => {
		const beta = getDist('beta');
		// Center 0.5, concentration 10 -> symmetric beta
		const val = beta.icdf(0.5, { center: 0.5, concentration: 10 }, 0.5);
		expect(val).toBeCloseTo(0.5);
	});

	it('Normal sample respects mean and spread', () => {
		const normal = getDist('normal');
		const base = 100;
		const params = { spread: 0.1 }; // std = 10
		const rng = makeRngFromSeed('normal-test');

		let sum = 0;
		for (let i = 0; i < 10000; i++) {
			sum += normal.sample(params, base, rng);
		}
		const mean = sum / 10000;
		expect(mean).toBeGreaterThan(99);
		expect(mean).toBeLessThan(101);
	});
});

// ── 3. Statistics Engine ──────────────────────────────────────────────────────

describe('Statistics', () => {
	const data = [10, 20, 30, 40, 50]; // simple linear array

	it('calculates mean and standard deviation', () => {
		const stats = computeStats(data);
		expect(stats.mean).toBe(30);
		// Sample std dev of [10,20,30,40,50] is ~15.81, population is ~14.14
		// Our stdDev function calculates population standard deviation
		expect(stats.stdDev).toBeCloseTo(14.142, 3);
	});

	it('calculates percentiles correctly', () => {
		expect(percentile(data, 0)).toBe(10);
		expect(percentile(data, 50)).toBe(30);
		expect(percentile(data, 100)).toBe(50);
		expect(percentile(data, 25)).toBe(20);
	});
});

// ── 4. Sensitivity (Spearman Rank) ────────────────────────────────────────────

describe('Sensitivity (Spearman Rank Correlation)', () => {
	it('detects perfect positive and negative correlations', () => {
		// Mock inputs: var1 goes up, var2 goes down
		const inputSamples = [
			[1, 100],
			[2, 90],
			[3, 80],
			[4, 70],
			[5, 60]
		];
		// Output exactly matches var1 (and is inverse of var2)
		const outputSamples = [10, 20, 30, 40, 50];

		const meta = [
			{ id: 'v1', label: 'Var 1' },
			{ id: 'v2', label: 'Var 2' }
		];

		const res = spearmanSensitivity(inputSamples, outputSamples, meta);

		// Var1 should be +1, Var2 should be -1
		const v1 = res.find(r => r.inputId === 'v1');
		const v2 = res.find(r => r.inputId === 'v2');

		expect(v1?.correlation).toBeCloseTo(1.0);
		expect(v2?.correlation).toBeCloseTo(-1.0);
	});
});

// ── 5. NORTA & Cholesky Decomposition ─────────────────────────────────────────

describe('Cholesky & NORTA', () => {
	it('decomposes a valid positive-definite correlation matrix', () => {
		// A simple 2x2 correlation matrix (1 on diagonal, 0.5 correlation)
		const matrix = [
			[1.0, 0.5],
			[0.5, 1.0]
		];
		const L = cholesky(matrix);

		expect(L).not.toBeNull();
		if (L) {
			expect(L[0][0]).toBe(1.0);
			expect(L[0][1]).toBe(0.0);
			expect(L[1][0]).toBe(0.5);
			expect(L[1][1]).toBeCloseTo(Math.sqrt(0.75)); // ~0.866
		}
	});

	it('returns null for an impossible (non-positive-definite) matrix', () => {
		// Impossible logic: A and B are 100% correlated, B and C are 100% correlated, 
		// but A and C are -100% correlated. Math says no.
		const badMatrix = [
			[1.0, 1.0, -1.0],
			[1.0, 1.0, 1.0],
			[-1.0, 1.0, 1.0]
		];
		const L = cholesky(badMatrix);
		expect(L).toBeNull();
	});

	it('generateCorrelatedSamples returns correct shape matrix', () => {
		const variables: NortaVariable[] = [
			{ distId: 'normal', base: 100, params: { spread: 0.1 } },
			{ distId: 'uniform', base: 50, params: { min: 40, max: 60 } }
		];		
		const matrix = [
			[1.0, 0.8],
			[0.8, 1.0]
		];

		const samples = generateCorrelatedSamples(100, variables, matrix, 'seed');

		expect(samples.length).toBe(100);
		expect(samples[0].length).toBe(2);
	});
});