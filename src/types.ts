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
	params: ParamDef[];
	sample: (params: InputParams, base: number, rng: RngFn) => number;
	pdf: (x: number, params: InputParams, base: number) => number;
	curve: (params: InputParams, base: number) => Point[];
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