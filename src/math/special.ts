// src/math/special.ts
//
// Special functions — the numerical bedrock of the engine.
// All CDFs/ICDFs route through here so precision is consistent everywhere.
//
// References:
//   - logGamma: Lanczos (g=7, n=9) below 15, Stirling series above (~1e-15)
//   - Regularized incomplete gamma P(a,x)/Q(a,x) via series + continued
//     fraction (Numerical Recipes §6.2), converged to ~1e-15; for large
//     shape (a ≥ 500) near x ≈ a, Temme's uniform asymptotic expansion
//     (the series needs O(√a) terms there and used to stop short)
//   - Regularized incomplete beta I_x(a,b) via continued fraction (NR §6.4)
//   - erf/erfc derived EXACTLY from incomplete gamma:
//       erf(x) = sign(x)·P(1/2, x²),  erfc(x) = Q(1/2, x²) for x ≥ 0
//     This gives machine-precision normal CDFs even deep in the tails.

export const SQRT_2PI = 2.5066282746310002; // √(2π)
const EPS = 1e-15;
const FPMIN = 1e-300;

const LANCZOS_G = 7;
const LANCZOS = [
	0.99999999999980993, 676.5203681218851, -1259.1392167224028,
	771.32342877765313, -176.61502916214059, 12.507343278686905,
	-0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];
const HALF_LOG_2PI = 0.91893853320467274178;

/**
 * log Γ(z) for z > 0. Stirling series for z ≥ 15, Lanczos (g = 7, n = 9)
 * below that. |error| ≲ 1e-15 relative to max(1, |log Γ|). (The previous
 * 6-term Numerical Recipes Lanczos was only good to ~2e-10, which capped
 * every CDF built on it at ~1e-10 relative accuracy.)
 */
