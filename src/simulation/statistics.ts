// src/engine/simulation/statistics.ts
import type { SimStats, HistBin, SensitivityResult } from '../types';

export function percentile(sorted: number[], p: number): number {
	if (!sorted.length) return 0;
	if (sorted.length === 1) return sorted[0];
	const idx = Math.max(0, (p / 100) * (sorted.length - 1));
	const lo = Math.floor(idx);
	const hi = Math.min(Math.ceil(idx), sorted.length - 1);
	return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function mean(values: number[]): number {
	return values.reduce((s, v) => s + v, 0) / values.length;
}

export function stdDev(values: number[], mu?: number): number {
	const m = mu ?? mean(values);
	return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length);
}

export function skewness(values: number[], mu?: number, sigma?: number): number {
	const m = mu ?? mean(values), s = sigma ?? stdDev(values, m);
	if (s === 0) return 0;
	return values.reduce((a, v) => a + ((v - m) / s) ** 3, 0) / values.length;
}

export function kurtosis(values: number[], mu?: number, sigma?: number): number {
	const m = mu ?? mean(values), s = sigma ?? stdDev(values, m);
	if (s === 0) return 0;
	return values.reduce((a, v) => a + ((v - m) / s) ** 4, 0) / values.length - 3; // excess kurtosis
}

export function histogram(values: number[], bins?: number): HistBin[] {
	if (!values.length) return [];
	const n = values.length;
	const nBins = bins ?? Math.max(10, Math.min(50, Math.round(1 + 3.322 * Math.log10(n))));
	const sorted = [...values].sort((a, b) => a - b);
	const lo = sorted[0], hi = sorted[n - 1];
	const width = (hi - lo) / nBins || 1;
	const counts = new Array(nBins).fill(0);
	for (const v of sorted) counts[Math.min(Math.floor((v - lo) / width), nBins - 1)]++;
	return counts.map((count, i) => ({ bin: lo + i * width, count, freq: count / n }));
}

export function computeStats(
	values: number[]
): Omit<SimStats, 'sensitivity' | 'rawSamples' | 'inputSamples'> {
	const sorted = [...values].sort((a, b) => a - b);
	const mu = mean(values);
	const sigma = stdDev(values, mu);
	return {
		p10: percentile(sorted, 10),
		p50: percentile(sorted, 50),
		p90: percentile(sorted, 90),
		mean: mu,
		stdDev: sigma,
		min: sorted[0],
		max: sorted[sorted.length - 1],
		skewness: skewness(values, mu, sigma),
		kurtosis: kurtosis(values, mu, sigma),
		histogram: histogram(values),
	};
}