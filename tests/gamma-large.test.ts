// tests/gamma-large.test.ts — regression tests from the 0.2.x hardening pass.

import { describe, it, expect } from 'vitest';
import {
	getDist,
	gammaP,
	gammaQ,
	logGamma,
	poissonCDF,
	poissonICDF,
} from '../src/index';

// ── Incomplete gamma for large shape ─────────────────────────────────────────

/** Brute-force series reference for P(a,x): no iteration cap. */
function gammaPRef(a: number, x: number): number {
	let ap = a;
	let sum = 1 / a;
	let del = sum;
	for (let i = 0; i < 10_000_000; i++) {
		ap++;
		del *= x / ap;
		sum += del;
		if (Math.abs(del) < Math.abs(sum) * 1e-17) break;
	}
	return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
}

describe('incomplete gamma at large shape', () => {
	it('P(a, x) is accurate below the mean for a = 1e4 … 1e6 (series used to stop at 1000 terms)', () => {
		for (const a of [1e4, 1e5, 1e6]) {
			for (const z of [-3, -1, -0.25]) {
				const x = a + z * Math.sqrt(a);
				expect(Math.abs(gammaP(a, x) - gammaPRef(a, x))).toBeLessThan(1e-7);
			}
		}
	});

	it('P + Q = 1 and P is continuous across the series / continued-fraction switch', () => {
		for (const a of [50, 900, 5e3, 2e5, 1e6, 1e8]) {
			for (const dx of [-2, -0.5, 0, 0.999, 1, 1.001, 3]) {
				const x = a + dx;
				expect(gammaP(a, x) + gammaQ(a, x)).toBeCloseTo(1, 12);
			}
			const below = gammaP(a, a + 1 - 1e-9);
			const above = gammaP(a, a + 1 + 1e-9);
			expect(Math.abs(above - below)).toBeLessThan(1e-8);
		}
	});

	it('matches high-precision reference values (mpmath, 30 digits)', () => {
		const cases: [number, number, number][] = [
			// [a, x, P(a,x)]
			[600, 600, 0.50542896687961261903],
			[2000, 1900, 0.011695820381150113408],
			[8000, 7600, 2.7443967752324570381e-6],
			[1e4, 1e4, 0.50132980833995520038],
			[1e5, 99000, 0.00075741992117476797412],
			[1e5, 1e5, 0.50042052211036517669],
			[1e6, 999000, 0.15865521357430365246],
			[1e6, 1001000, 0.84134478636834029163],
		];
		for (const [a, x, P] of cases) {
			expect(Math.abs(gammaP(a, x) - P) / Math.min(P, 1 - P)).toBeLessThan(1e-11);
			expect(Math.abs(gammaQ(a, x) - (1 - P)) / Math.min(P, 1 - P)).toBeLessThan(1e-11);
		}
	});

	it('logGamma is accurate to ~1e-15 (old 6-term Lanczos was ~1e-10)', () => {
		const cases: [number, number][] = [
			[0.1, 2.252712651734205902006],
			[0.5, 0.5723649429247000870717],
			[2.5, 0.2846828704729191596325],
			[7.3, 7.147892523022248692104],
			[15.01, 25.21796809547518671895],
			[1000, 5905.220423209181211826],
		];
		for (const [z, ref] of cases) {
			expect(Math.abs(logGamma(z) - ref) / Math.max(1, Math.abs(ref))).toBeLessThan(2e-15);
		}
		expect(logGamma(1)).toBeCloseTo(0, 15);
		expect(logGamma(2)).toBeCloseTo(0, 15);
	});

	it('Poisson CDF/ICDF are right at λ = 1e6 (upper half used to be off by ~0.02)', () => {
		const lambda = 1e6;
		// mpmath: Q(1e6 + 1001, 1e6) = 0.84146567096342815212
		expect(poissonCDF(lambda + 1000, lambda)).toBeCloseTo(0.84146567096342815212, 10);
		const median = poissonICDF(0.5, lambda);
		expect(Math.abs(median - lambda)).toBeLessThan(2);
		const p90 = poissonICDF(0.9, lambda);
		// λ + 1.2816·1000
		expect(Math.abs(p90 - (lambda + 1281.55))).toBeLessThan(3);
	});

	it('Gamma with tiny spread (shape 1e6) stays centred', () => {
		const g = getDist('gamma');
		const p = { spread: 0.001 };
		expect(g.cdf(100, p, 100)).toBeCloseTo(0.5, 2);
		expect(g.icdf(0.5, p, 100)).toBeCloseTo(100, 1);
		expect(g.icdf(0.8413447460685429, p, 100)).toBeCloseTo(100.1, 2);
	});
});