export function logGamma(z: number): number {
	if (Number.isNaN(z) || z <= 0) return NaN;
	if (!Number.isFinite(z)) return Infinity;
	if (z < 0.5) return logGamma(z + 1) - Math.log(z);
	if (z >= 15) {
		const iz = 1 / z;
		const iz2 = iz * iz;
		const series =
			iz * (1 / 12 - iz2 * (1 / 360 - iz2 * (1 / 1260 - iz2 * (1 / 1680 - iz2 / 1188))));
		return (z - 0.5) * Math.log(z) - z + HALF_LOG_2PI + series;
	}
	const zm = z - 1;
	let x = LANCZOS[0];
	for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (zm + i);
	const t = zm + LANCZOS_G + 0.5;
	return HALF_LOG_2PI + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Series representation of P(a,x). Converges fast for x < a+1. */
function gser(a: number, x: number): number {
	let ap = a;
	let sum = 1 / a;
	let del = sum;
	for (let i = 0; i < 1000; i++) {
		ap++;
		del *= x / ap;
		sum += del;
		if (Math.abs(del) < Math.abs(sum) * EPS) break;
	}
	return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
}

/** Continued fraction for Q(a,x). Converges fast for x ≥ a+1. */
function gcf(a: number, x: number): number {
	let b = x + 1 - a;
	let c = 1 / FPMIN;
	let d = 1 / b;
	let h = d;
	for (let i = 1; i <= 1000; i++) {
		const an = -i * (i - a);
		b += 2;
		d = an * d + b;
		if (Math.abs(d) < FPMIN) d = FPMIN;
		c = b + an / c;
		if (Math.abs(c) < FPMIN) c = FPMIN;
		d = 1 / d;
		const del = d * c;
		h *= del;
		if (Math.abs(del - 1) < EPS) break;
	}
	return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

// Temme's uniform asymptotic expansion (DiDonato & Morris 1986, as used in
// Boost's igamma_temme_large). Coefficients C_k(z) are Taylor polynomials in
// z = η, valid for |x − a|/a ≤ 0.4.
const TEMME_C0 = [
	-0.33333333333333333, 0.083333333333333333, -0.014814814814814815,
	0.0011574074074074074, 0.0003527336860670194, -0.00017875514403292181,
	0.39192631785224378e-4, -0.21854485106799922e-5, -0.185406221071516e-5,
	0.8296711340953086e-6, -0.17665952736826079e-6, 0.67078535434014986e-8,
	0.10261809784240308e-7, -0.43820360184533532e-8, 0.91476995822367902e-9,
];
const TEMME_C1 = [
	-0.0018518518518518519, -0.0034722222222222222, 0.0026455026455026455,
	-0.00099022633744855967, 0.00020576131687242798, -0.40187757201646091e-6,
	-0.18098550334489978e-4, 0.76491609160811101e-5, -0.16120900894563446e-5,
	0.46471278028074343e-8, 0.1378633446915721e-6, -0.5752545603517705e-7,
	0.11951628599778147e-7,
];
const TEMME_C2 = [
	0.0041335978835978836, -0.0026813271604938272, 0.00077160493827160494,
	0.20093878600823045e-5, -0.00010736653226365161, 0.52923448829120125e-4,
	-0.12760635188618728e-4, 0.34235787340961381e-7, 0.13721957309062933e-5,
	-0.6298992138380055e-6, 0.14280614206064242e-6,
];
/** Shape above which the series / continued fraction are replaced near x ≈ a. */
const TEMME_MIN_A = 500;

function poly(c: number[], z: number): number {
	let r = 0;
	for (let i = c.length - 1; i >= 0; i--) r = r * z + c[i];
	return r;
}

/**
 * For large a and |x − a| ≤ 0.4a, returns the SMALLER tail:
 * Q(a,x) when x ≥ a, P(a,x) when x < a. Truncation error is
 * O(a^-3.5) — below 1e-13 for a ≥ 500.
 */
function gammaTemme(a: number, x: number): number {
	const sigma = (x - a) / a;
	const phi = sigma - Math.log1p(sigma); // ≥ 0
	const y = a * phi;
	let z = Math.sqrt(2 * phi);
	if (x < a) z = -z;
	const ia = 1 / a;
	const s = poly(TEMME_C0, z) + ia * (poly(TEMME_C1, z) + ia * poly(TEMME_C2, z));
	let r = (s * Math.exp(-y)) / Math.sqrt(2 * Math.PI * a);
	if (x < a) r = -r;
	return r + 0.5 * erfcPos(Math.sqrt(y));
}

/** erfc for x ≥ 0 via Q(1/2, x²); small a, so never recurses into Temme. */
function erfcPos(x: number): number {
	if (x === 0) return 1;
	const x2 = x * x;
	return x2 < 1.5 ? 1 - gser(0.5, x2) : gcf(0.5, x2);
}

function useTemme(a: number, x: number): boolean {
	return a >= TEMME_MIN_A && Math.abs(x - a) <= 0.4 * a;
}

/** Regularized lower incomplete gamma P(a,x) = γ(a,x)/Γ(a). */
export function gammaP(a: number, x: number): number {
	if (a <= 0 || Number.isNaN(a) || Number.isNaN(x)) return NaN;
	if (x <= 0) return 0;
	if (!Number.isFinite(x)) return 1;
	if (useTemme(a, x)) {
		const t = gammaTemme(a, x);
		return x < a ? t : 1 - t;
	}
	return x < a + 1 ? gser(a, x) : 1 - gcf(a, x);
}

/** Regularized upper incomplete gamma Q(a,x) = 1 − P(a,x). */
export function gammaQ(a: number, x: number): number {
	if (a <= 0 || Number.isNaN(a) || Number.isNaN(x)) return NaN;
	if (x <= 0) return 1;
	if (!Number.isFinite(x)) return 0;
	if (useTemme(a, x)) {
		const t = gammaTemme(a, x);
		return x < a ? 1 - t : t;
	}
	return x < a + 1 ? 1 - gser(a, x) : gcf(a, x);
}

/** Error function, exact via incomplete gamma. */
export function erf(x: number): number {
	if (x === 0) return 0;
	return x > 0 ? gammaP(0.5, x * x) : -gammaP(0.5, x * x);
}

/** Complementary error function. Accurate for large x (tiny tail values). */
export function erfc(x: number): number {
	if (x === 0) return 1;
	return x > 0 ? gammaQ(0.5, x * x) : 1 + gammaP(0.5, x * x);
}

/** Continued fraction for the incomplete beta function (NR betacf). */
function betacf(a: number, b: number, x: number): number {
	const MAXIT = 300;
	const qab = a + b;
	const qap = a + 1;
	const qam = a - 1;
	let c = 1;
	let d = 1 - (qab * x) / qap;
	if (Math.abs(d) < FPMIN) d = FPMIN;
	d = 1 / d;
	let h = d;
	for (let m = 1; m <= MAXIT; m++) {
		const m2 = 2 * m;
		let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
		d = 1 + aa * d;
		if (Math.abs(d) < FPMIN) d = FPMIN;
		c = 1 + aa / c;
		if (Math.abs(c) < FPMIN) c = FPMIN;
		d = 1 / d;
		h *= d * c;
		aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
		d = 1 + aa * d;
		if (Math.abs(d) < FPMIN) d = FPMIN;
		c = 1 + aa / c;
		if (Math.abs(c) < FPMIN) c = FPMIN;
		d = 1 / d;
		const del = d * c;
		h *= del;
		if (Math.abs(del - 1) < 1e-14) break;
	}
	return h;
}

/** Regularized incomplete beta I_x(a, b) — the Beta(a,b) CDF at x. */
export function regularizedIncompleteBeta(a: number, b: number, x: number): number {
	if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(x)) return NaN;
	if (x <= 0) return 0;
	if (x >= 1) return 1;
	const bt = Math.exp(
		logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
	);
	if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
	return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/**
 * Invert a monotone-increasing CDF on [lo, hi] by bisection.
 * 100 iterations halves the bracket to ~1e-30× its width — effectively
 * machine precision. Used by Gamma / Beta / Student-t quantiles.
 */
export function inverseCDFBisect(
	cdf: (x: number) => number,
	p: number,
	lo: number,
	hi: number,
	iters = 100
): number {
	let a = lo;
	let b = hi;
	for (let i = 0; i < iters; i++) {
		const mid = 0.5 * (a + b);
		if (mid === a || mid === b) break; // float exhaustion
		if (cdf(mid) < p) a = mid;
		else b = mid;
	}
	return 0.5 * (a + b);
}

/**
 * Smallest integer k in [lo, hi] with cdf(k) ≥ p.
 * Exact quantile function for discrete distributions.
 */
export function discreteICDFSearch(
	cdf: (k: number) => number,
	p: number,
	lo: number,
	hi: number
): number {
	// Expand upper bracket if needed
	let upper = hi;
	let guard = 0;
	while (cdf(upper) < p && guard++ < 64 && upper < Number.MAX_SAFE_INTEGER / 2) {
		upper = Math.ceil(upper * 2) + 1;
	}
	let a = lo;
	let b = upper;
	while (a < b) {
		const mid = Math.floor((a + b) / 2);
		if (cdf(mid) >= p) b = mid;
		else a = mid + 1;
	}
	return a;
}
