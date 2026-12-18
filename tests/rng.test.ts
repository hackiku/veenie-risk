// tests/rng.test.ts — regression tests from the 0.2.x hardening pass.

import { describe, it, expect } from 'vitest';
import {
	makeRng,
} from '../src/index';

// ── RNG ───────────────────────────────────────────────────────────────────────

/** Canonical Mulberry32 (state wrapped to int32 on every step). */
function mulberry32Ref(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let z = Math.imul(a ^ (a >>> 15), 1 | a);
		z ^= z + Math.imul(z ^ (z >>> 7), 61 | z);
		return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
	};
}

describe('RNG state stays 32-bit', () => {
	it('matches canonical Mulberry32 from the first draw', () => {
		const a = makeRng(12345);
		const b = mulberry32Ref(12345);
		for (let i = 0; i < 1000; i++) expect(a()).toBe(b());
	});

	it('still matches canonical Mulberry32 after 6M draws (state used to grow past 2^53)', () => {
		const a = makeRng(1);
		const b = mulberry32Ref(1);
		for (let i = 0; i < 6_000_000; i++) { a(); b(); }
		let mismatches = 0;
		for (let i = 0; i < 1000; i++) if (a() !== b()) mismatches++;
		expect(mismatches).toBe(0);
	});
});
