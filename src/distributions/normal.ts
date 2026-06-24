// engine/src/distributions/normal.ts
import type { DistributionDef, Point, RngFn } from '../types';

let nextZ: number | null = null;
export function resetNormalCache() { nextZ = null; }

export function sampleNormal(mean: number, std: number, rng: RngFn): number {
	if (nextZ !== null) {
		const z = nextZ; nextZ = null;
		return mean + z * std;
	}
	let u, v, s;
	do {
		u = 2.0 * rng() - 1.0;
		v = 2.0 * rng() - 1.0;
		s = u * u + v * v;
	} while (s >= 1.0 || s === 0);
	const mul = Math.sqrt(-2.0 * Math.log(s) / s);
	nextZ = v * mul;
	return mean + u * mul;
}

export function normalPDF(x: number, mean: number, std: number): number {
	if (std <= 0) return x === mean ? 1 : 0;
	const z = (x - mean) / std;
	return Math.exp(-0.5 * z * z) / (std * Math.sqrt(2 * Math.PI));
}

// CDF: Error Function approximation (accurate to 1e-7)
export function normalCDF(x: number, mean: number, std: number): number {
	const z = (x - mean) / std;
	const t = 1 / (1 + 0.2316419 * Math.abs(z));
	const d = 0.3989423 * Math.exp(-z * z / 2);
	const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
	if (z > 0) return 1 - prob;
	return prob;
}

// ICDF: Peter Acklam's Approximation
export function normalICDF(p: number, mean: number, std: number): number {
	const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
	const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
	const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
	const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
	const p_low = 0.02425; const p_high = 1 - p_low;
	let z = 0;

	if (p < p_low) {
		const q = Math.sqrt(-2 * Math.log(p));
		z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
	} else if (p <= p_high) {
		const q = p - 0.5; const r = q * q;
		z = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
	} else {
		const q = Math.sqrt(-2 * Math.log(1 - p));
		z = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
	}
	return mean + z * std;
}

export function normalCurvePoints(mean: number, std: number, n = 60): Point[] {
	const lo = mean - 3.5 * std, hi = mean + 3.5 * std;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: normalPDF(x, mean, std) };
	});
}

export const normalDef: DistributionDef = {
	id: 'normal',
	label: 'Normal',
	tier: 'free',
	hint: 'Bell curve around the base value. Good for rates, prices — anything that varies symmetrically.',
	params: [
		{
			key: 'spread',
			label: 'Spread',
			hint: 'Coefficient of variation — standard deviation / mean',
			default: () => 0.1,
			min: 0.001,
			max: 1,
			step: 0.01,
			format: 'percent',
		},
	],
	sample(params, base, rng) {
		const std = base * (params.spread ?? 0.1);
		return sampleNormal(base, std, rng);
	},
	pdf(x, params, base) {
		return normalPDF(x, base, base * (params.spread ?? 0.1));
	},
	curve(params, base) {
		return normalCurvePoints(base, base * (params.spread ?? 0.1));
	},
	icdf(p, params, base) {
		return normalICDF(p, base, base * (params.spread ?? 0.1));
	},
};