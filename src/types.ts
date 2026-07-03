// src/types.ts
export type RngFn = () => number;
export interface Point { x: number; y: number; }

export interface ParamDef {
	key: string;
	label: string;
	hint?: string;
	default: (base: number) => number;
	min?: number;
	max?: number;
	step?: number;
	format?: 'percent' | 'absolute' | 'integer';
}

export type InputParams = Record<string, number>;
export type DistributionTier = 'free' | 'pro';

export interface DistributionDef {
	id: string;
	label: string;
	tier: DistributionTier;
	hint: string;
	/** True for integer-valued distributions (pdf is a PMF). */
	discrete?: boolean;
	params: ParamDef[];
	sample: (params: InputParams, base: number, rng: RngFn) => number;
	pdf: (x: number, params: InputParams, base: number) => number;
	/**
	 * Cumulative distribution function P(X ≤ x).
	 * For discrete distributions x is floored to the nearest integer.
	 * Enables "probability of exceeding target" features in the app.
	 */
	cdf: (x: number, params: InputParams, base: number) => number;
	curve: (params: InputParams, base: number) => Point[];
	/**
	 * Inverse CDF (quantile function). p ∈ (0, 1).
	 * For discrete distributions: smallest k with CDF(k) ≥ p
	 * (the standard right-continuous generalized inverse).
	 */
	icdf: (p: number, params: InputParams, base: number) => number;
}

export interface HistBin { bin: number; count: number; freq: number; }

export interface SensitivityResult {
	inputId: string;
	inputLabel: string;
	correlation: number;
	absCorrPct: number;
}

export interface SimStats {
	p10: number;
	p50: number;
	p90: number;
	mean: number;
	stdDev: number;
	min: number;
	max: number;
	skewness: number;
	kurtosis: number;
	histogram: HistBin[];
	errors?: number;
	sensitivity?: SensitivityResult[];
	rawSamples?: number[];
	inputSamples?: number[][];
}

/** Sampling strategy options for generateCorrelatedSamples. */
export interface SamplingOptions {
	/**
	 * 'random' — plain Monte Carlo (default, backward compatible).
	 * 'lhs'    — Latin Hypercube Sampling: stratifies each marginal so the
	 *            full range is covered evenly. Converges 2–10× faster on
	 *            means/percentiles for the same iteration count.
	 */
	method?: 'random' | 'lhs';
	/**
	 * How correlation is induced.
	 * 'gaussian'     — Gaussian copula (NORTA): correlate standard normals
	 *                  via Cholesky, then inverse-transform. Default for
	 *                  method 'random' (matches previous behavior).
	 * 'iman-conover' — rank reordering (the @RISK approach): marginals are
	 *                  preserved EXACTLY (including LHS stratification) and
	 *                  rank correlation matches the target. Default for
	 *                  method 'lhs' when a correlation matrix is provided.
	 */
	copula?: 'gaussian' | 'iman-conover';
	/**
	 * Interpretation of the user's correlation matrix.
	 * 'pearson'  — entries applied directly to the underlying normals
	 *              (previous behavior, default).
	 * 'spearman' — entries are rank correlations; converted to the
	 *              equivalent normal-Pearson via ρ = 2·sin(π·ρₛ/6).
	 */
	correlationInput?: 'pearson' | 'spearman';
}
