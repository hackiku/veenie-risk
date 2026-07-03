// src/norta.ts
//
// Correlated sampling orchestrator.
//
// Default path (backward compatible): plain Monte Carlo + Gaussian copula
// (NORTA — NORmal To Anything): draw standard normals, correlate via
// Cholesky, map through Φ to uniforms, then through each marginal's
// inverse CDF.
//
// Pro paths via SamplingOptions:
//   { method: 'lhs' }                        — Latin Hypercube (variance reduction)
//   { method: 'lhs' } + correlation matrix   — LHS + Iman–Conover rank
//                                              reordering (the @RISK recipe:
//                                              marginals & stratification
//                                              preserved exactly)
//   { correlationInput: 'spearman' }         — treat matrix entries as rank
//                                              correlations; converted with
//                                              ρ = 2·sin(π·ρₛ/6)

import { normalCDF, normalICDF } from './distributions/normal';
import { choleskyWithRepair } from './simulation/cholesky';
import { makeRngFromSeed } from './simulation/rng';
import { getDist } from './distributions/registry';
import { lhsUniform } from './simulation/lhs';
import { imanConover } from './simulation/iman-conover';
import type { SamplingOptions } from './types';
export type { SamplingOptions };

export interface NortaVariable {
	distId: string;
	params: Record<string, number>;
	base: number;
}

const P_EPS = 1e-12;
const clampP = (p: number) => Math.max(P_EPS, Math.min(1 - P_EPS, p));

/**
 * Validate + normalize a user correlation matrix:
 * force unit diagonal, symmetrize (average), clamp off-diagonals to
 * (−0.9999, 0.9999), optionally convert Spearman → normal-Pearson.
 * Returns null (→ independent sampling) if dimensions are wrong.
 */
export function normalizeCorrelationMatrix(
	matrix: number[][],
	k: number,
	correlationInput: 'pearson' | 'spearman'
): number[][] | null {
	if (!Array.isArray(matrix) || matrix.length !== k) return null;
	for (const row of matrix) if (!Array.isArray(row) || row.length !== k) return null;

	const C: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
	for (let i = 0; i < k; i++) {
		C[i][i] = 1;
		for (let j = i + 1; j < k; j++) {
			let r = ((matrix[i][j] ?? 0) + (matrix[j][i] ?? 0)) / 2;
			if (!Number.isFinite(r)) r = 0;
			r = Math.max(-0.9999, Math.min(0.9999, r));
			if (correlationInput === 'spearman') {
				// Exact Spearman ↔ Pearson relationship for the Gaussian copula
				r = 2 * Math.sin((Math.PI * r) / 6);
			}
			C[i][j] = r;
			C[j][i] = r;
		}
	}
	return C;
}

/** True if any off-diagonal entry is non-zero (i.e. correlation actually requested). */
function hasCorrelation(C: number[][]): boolean {
	for (let i = 0; i < C.length; i++)
		for (let j = i + 1; j < C.length; j++)
			if (C[i][j] !== 0) return true;
	return false;
}

/**
 * Generates a matrix of correlated samples. Returns [nSims][nInputs].
 *
 * Backward compatible: calling with (nSims, variables, corr?, seed?) behaves
 * like v0.1 (plain MC + Gaussian copula), with two deliberate fixes:
 *   1. Non-PD correlation matrices are REPAIRED (shrunk toward identity)
 *      instead of silently dropped.
 *   2. The stateful normal cache is gone, so seeded runs are reproducible
 *      regardless of what ran before them in the same process.
 */
export function generateCorrelatedSamples(
	nSims: number,
	variables: NortaVariable[],
	correlationMatrix?: number[][],
	seed: string = '',
	options: SamplingOptions = {}
): Float64Array[] {
	const rng = makeRngFromSeed(seed);
	const k = variables.length;
	const method = options.method ?? 'random';
	const correlationInput = options.correlationInput ?? 'pearson';

	const dists = variables.map(v => getDist(v.distId));

	let C = correlationMatrix
		? normalizeCorrelationMatrix(correlationMatrix, k, correlationInput)
		: null;
	if (correlationMatrix && !C) {
		console.warn('@veenie/risk: correlation matrix has wrong dimensions — ignoring it.');
	}
	if (C && !hasCorrelation(C)) C = null;

	const copula = options.copula ?? (method === 'lhs' ? 'iman-conover' : 'gaussian');

	// 1. Base uniforms — plain MC or Latin Hypercube
	let U: Float64Array[];
	if (method === 'lhs') {
		U = lhsUniform(nSims, k, rng);
	} else {
		U = Array.from({ length: nSims }, () => new Float64Array(k));
		for (let i = 0; i < nSims; i++)
			for (let j = 0; j < k; j++) U[i][j] = rng();
	}

	// 2. Gaussian-copula correlation (transforms the uniforms BEFORE the
	//    marginal inverse transform). Skipped for Iman–Conover.
	if (C && copula === 'gaussian') {
		const { L, shrinkage } = choleskyWithRepair(C);
		if (!L) {
			console.warn(
				'@veenie/risk: correlation matrix is not positive-definite and could not be repaired. Falling back to independent variables.'
			);
		} else {
			if (shrinkage > 0) {
				console.warn(
					`@veenie/risk: correlation matrix was not positive-definite; repaired by shrinking ${(shrinkage * 100).toFixed(2)}% toward independence.`
				);
			}
			const z = new Float64Array(k);
			for (let i = 0; i < nSims; i++) {
				for (let j = 0; j < k; j++) z[j] = normalICDF(clampP(U[i][j]), 0, 1);
				for (let j = k - 1; j >= 0; j--) {
					let mixed = 0;
					for (let l = 0; l <= j; l++) mixed += L[j][l] * z[l];
					U[i][j] = clampP(normalCDF(mixed, 0, 1));
				}
			}
		}
	}

	// 3. Marginal inverse transforms
	let samples: Float64Array[] = Array.from({ length: nSims }, () => new Float64Array(k));
	for (let i = 0; i < nSims; i++) {
		for (let j = 0; j < k; j++) {
			samples[i][j] = dists[j].icdf(clampP(U[i][j]), variables[j].params, variables[j].base);
		}
	}

	// 4. Iman–Conover rank reordering (preserves marginals + LHS strata exactly)
	if (C && copula === 'iman-conover') {
		samples = imanConover(samples, C, rng);
	}

	return samples;
}
