// tests/special.test.ts — special functions vs known reference values
import { describe, it, expect } from 'vitest';
import {
	logGamma, gammaP, gammaQ, erf, erfc, regularizedIncompleteBeta,
} from '../src/math/special';
import { normalCDF, normalICDF } from '../src/distributions/normal';

describe('logGamma', () => {
	it('matches known values', () => {
		expect(logGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 10); // Γ(1/2)=√π
		expect(logGamma(1)).toBeCloseTo(0, 10);
		expect(logGamma(2)).toBeCloseTo(0, 10);
		expect(logGamma(5)).toBeCloseTo(Math.log(24), 9); // Γ(5)=4!
		expect(logGamma(10)).toBeCloseTo(Math.log(362880), 8);
	});
});

describe('incomplete gamma', () => {
	it('gammaP(1, x) = 1 − e^{−x} (exponential CDF identity)', () => {
		for (const x of [0.1, 0.5, 1, 2, 5, 10]) {
			expect(gammaP(1, x)).toBeCloseTo(1 - Math.exp(-x), 12);
		}
	});
	it('P + Q = 1', () => {
		for (const a of [0.5, 1, 3, 10, 100]) {
			for (const x of [0.1, 1, 5, 50, 150]) {
				expect(gammaP(a, x) + gammaQ(a, x)).toBeCloseTo(1, 12);
			}
		}
	});
	it('boundaries', () => {
		expect(gammaP(3, 0)).toBe(0);
		expect(gammaP(3, Infinity)).toBe(1);
		expect(gammaQ(3, 0)).toBe(1);
	});
});

describe('erf / erfc', () => {
	it('matches Abramowitz & Stegun table values', () => {
		expect(erf(0)).toBe(0);
		expect(erf(0.5)).toBeCloseTo(0.5204998778130465, 12);
		expect(erf(1)).toBeCloseTo(0.8427007929497149, 12);
		expect(erf(2)).toBeCloseTo(0.9953222650189527, 12);
		expect(erf(-1)).toBeCloseTo(-0.8427007929497149, 12);
	});
	it('erfc is accurate deep in the tail (relative accuracy)', () => {
		// erfc(5) = 1.5374597944280349e-12
		expect(erfc(5) / 1.5374597944280349e-12).toBeCloseTo(1, 8);
		// erfc(8) = 1.1224297172982928e-29
		expect(erfc(8) / 1.1224297172982928e-29).toBeCloseTo(1, 6);
	});
});

describe('normal CDF / ICDF', () => {
	it('matches standard normal table to high precision', () => {
		expect(normalCDF(0, 0, 1)).toBeCloseTo(0.5, 14);
		expect(normalCDF(1, 0, 1)).toBeCloseTo(0.8413447460685429, 12);
		expect(normalCDF(1.959963984540054, 0, 1)).toBeCloseTo(0.975, 12);
		expect(normalCDF(-2.326347874040841, 0, 1)).toBeCloseTo(0.01, 12);
	});
	it('tail relative accuracy: Φ(−8) ≈ 6.2210e-16', () => {
		expect(normalCDF(-8, 0, 1) / 6.220960574271786e-16).toBeCloseTo(1, 6);
	});
	it('ICDF ∘ CDF round-trip to near machine precision', () => {
		for (const z of [-6, -3, -1.2345, -0.1, 0, 0.5, 1.96, 4, 6]) {
			expect(normalICDF(normalCDF(z, 0, 1), 0, 1)).toBeCloseTo(z, 7);
		}
	});
	it('CDF ∘ ICDF round-trip over a probability grid', () => {
		for (let i = 1; i < 1000; i++) {
			const p = i / 1000;
			expect(normalCDF(normalICDF(p, 0, 1), 0, 1)).toBeCloseTo(p, 12);
		}
	});
	it('handles location-scale', () => {
		expect(normalICDF(0.975, 100, 10)).toBeCloseTo(100 + 10 * 1.959963984540054, 8);
	});
	it('edge probabilities', () => {
		expect(normalICDF(0, 0, 1)).toBe(-Infinity);
		expect(normalICDF(1, 0, 1)).toBe(Infinity);
	});
});

describe('regularized incomplete beta', () => {
	it('I_x(1,1) = x (uniform identity)', () => {
		for (const x of [0.1, 0.25, 0.5, 0.9]) {
			expect(regularizedIncompleteBeta(1, 1, x)).toBeCloseTo(x, 12);
		}
	});
	it('symmetry I_x(a,b) = 1 − I_{1−x}(b,a)', () => {
		for (const [a, b, x] of [[2, 5, 0.3], [0.5, 0.5, 0.7], [10, 3, 0.85]]) {
			expect(regularizedIncompleteBeta(a, b, x)).toBeCloseTo(
				1 - regularizedIncompleteBeta(b, a, 1 - x), 12
			);
		}
	});
	it('I_x(1/2,1/2) = (2/π)·arcsin(√x) (arcsine law)', () => {
		for (const x of [0.1, 0.5, 0.9]) {
			expect(regularizedIncompleteBeta(0.5, 0.5, x)).toBeCloseTo(
				(2 / Math.PI) * Math.asin(Math.sqrt(x)), 10
			);
		}
	});
});
