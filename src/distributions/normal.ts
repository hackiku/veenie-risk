// src/distributions/normal.ts
import type { DistributionDef, Point, RngFn } from '../types';
import { erfc, SQRT_2PI } from '../math/special';

/**
 * @deprecated No-op. The old module-level Box–Muller cache was removed:
 * it leaked state between independent RNG streams, so the first sample of a
 * new seeded run could depend on the PREVIOUS run — a reproducibility bug.
 * Kept as a no-op so existing app code doesn't break.
 */
export function resetNormalCache(): void { /* no-op */ }

/**
 * Marsaglia polar method — stateless. Consumes a variable number of
 * uniforms (avg ~2.55) but never caches across calls, so every seeded
 * run is fully reproducible regardless of what ran before it.
 */
export function sampleNormal(mean: number, std: number, rng: RngFn): number {
	let u: number, v: number, s: number;
	do {
		u = 2.0 * rng() - 1.0;
		v = 2.0 * rng() - 1.0;
		s = u * u + v * v;
	} while (s >= 1.0 || s === 0);
	return mean + u * Math.sqrt((-2.0 * Math.log(s)) / s) * std;
}

export function normalPDF(x: number, mean: number, std: number): number {
	if (std <= 0) return x === mean ? 1 : 0;
	const z = (x - mean) / std;
	return Math.exp(-0.5 * z * z) / (std * SQRT_2PI);
}

/**
 * Normal CDF via the complementary error function (incomplete gamma route).
 * Machine precision everywhere, including deep tails (|z| > 8), where the
 * old Zelen–Severo polynomial (≈1e-7 absolute) lost all relative accuracy.
 */
export function normalCDF(x: number, mean: number, std: number): number {
	if (std <= 0) return x < mean ? 0 : 1;
	const z = (x - mean) / std;
	return 0.5 * erfc(-z / Math.SQRT2);
}

/**
 * Normal quantile: Peter Acklam's rational approximation (|rel err| < 1.15e-9)
 * followed by one Halley refinement against the machine-precision CDF —
 * final accuracy is at the double-precision limit.
 */
export function normalICDF(p: number, mean: number, std: number): number {
	if (Number.isNaN(p)) return NaN;
	if (p <= 0) return -Infinity;
	if (p >= 1) return Infinity;

	const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
	const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
	const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
	const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
	const p_low = 0.02425;
	const p_high = 1 - p_low;
	let z: number;

	if (p < p_low) {
		const q = Math.sqrt(-2 * Math.log(p));
		z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
	} else if (p <= p_high) {
		const q = p - 0.5;
		const r = q * q;
		z = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
	} else {
		const q = Math.sqrt(-2 * Math.log(1 - p));
		z = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
	}

	// One Halley step: pushes 1e-9 → machine precision. Skipped when
	// exp(z²/2) overflows (p below ~1e-300), where Acklam is already the
	// best double-precision answer.
	const e = 0.5 * erfc(-z / Math.SQRT2) - p;
	const u = e * SQRT_2PI * Math.exp((z * z) / 2);
	if (Number.isFinite(u)) z = z - u / (1 + (z * u) / 2);

	return mean + z * std;
}

export function normalCurvePoints(mean: number, std: number, n = 60): Point[] {
	const lo = mean - 3.5 * std, hi = mean + 3.5 * std;
	return Array.from({ length: n }, (_, i) => {
		const x = lo + (i / (n - 1)) * (hi - lo);
		return { x, y: normalPDF(x, mean, std) };
	});
}

/** σ = |base|·spread: spread is a coefficient of variation, so a negative
 *  base (a cost, a loss) must still give a positive standard deviation. */
const sd = (spread: number | undefined, base: number) => Math.abs(base * (spread ?? 0.1));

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
		return sampleNormal(base, sd(params.spread, base), rng);
	},
	pdf(x, params, base) {
		return normalPDF(x, base, sd(params.spread, base));
	},
	cdf(x, params, base) {
		return normalCDF(x, base, sd(params.spread, base));
	},
	curve(params, base) {
		return normalCurvePoints(base, sd(params.spread, base));
	},
	icdf(p, params, base) {
		return normalICDF(p, base, sd(params.spread, base));
	},
};
