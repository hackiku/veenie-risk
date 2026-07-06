// tests/distributions.test.ts
//
// Rigor suite applied uniformly across the whole registry:
//   1. CDF(ICDF(p)) = p round-trips on a fine probability grid
//   2. ICDF monotonicity
//   3. Sampled moments (mean, std) vs closed-form analytic values
//   4. icdf-driven sampling reproduces the same moments (validates the
//      inverse-transform path used by NORTA/LHS)
//   5. PDF integrates to ~1 (continuous) / PMF sums to ~1 (discrete)
//   6. Discrete quantile convention: smallest k with CDF(k) ≥ p

import { describe, it, expect } from 'vitest';
import { getDist, DISTRIBUTIONS, defaultParams } from '../src/distributions/registry';
import { makeRng } from '../src/simulation/rng';
import { mean, stdDev } from '../src/simulation/statistics';
import type { InputParams } from '../src/types';
import { studentTCDF, studentTICDF } from '../src/distributions/student-t';

interface Case {
	distId: string;
	base: number;
	params: InputParams;
	mean: number;
	std: number;
	/** relative tolerance on the sampled std (fat tails converge slower) */
	stdTol?: number;
	discrete?: boolean;
	/** skip pdf-integration (point masses / unbounded pdf at 0) */
	skipPdfIntegral?: boolean;
}

// Analytic moments for every distribution in the registry.
const CASES: Case[] = [
	{ distId: 'normal', base: 100, params: { spread: 0.1 }, mean: 100, std: 10 },
	{ distId: 'lognormal', base: 100, params: { spread: 0.3 }, mean: 100, std: 30 },
	// triangular(70,100,130): var = (a²+b²+c²−ab−ac−bc)/18 = 150
	{ distId: 'triangular', base: 100, params: { min: 70, mode: 100, max: 130 }, mean: 100, std: Math.sqrt(150) },
	{ distId: 'uniform', base: 100, params: { min: 80, max: 120 }, mean: 100, std: 40 / Math.sqrt(12) },
	// discrete uniform on 41 integers: var = (n²−1)/12 = 140
	{ distId: 'discrete-uniform', base: 100, params: { min: 80, max: 120 }, mean: 100, std: Math.sqrt(140), discrete: true },
	// PERT(60,100,140): mean = (60+400+140)/6 = 100, var = (μ−a)(b−μ)/7
	{ distId: 'pert', base: 100, params: { min: 60, mode: 100, max: 140 }, mean: 100, std: Math.sqrt((40 * 40) / 7) },
	// Beta(α=3, β=7): mean 0.3, var = 21/1100
	{ distId: 'beta', base: 0.3, params: { center: 0.3, concentration: 10 }, mean: 0.3, std: Math.sqrt(21 / 1100), skipPdfIntegral: false },
	// Gamma with cv=0.5 → shape 4, scale 25
	{ distId: 'gamma', base: 100, params: { spread: 0.5 }, mean: 100, std: 50 },
	// Weibull k=2, scale anchored to mean 100: var = scale²(Γ(2)−Γ(1.5)²)
	{
		distId: 'weibull', base: 100, params: { shape: 2 }, mean: 100,
		std: (100 / 0.8862269254527581) * Math.sqrt(1 - 0.8862269254527581 ** 2),
	},
	{ distId: 'exponential', base: 100, params: { mean: 100 }, mean: 100, std: 100, skipPdfIntegral: false },
	// Student-t ν=5, scale 10: std = 10·√(5/3)
	{ distId: 'student-t', base: 100, params: { spread: 0.1, df: 5 }, mean: 100, std: 10 * Math.sqrt(5 / 3), stdTol: 0.06 },
	// Pareto α=5 anchored to mean 100: xm=80, var = xm²α/((α−1)²(α−2))
	{ distId: 'pareto', base: 100, params: { alpha: 5 }, mean: 100, std: Math.sqrt((80 * 80 * 5) / (16 * 3)), stdTol: 0.08 },
	{ distId: 'poisson', base: 100, params: { lambda: 100 }, mean: 100, std: 10, discrete: true },
	// Binomial(100, 0.3)
	{ distId: 'binomial', base: 100, params: { n: 100, p: 0.3 }, mean: 30, std: Math.sqrt(21), discrete: true },
	{ distId: 'bernoulli', base: 0.3, params: { p: 0.3 }, mean: 0.3, std: Math.sqrt(0.21), discrete: true },
	// Geometric (trials until success), p = 0.2: mean 5, var (1−p)/p² = 20
	{ distId: 'geometric', base: 5, params: { p: 0.2 }, mean: 5, std: Math.sqrt(20), discrete: true },
	// NegBinomial r=5, p=0.5 (failures): mean r(1−p)/p = 5, var = 10
	{ distId: 'negative-binomial', base: 5, params: { r: 5, p: 0.5 }, mean: 5, std: Math.sqrt(10), discrete: true },
];

