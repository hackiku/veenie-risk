// src/norta.ts
import { sampleNormal, normalCDF } from './distributions/normal';
import { cholesky } from './simulation/cholesky';
import { makeRngFromSeed } from './simulation/rng';
import { getDist } from './distributions/registry';

export interface NortaVariable {
	distId: string;
	params: Record<string, number>;
	base: number;
}

/**
 * Generates a matrix of correlated samples using the NORTA method.
 * Returns a 2D array [nSims][nInputs].
 */
export function generateCorrelatedSamples(
	nSims: number,
	variables: NortaVariable[],
	correlationMatrix?: number[][],
	seed: string = ''
): Float64Array[] {
	const rng = makeRngFromSeed(seed);
	const nInputs = variables.length;

	// 1. Independent standard normals
	const Z = Array.from({ length: nSims }, () => new Float64Array(nInputs));
	for (let i = 0; i < nSims; i++) {
		for (let j = 0; j < nInputs; j++) {
			Z[i][j] = sampleNormal(0, 1, rng);
		}
	}

	// 2. Cholesky decomposition
	const L = correlationMatrix ? cholesky(correlationMatrix) : null;
	if (correlationMatrix && !L) {
		console.warn("@veenie/risk: Correlation matrix is not positive-definite. Falling back to independent variables.");
	}

	// 3 & 4. Apply correlation and Inverse CDF
	const samples = Array.from({ length: nSims }, () => new Float64Array(nInputs));

	for (let i = 0; i < nSims; i++) {
		for (let j = 0; j < nInputs; j++) {
			let zVal = Z[i][j];
			if (L) {
				zVal = 0;
				for (let k = 0; k <= j; k++) zVal += L[j][k] * Z[i][k];
			}
			// Convert Z-score to Probability [0, 1]
			const prob = Math.max(1e-9, Math.min(1 - 1e-9, normalCDF(zVal, 0, 1)));
			// Sample specific distribution
			samples[i][j] = getDist(variables[j].distId).icdf(prob, variables[j].params, variables[j].base);
		}
	}

	return samples;
}