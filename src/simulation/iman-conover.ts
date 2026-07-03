// src/simulation/iman-conover.ts
//
// Iman–Conover (1982) rank-correlation induction — the method @RISK uses.
//
// Given a sample matrix with the desired MARGINALS already drawn (each
// column independently — e.g. via LHS), reorder the values within each
// column so that the columns' rank correlation matches a target matrix.
//
// Key property: the marginal distributions are preserved EXACTLY (values are
// only permuted, never changed), so LHS stratification survives intact.
// This is impossible with the Gaussian-copula/Cholesky route, which mixes
// values across dimensions and destroys stratification.
//
// Algorithm:
//   1. Build a score matrix M (n×k): each column is a random permutation of
//      van der Waerden scores aᵢ = Φ⁻¹(i/(n+1)).
//   2. Let T = corr(M) and factor T = Q·Qᵀ, target C = P·Pᵀ (Cholesky).
//   3. M* = M·Q⁻ᵀ·Pᵀ now has sample correlation ≈ C exactly (up to the
//      rank/linear distinction).
//   4. Rank-match: within each column, reorder the actual samples so their
//      ranks equal the ranks of M*'s corresponding column.

import type { RngFn } from '../types';
import { cholesky, choleskyWithRepair, forwardSolve } from './cholesky';
import { normalICDF } from '../distributions/normal';
import { shuffledIndices } from './lhs';

function columnCorrelation(M: Float64Array[], k: number): number[][] {
	const n = M.length;
	const means = new Float64Array(k);
	for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) means[j] += M[i][j];
	for (let j = 0; j < k; j++) means[j] /= n;

	const cov: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
	for (let i = 0; i < n; i++) {
		for (let a = 0; a < k; a++) {
			const da = M[i][a] - means[a];
			for (let b = a; b < k; b++) {
				cov[a][b] += da * (M[i][b] - means[b]);
			}
		}
	}
	const corr: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
	for (let a = 0; a < k; a++) {
		for (let b = a; b < k; b++) {
			const c = cov[a][b] / Math.sqrt(cov[a][a] * cov[b][b]);
			corr[a][b] = c;
			corr[b][a] = c;
		}
	}
	return corr;
}

/**
 * Reorder each column of `samples` in place-preserving fashion so column
 * rank correlations approximate `targetCorr`. Marginals are preserved
 * exactly. Returns a NEW matrix (input is not mutated).
 *
 * If the target (even after repair) cannot be factored, the input is
 * returned unchanged.
 */
export function imanConover(
	samples: Float64Array[],
	targetCorr: number[][],
	rng: RngFn
): Float64Array[] {
	const n = samples.length;
	if (n < 3) return samples;
	const k = targetCorr.length;

	const { L: P } = choleskyWithRepair(targetCorr);
	if (!P) return samples;

	// 1. Van der Waerden scores
	const scores = new Float64Array(n);
	for (let i = 0; i < n; i++) scores[i] = normalICDF((i + 1) / (n + 1), 0, 1);

	// Random permutation per column
	const M: Float64Array[] = Array.from({ length: n }, () => new Float64Array(k));
	for (let j = 0; j < k; j++) {
		const perm = shuffledIndices(n, rng);
		for (let i = 0; i < n; i++) M[i][j] = scores[perm[i]];
	}

	// 2. Decorrelate M's incidental correlation, then impose target
	const T = columnCorrelation(M, k);
	const Q = cholesky(T);
	// If T isn't PD (pathological tiny n), fall back to raw scores
	const Mstar: Float64Array[] = Array.from({ length: n }, () => new Float64Array(k));
	for (let i = 0; i < n; i++) {
		const w = Q ? forwardSolve(Q, M[i]) : M[i]; // w = Q⁻¹·m
		for (let j = 0; j < k; j++) {
			let t = 0;
			for (let l = 0; l <= j; l++) t += P[j][l] * w[l];
			Mstar[i][j] = t;
		}
	}

	// 3. Rank-match each column
	const out: Float64Array[] = Array.from({ length: n }, () => new Float64Array(k));
	const order = new Array<number>(n);
	for (let j = 0; j < k; j++) {
		// indices of Mstar column j sorted ascending
		for (let i = 0; i < n; i++) order[i] = i;
		order.sort((a, b) => Mstar[a][j] - Mstar[b][j]);
		// sorted copy of the actual samples in column j
		const col = new Float64Array(n);
		for (let i = 0; i < n; i++) col[i] = samples[i][j];
		col.sort();
		// smallest sample goes to the row holding the smallest score, etc.
		for (let m = 0; m < n; m++) out[order[m]][j] = col[m];
	}
	return out;
}