const N = 120_000;

describe('registry coverage', () => {
	it('every registered distribution has a moment-verified test case', () => {
		const covered = new Set(CASES.map(c => c.distId));
		for (const d of DISTRIBUTIONS) {
			expect(covered.has(d.id), `missing analytic test case for "${d.id}"`).toBe(true);
		}
	});

	it('defaultParams builds a complete param set for every dist', () => {
		for (const d of DISTRIBUTIONS) {
			const p = defaultParams(d.id, 100);
			for (const def of d.params) {
				expect(p[def.key], `${d.id}.${def.key}`).toBeTypeOf('number');
				expect(Number.isFinite(p[def.key])).toBe(true);
			}
		}
	});
});

describe.each(CASES)('$distId', ({ distId, base, params, mean: mu, std: sigma, stdTol, discrete, skipPdfIntegral }) => {
	const dist = getDist(distId);

	it('CDF ∘ ICDF round-trips on a fine grid', () => {
		for (let i = 1; i <= 999; i++) {
			const p = i / 1000;
			const x = dist.icdf(p, params, base);
			const back = dist.cdf(x, params, base);
			if (discrete || dist.discrete) {
				// Right-continuous inverse: CDF(icdf(p)) ≥ p and CDF(icdf(p)−1) < p
				expect(back).toBeGreaterThanOrEqual(p - 1e-9);
				const below = dist.cdf(x - 1, params, base);
				expect(below).toBeLessThan(p + 1e-9);
			} else {
				expect(back).toBeCloseTo(p, 7);
			}
		}
	});

	it('ICDF is monotone non-decreasing', () => {
		let prev = -Infinity;
		for (let i = 1; i <= 199; i++) {
			const x = dist.icdf(i / 200, params, base);
			expect(x).toBeGreaterThanOrEqual(prev - 1e-12);
			prev = x;
		}
	});

	it(`sample() reproduces analytic moments (μ=${mu.toFixed(3)}, σ=${sigma.toFixed(3)})`, () => {
		const rng = makeRng(0xC0FFEE);
		const xs = new Array(N);
		for (let i = 0; i < N; i++) xs[i] = dist.sample(params, base, rng);
		const m = mean(xs);
		const s = stdDev(xs, m);
		expect(Math.abs(m - mu) / (sigma || 1)).toBeLessThan(0.02); // within 2% of σ
		expect(Math.abs(s - sigma) / sigma).toBeLessThan(stdTol ?? 0.03);
	});

	it('icdf(u) sampling reproduces the same moments (inverse-transform path)', () => {
		const rng = makeRng(0xBADA55);
		const xs = new Array(N);
		for (let i = 0; i < N; i++) {
			const u = Math.max(1e-12, Math.min(1 - 1e-12, rng()));
			xs[i] = dist.icdf(u, params, base);
		}
		const m = mean(xs);
		const s = stdDev(xs, m);
		expect(Math.abs(m - mu) / (sigma || 1)).toBeLessThan(0.02);
		expect(Math.abs(s - sigma) / sigma).toBeLessThan(stdTol ?? 0.03);
	});

	it('CDF is monotone and bounded on [icdf(0.001), icdf(0.999)]', () => {
		const lo = dist.icdf(0.001, params, base);
		const hi = dist.icdf(0.999, params, base);
		let prev = -1e-12;
		for (let i = 0; i <= 200; i++) {
			const x = lo + (i / 200) * (hi - lo);
			const c = dist.cdf(x, params, base);
			expect(c).toBeGreaterThanOrEqual(-1e-12);
			expect(c).toBeLessThanOrEqual(1 + 1e-12);
			expect(c).toBeGreaterThanOrEqual(prev - 1e-9);
			prev = c;
		}
	});

	if (!discrete && !skipPdfIntegral) {
		it('PDF integrates to CDF mass (trapezoid over the 0.0005–0.9995 quantile span)', () => {
			const lo = dist.icdf(0.0005, params, base);
			const hi = dist.icdf(0.9995, params, base);
			const n = 4000;
			const h = (hi - lo) / n;
			let integral = 0;
			for (let i = 0; i <= n; i++) {
				const x = lo + i * h;
				const w = i === 0 || i === n ? 0.5 : 1;
				integral += w * dist.pdf(x, params, base);
			}
			integral *= h;
			expect(integral).toBeCloseTo(0.999, 2);
		});
	}

	if (discrete) {
		it('PMF sums to ~1 across the effective support', () => {
			const lo = Math.floor(dist.icdf(1e-9, params, base));
			const hi = Math.ceil(dist.icdf(1 - 1e-9, params, base));
			let sum = 0;
			for (let k = lo; k <= hi; k++) sum += dist.pdf(k, params, base);
			expect(sum).toBeCloseTo(1, 6);
		});
	}
});

