// tests/robustness.test.ts — no silent NaN for out-of-domain params or bases.

import { describe, it, expect } from 'vitest';
import { DISTRIBUTIONS, defaultParams, makeRng, getDist } from '../src/index';

const BASES = [-100, -1, 0, 0.5, 1, 100, 1e4];
const VALUES = [-1, 0, 1e-9, 0.5, 2, 300];

describe.each(DISTRIBUTIONS.map(d => [d.id]))('%s with hostile params', distId => {
	const d = getDist(distId);
	it('icdf/cdf/pdf/sample/curve never return NaN (or out-of-range CDF)', () => {
		for (const base of BASES) {
			const variants: Record<string, number>[] = [defaultParams(distId, base)];
			for (const p of d.params)
				for (const v of VALUES) variants.push({ ...defaultParams(distId, base), [p.key]: v });
			for (const params of variants) {
				const ctx = `${JSON.stringify(params)} base=${base}`;
				for (const u of [1e-12, 0.01, 0.5, 0.99, 1 - 1e-12]) {
					expect(Number.isNaN(d.icdf(u, params, base)), `icdf ${ctx}`).toBe(false);
				}
				for (const x of [-1e3, -1, 0, 0.5, 1, 3, base, 1e3]) {
					const c = d.cdf(x, params, base);
					expect(c >= 0 && c <= 1, `cdf ${c} ${ctx}`).toBe(true);
					const f = d.pdf(x, params, base);
					expect(f >= 0, `pdf ${f} ${ctx}`).toBe(true);
				}
				const rng = makeRng(1);
				for (let i = 0; i < 5; i++) expect(Number.isNaN(d.sample(params, base, rng)), `sample ${ctx}`).toBe(false);
				for (const pt of d.curve(params, base)) {
					expect(Number.isFinite(pt.x) && !Number.isNaN(pt.y), `curve ${ctx}`).toBe(true);
				}
			}
		}
	});
});

describe('curve sizes stay bounded for huge parameters', () => {
	it('poisson λ = 1e6 and discrete-uniform over 1e6 integers', () => {
		expect(getDist('poisson').curve({ lambda: 1e6 }, 1e6).length).toBeLessThan(10_000);
		expect(getDist('discrete-uniform').curve({ min: 0, max: 1e6 }, 5e5).length).toBeLessThan(1000);
	});
});
