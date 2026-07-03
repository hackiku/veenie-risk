// src/simulation/sensitivity.ts
import type { SensitivityResult } from '../types';

export function rank(values: number[]): number[] {
	const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
	const ranks = new Array(values.length);
	let i = 0;
	while (i < indexed.length) {
		let j = i;
		while (j < indexed.length - 1 && indexed[j].v === indexed[j + 1].v) j++;
		const avg = (i + j) / 2 + 1;
		for (let k = i; k <= j; k++) ranks[indexed[k].i] = avg;
		i = j + 1;
	}
	return ranks;
}

export function pearson(x: number[], y: number[]): number {
	const n = x.length;
	const mx = x.reduce((s, v) => s + v, 0) / n;
	const my = y.reduce((s, v) => s + v, 0) / n;
	let num = 0, dx2 = 0, dy2 = 0;
	for (let i = 0; i < n; i++) {
		const xi = x[i] - mx, yi = y[i] - my;
		num += xi * yi; dx2 += xi * xi; dy2 += yi * yi;
	}
	const denom = Math.sqrt(dx2 * dy2);
	return denom === 0 ? 0 : num / denom;
}

/** Spearman rank correlation between two series. */
export function spearman(x: number[], y: number[]): number {
	return pearson(rank(x), rank(y));
}

export function spearmanSensitivity(
	inputSamples: number[][],
	outputSamples: number[],
	inputMeta: { id: string; label: string }[]
): SensitivityResult[] {
	const outputRank = rank(outputSamples);
	const correlations = inputMeta.map((meta, col) => {
		const colSamples = inputSamples.map(row => row[col]);
		const rho = pearson(rank(colSamples), outputRank);
		return { inputId: meta.id, inputLabel: meta.label, correlation: rho };
	});
	const totalAbs = correlations.reduce((s, c) => s + Math.abs(c.correlation), 0) || 1;
	return correlations
		.map(c => ({ ...c, absCorrPct: (Math.abs(c.correlation) / totalAbs) * 100 }))
		.sort((a, b) => b.absCorrPct - a.absCorrPct);
}

/**
 * Contribution to variance: squared rank correlations, normalized to 100%.
 * The tornado-chart companion metric @RISK reports.
 */
export function contributionToVariance(
	inputSamples: number[][],
	outputSamples: number[],
	inputMeta: { id: string; label: string }[]
): SensitivityResult[] {
	const outputRank = rank(outputSamples);
	const rhos = inputMeta.map((meta, col) => {
		const colSamples = inputSamples.map(row => row[col]);
		const rho = pearson(rank(colSamples), outputRank);
		return { inputId: meta.id, inputLabel: meta.label, correlation: rho };
	});
	const totalSq = rhos.reduce((s, c) => s + c.correlation * c.correlation, 0) || 1;
	return rhos
		.map(c => ({ ...c, absCorrPct: (c.correlation * c.correlation / totalSq) * 100 }))
		.sort((a, b) => b.absCorrPct - a.absCorrPct);
}