describe('regressions & hardening', () => {
	it('Poisson ICDF no longer underflows at large λ (was broken for λ > ~745)', () => {
		const dist = getDist('poisson');
		const params = { lambda: 5000 };
		const median = dist.icdf(0.5, params, 5000);
		expect(Math.abs(median - 5000)).toBeLessThan(3); // median ≈ λ
		const p99 = dist.icdf(0.99, params, 5000);
		// λ + z₀.₉₉·√λ ≈ 5000 + 2.326·70.7 ≈ 5164
		expect(p99).toBeGreaterThan(5100);
		expect(p99).toBeLessThan(5250);
	});

	it('Poisson CDF matches direct PMF summation at small λ', () => {
		const dist = getDist('poisson');
		const lambda = 4.2;
		let cum = 0;
		for (let k = 0; k <= 15; k++) {
			cum += Math.exp(k * Math.log(lambda) - lambda - logFact(k));
			expect(dist.cdf(k, { lambda }, lambda)).toBeCloseTo(cum, 10);
		}
	});

	it('normal sampling is reproducible across independent seeded runs (global cache bug fixed)', () => {
		const dist = getDist('normal');
		// Run A: pollute with a run of odd length under a different seed
		const rngPollute = makeRng(1);
		for (let i = 0; i < 7; i++) dist.sample({ spread: 0.1 }, 100, rngPollute);
		const rngA = makeRng(42);
		const a = dist.sample({ spread: 0.1 }, 100, rngA);
		// Run B: same seed, fresh process state
		const rngB = makeRng(42);
		const b = dist.sample({ spread: 0.1 }, 100, rngB);
		expect(a).toBe(b);
	});

	it('Student-t CDF matches the Cauchy closed form at ν=1', () => {
		const dist = getDist('student-t');
		// standard: base 0 impossible with scale=base·spread → test raw helper
		// const { studentTCDF } = require('../src/distributions/student-t');
		for (const t of [-3, -1, 0, 0.5, 1, 2, 10]) {
			expect(studentTCDF(t, 1)).toBeCloseTo(0.5 + Math.atan(t) / Math.PI, 10);
		}
		void dist;
	});

	it('Student-t ICDF matches published critical values', () => {
		// const { studentTICDF } = require('../src/distributions/student-t');
		expect(studentTICDF(0.975, 10)).toBeCloseTo(2.2281388519649385, 8);
		expect(studentTICDF(0.95, 5)).toBeCloseTo(2.015048372669157, 8);
		expect(studentTICDF(0.5, 7)).toBe(0);
	});

	it('binomial CDF matches direct PMF summation', () => {
		const dist = getDist('binomial');
		const n = 20, p = 0.37;
		let cum = 0;
		for (let k = 0; k <= n; k++) {
			cum += dist.pdf(k, { n, p }, n);
			expect(dist.cdf(k, { n, p }, n)).toBeCloseTo(cum, 10);
		}
	});

	it('bernoulli icdf honors exact boundary', () => {
		const dist = getDist('bernoulli');
		expect(dist.icdf(0.699999, { p: 0.3 }, 0.3)).toBe(0);
		expect(dist.icdf(0.700001, { p: 0.3 }, 0.3)).toBe(1);
	});

	it('degenerate inputs do not produce NaN', () => {
		expect(getDist('triangular').icdf(0.5, { min: 100, mode: 100, max: 100 }, 100)).toBe(100);
		expect(getDist('pert').icdf(0.5, { min: 100, mode: 100, max: 100 }, 100)).toBe(100);
		expect(Number.isNaN(getDist('gamma').icdf(0.5, { spread: 0.3 }, 0))).toBe(false);
		expect(Number.isNaN(getDist('lognormal').icdf(0.5, { spread: 0.3 }, 0))).toBe(false);
	});
});

const LF: number[] = [0];
function logFact(n: number): number {
	if (n < LF.length) return LF[n];
	for (let i = LF.length; i <= n; i++) LF.push(LF[i - 1] + Math.log(i));
	return LF[n];
}
