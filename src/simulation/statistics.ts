// src/simulation/statistics.ts
import type { SimStats, HistBin } from '../types';

export function percentile(sorted: number[], p: number): number {
	if (!sorted.length) return 0;
	if (sorted.length === 1) return sorted[0];
	// Linear interpolation between closest ranks (Excel PERCENTILE.INC);
	// p is clamped to [0, 100].
	const idx = Math.min(1, Math.max(0, p / 100)) * (sorted.length - 1);
	const lo = Math.floor(idx);
	const hi = Math.min(Math.ceil(idx), sorted.length - 1);
	return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Quantile of UNSORTED values, q ∈ [0,1]. Convenience wrapper. */
export function quantile(values: number[], q: number): number {
	const sorted = [...values].sort((a, b) => a - b);
	return percentile(sorted, q * 100);
}

export function mean(values: number[]): number {
	return values.reduce((s, v) => s + v, 0) / values.length;
}

/** Population standard deviation (divide by n). Matches v0.1 behavior. */
export function stdDev(values: number[], mu?: number): number {
	const m = mu ?? mean(values);
	return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length);
}

/** Sample standard deviation (divide by n−1) — matches Excel STDEV / STDEV.S. */
export function sampleStdDev(values: number[], mu?: number): number {
	if (values.length < 2) return 0;
	const m = mu ?? mean(values);
	return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1));
}

/** Coefficient of variation: stdDev / |mean|. */
export function coefficientOfVariation(values: number[]): number {
	const m = mean(values);
	return m === 0 ? 0 : stdDev(values, m) / Math.abs(m);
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

/**
 * Mean of the tail beyond a quantile. For a P&L distribution:
 *   tailMean(values, 0.05, 'lower')  = CVaR / Expected Shortfall at 95%
 *   (the average outcome across the worst 5% of scenarios).
 * 'upper' gives the average of the best tailProb fraction.
 */
export function tailMean(values: number[], tailProb = 0.05, side: 'lower' | 'upper' = 'lower'): number {
	if (!values.length) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const nTail = Math.max(1, Math.round(sorted.length * tailProb));
	let sum = 0;
	if (side === 'lower') {
		for (let i = 0; i < nTail; i++) sum += sorted[i];
	} else {
		for (let i = sorted.length - nTail; i < sorted.length; i++) sum += sorted[i];
	}
	return sum / nTail;
}

/**
 * Expected shortfall (CVaR): average of the worst `tailProb` fraction of
 * outcomes. Alias of tailMean(values, tailProb, 'lower').
 */
export function expectedShortfall(values: number[], tailProb = 0.05): number {
	return tailMean(values, tailProb, 'lower');
}

/** Fraction of samples strictly below a threshold — P(X < x). */
export function probabilityBelow(values: number[], threshold: number): number {
	if (!values.length) return 0;
	let c = 0;
	for (const v of values) if (v < threshold) c++;
	return c / values.length;
}

/** Fraction of samples strictly above a threshold — P(X > x). */
export function probabilityAbove(values: number[], threshold: number): number {
	if (!values.length) return 0;
	let c = 0;
	for (const v of values) if (v > threshold) c++;
	return c / values.length;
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
