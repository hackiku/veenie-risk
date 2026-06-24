// src/engine/simulation/cholesky.ts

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