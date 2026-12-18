// tests/correlation-repair.test.ts — regression tests from the 0.2.x hardening pass.

import { describe, it, expect } from 'vitest';
import {
	choleskyWithRepair,
	generateCorrelatedSamples,
	spearman,
} from '../src/index';

// ── Correlation repair ───────────────────────────────────────────────────────

describe('non-PD correlation repair always succeeds', () => {
	const equicorr = (k: number, r: number) =>
		Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : r)));

	it('repairs strongly negative equicorrelation (used to give up past 50% shrinkage)', () => {
		for (const [k, r] of [[4, -0.9], [6, -0.5], [10, -0.9999]] as const) {
			const { L, shrinkage } = choleskyWithRepair(equicorr(k, r));
			expect(L).not.toBeNull();
			expect(shrinkage).toBeGreaterThan(0);
			expect(shrinkage).toBeLessThan(1);
			// minimal repair: the smallest feasible λ for equicorrelation is
			// λ* = −(1+(k−1)r) / ((k−1)(−r))… just check it's close to minimal.
			const minEig = 1 + (k - 1) * r;
			const lamStar = -minEig / (1 - minEig);
			expect(shrinkage).toBeGreaterThanOrEqual(lamStar);
			expect(shrinkage).toBeLessThan(lamStar + 0.01);
		}
	});

	it('sampling with an infeasible matrix still induces the requested sign', () => {
		const vars = Array.from({ length: 4 }, () => ({ distId: 'normal', params: { spread: 0.1 }, base: 100 }));
		const orig = console.warn;
		console.warn = () => {};
		try {
			for (const opts of [{}, { method: 'lhs' as const }]) {
				const S = generateCorrelatedSamples(4000, vars, equicorr(4, -0.9), 'neg', opts);
				const rho = spearman(S.map(r => r[0]), S.map(r => r[1]));
				expect(rho).toBeLessThan(-0.2);
			}
		} finally {
			console.warn = orig;
		}
	});
});
