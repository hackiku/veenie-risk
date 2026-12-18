// src/simulation/rng.ts
// Mulberry32 seeded PRNG + string-to-seed hash.
// All distribution sample() functions receive an RngFn — never call Math.random() directly.

import type { RngFn } from '../types';
export type { RngFn };

/**
 * Mulberry32 — fast, high-quality 32-bit seeded PRNG.
 * Period 2^32 (~4.3 billion draws).
 */
export function makeRng(seed: number): RngFn {
	let s = seed | 0;
	return function mulberry32(): number {
		// Wrap to int32 every step. (`s += C | 0` parses as `s += (C | 0)`,
		// which let the state grow unbounded and lose integer precision past
		// 2^53 — ~4.9M draws — silently degrading the stream.)
		s = (s + 0x6D2B79F5) | 0;
		let z = Math.imul(s ^ (s >>> 15), 1 | s);
		z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
		return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
	};
}

/** djb2 hash: string → uint32. Deterministic, cross-platform. */
export function seedFromString(s: string): number {
	let h = 5381;
	for (let i = 0; i < s.length; i++) {
		h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
	}
	return h || 1;
}

/**
 * Make an RNG from a seed string.
 * Empty string → Math.random (unseeded, non-reproducible).
 * Any non-empty string → Mulberry32 (reproducible).
 */
export function makeRngFromSeed(seed: string): RngFn {
	if (!seed.trim()) return Math.random;
	return makeRng(seedFromString(seed));
}
