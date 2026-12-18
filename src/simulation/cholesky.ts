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
 * the smallest λ (to within ~1e-3 relative) that makes it factor. This
 * preserves the SIGN and relative ordering of every correlation while making
 * the matrix feasible, which beats silently dropping correlation entirely.
 *
 * For any symmetric matrix with unit diagonal some λ < 1 always works, so
 * `L` is only null if the input contains non-finite values.
 */
export function choleskyWithRepair(matrix: number[][]): CholeskyRepairResult {
	const direct = cholesky(matrix);
	if (direct) return { L: direct, shrinkage: 0 };

	const n = matrix.length;
	const shrink = (lam: number) =>
		cholesky(
			Array.from({ length: n }, (_, i) =>
				Array.from({ length: n }, (_, j) => (i === j ? 1 : (1 - lam) * matrix[i][j]))
			)
		);

	// Coarse scan for the first feasible λ (cheap, keeps tiny repairs tiny).
	const grid = [1e-10, 1e-8, 1e-6, 1e-4, 1e-3, 0.01, 0.05, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.95, 0.99, 0.999];
	let lo = 0;
	let hi = -1;
	let L: number[][] | null = null;
	for (const lam of grid) {
		L = shrink(lam);
		if (L) { hi = lam; break; }
		lo = lam;
	}
	if (hi < 0) {
		// Still infeasible at λ = 0.999: bisect toward 1 (λ = 1 is the identity).
		hi = 1;
		L = null;
		for (let i = 0; i < 60 && !L; i++) {
			const lam = 1 - (1 - lo) / 2;
			const cand = shrink(lam);
			if (cand) { hi = lam; L = cand; } else lo = lam;
		}
		if (!L) return { L: null, shrinkage: 1 };
	}
	// Refine between the last infeasible and first feasible λ.
	for (let i = 0; i < 30 && hi - lo > 1e-3 * hi; i++) {
		const mid = 0.5 * (lo + hi);
		const cand = shrink(mid);
		if (cand) { hi = mid; L = cand; } else lo = mid;
	}
	return { L, shrinkage: hi };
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
