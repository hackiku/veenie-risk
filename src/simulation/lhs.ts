// src/simulation/lhs.ts
//
// Latin Hypercube Sampling.
//
// Divide [0,1) into nSims equal strata per dimension; draw exactly one
// uniform inside each stratum; shuffle stratum order independently per
// dimension. Every marginal is guaranteed even coverage of its full range,
// which cuts the variance of estimated means/percentiles dramatically vs
// plain Monte Carlo at the same iteration count (typically a 2–10× effective
// speedup). This is what @RISK and Crystal Ball run by default.

import type { RngFn } from '../types';

/** Fisher–Yates shuffled index array [0..n-1]. */
export function shuffledIndices(n: number, rng: RngFn): Uint32Array {
	const idx = new Uint32Array(n);
	for (let i = 0; i < n; i++) idx[i] = i;
	for (let i = n - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		const t = idx[i];
		idx[i] = idx[j];
		idx[j] = t;
	}
	return idx;
}

/**
 * nSims × nDims matrix of LHS uniforms.
 * Column j contains exactly one value in each stratum [k/n, (k+1)/n).
 */
export function lhsUniform(nSims: number, nDims: number, rng: RngFn): Float64Array[] {
	const rows: Float64Array[] = Array.from({ length: nSims }, () => new Float64Array(nDims));
	for (let j = 0; j < nDims; j++) {
		const perm = shuffledIndices(nSims, rng);
		for (let i = 0; i < nSims; i++) {
			rows[i][j] = (perm[i] + rng()) / nSims;
		}
	}
	return rows;
}
