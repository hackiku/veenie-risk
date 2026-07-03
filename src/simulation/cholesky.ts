// src/simulation/cholesky.ts

/**
 * Performs Cholesky decomposition on a positive-definite correlation matrix.
 * Returns the lower triangular matrix L, such that L * L^T = Matrix.
 * Returns null if the matrix is not positive-definite (impossible correlations).
 */
export function cholesky(matrix: number[][]): number[][] | null {
	const n = matrix.length;
	const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

	for (let i = 0; i < n; i++) {
		for (let j = 0; j <= i; j++) {
			let sum = 0;
			for (let k = 0; k < j; k++) {
				sum += L[i][k] * L[j][k];
			}
			if (i === j) {
				const val = matrix[i][i] - sum;
				// If val <= 0, the matrix is not positive-definite (user entered impossible correlation logic)
				if (val <= 0) return null;
				L[i][j] = Math.sqrt(val);
			} else {
				L[i][j] = (1.0 / L[j][j]) * (matrix[i][j] - sum);
			}
		}
	}
	return L;
}

/** True iff the matrix admits a Cholesky factorization. */
export function isPositiveDefinite(matrix: number[][]): boolean {
	return cholesky(matrix) !== null;
}

export interface CholeskyRepairResult {
	L: number[][] | null;
	/** Shrinkage λ applied: C' = (1−λ)·C + λ·I. 0 means no repair was needed. */
	shrinkage: number;
}

/**
 * Cholesky with automatic repair. If the user-entered correlation matrix is
 * not positive-definite (a very common state when hand-editing pairwise
 * correlations), shrink it toward the identity — C' = (1−λ)C + λI — with
 * progressively larger λ until it factors. This preserves the SIGN and
 * relative ordering of every correlation while making the matrix feasible,
 * which beats silently dropping correlation entirely.
 */
export function choleskyWithRepair(matrix: number[][]): CholeskyRepairResult {
	const direct = cholesky(matrix);
	if (direct) return { L: direct, shrinkage: 0 };

	const n = matrix.length;
	const lambdas = [1e-10, 1e-8, 1e-6, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.2, 0.35, 0.5];
	for (const lam of lambdas) {
		const repaired: number[][] = Array.from({ length: n }, (_, i) =>
			Array.from({ length: n }, (_, j) =>
				i === j ? 1 : (1 - lam) * matrix[i][j]
			)
		);
		const L = cholesky(repaired);
		if (L) return { L, shrinkage: lam };
	}
	return { L: null, shrinkage: 1 };
}

/** Forward substitution: solve L·x = b for lower-triangular L. */
export function forwardSolve(L: number[][], b: Float64Array | number[]): Float64Array {
	const n = L.length;
	const x = new Float64Array(n);
	for (let i = 0; i < n; i++) {
		let sum = b[i];
		for (let k = 0; k < i; k++) sum -= L[i][k] * x[k];
		x[i] = sum / L[i][i];
	}
	return x;
}
