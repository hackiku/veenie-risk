// engine/src/distributions/registry.ts
//
// THE central file for distribution registration.
// Adding a new distribution = one new import + one array entry. Nothing else changes.
//
// Ordering matters — this is the display order in the picker UI.

import type { DistributionDef } from '../types';

import { normalDef } from './normal';
import { triangularDef } from './triangular';
import { uniformDef } from './uniform';
import { discreteUniformDef } from './discrete-uniform';
import { lognormalDef } from './lognormal';
import { pertDef } from './pert';
import { betaDef } from './beta';
import { poissonDef } from './poisson';
import { bernoulliDef } from './bernoulli';

/**
 * Ordered registry of all distributions.
 * Free distributions first, then Pro — matches the picker UI grouping.
 */
export const DISTRIBUTIONS: DistributionDef[] = [
	// ── Free ──────────────────────────────────────────────────────────────────
	normalDef,
	triangularDef,
	uniformDef,
	discreteUniformDef,

	// ── Pro ───────────────────────────────────────────────────────────────────
	lognormalDef,
	pertDef,
	betaDef,
	poissonDef,
	bernoulliDef,
];

/**
 * O(1) lookup by distribution id.
 * Use this in the runner, InputRow, DistributionCurve — everywhere.
 */
export const DIST_MAP: Record<string, DistributionDef> = Object.fromEntries(
	DISTRIBUTIONS.map(d => [d.id, d])
);

/** All free distributions */
export const FREE_DISTS = DISTRIBUTIONS.filter(d => d.tier === 'free');

/** All Pro distributions */
export const PRO_DISTS = DISTRIBUTIONS.filter(d => d.tier === 'pro');

/**
 * Get a distribution by id — throws if not found.
 * Use this in the runner where missing = programming error.
 */
export function getDist(id: string): DistributionDef {
	const d = DIST_MAP[id];
	if (!d) throw new Error(`Unknown distribution: "${id}". Check registry.ts.`);
	return d;
}

/**
 * Build default InputParams for a given distribution and base value.
 * Call this when a user first adds an input.
 */
export function defaultParams(distId: string, base: number): Record<string, number> {
	const def = getDist(distId);
	return Object.fromEntries(def.params.map(p => [p.key, p.default(base)]));
}