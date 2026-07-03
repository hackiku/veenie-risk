#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { generateCorrelatedSamples } from './norta';
import { computeStats } from './simulation/statistics';
import { getDist } from './distributions/registry';

const { values } = parseArgs({
	args: process.argv.slice(2),
	options: {
		sims: { type: 'string', default: '10000' },
		dist: { type: 'string', default: 'normal' },
		base: { type: 'string', default: '100' },
		seed: { type: 'string', default: '' },
		method: { type: 'string', default: 'random' }, // 'random' | 'lhs'
		json: { type: 'boolean', default: false },
		// Explicitly define distribution params so parseArgs expects values for them
		spread: { type: 'string' },
		min: { type: 'string' },
		max: { type: 'string' },
		mode: { type: 'string' },
		lambda: { type: 'string' },
		p: { type: 'string' },
		center: { type: 'string' },
		concentration: { type: 'string' },
		mean: { type: 'string' },
		shape: { type: 'string' },
		df: { type: 'string' },
		alpha: { type: 'string' },
		n: { type: 'string' },
		r: { type: 'string' },
	},
	strict: false,
	allowPositionals: true,
});

const nSims = parseInt(values.sims as string, 10);
const base = parseFloat(values.base as string);
const distId = values.dist as string;
const seedStr = (values.seed as string) || '';
const method = (values.method as string) === 'lhs' ? 'lhs' : 'random';

const dist = getDist(distId);

// Build default params, override with matching CLI args
const params = Object.fromEntries(dist.params.map(p => [p.key, p.default(base)]));
for (const p of dist.params) {
	if (values[p.key] !== undefined) {
		params[p.key] = parseFloat(values[p.key] as string);
	}
}

const t0 = performance.now();
const samplesMatrix = generateCorrelatedSamples(
	nSims,
	[{ distId, base, params }],
	undefined,
	seedStr,
	{ method }
);
const samples = samplesMatrix.map(row => row[0]);
const stats = computeStats(samples);
const dt = performance.now() - t0;

if (values.json) {
	console.log(JSON.stringify({ ...stats, ms: dt }, null, 2));
	process.exit(0);
}

console.log(`\n=== @veenie/risk Engine ===`);
console.log(`Simulations : ${nSims.toLocaleString()} (${method === 'lhs' ? 'Latin Hypercube' : 'Monte Carlo'})`);
console.log(`Distribution: ${dist.label} (Base: ${base})`);
console.log(`Params      : ${JSON.stringify(params)}`);
console.log(`Time        : ${dt.toFixed(2)}ms`);

console.log(`\n--- Statistics ---`);
console.log(`Mean : ${stats.mean.toFixed(2)}`);
console.log(`StDev: ${stats.stdDev.toFixed(2)}`);
console.log(`Min  : ${stats.min.toFixed(2)}`);
console.log(`Max  : ${stats.max.toFixed(2)}`);
console.log(`P10  : ${stats.p10.toFixed(2)}`);
console.log(`P50  : ${stats.p50.toFixed(2)}`);
console.log(`P90  : ${stats.p90.toFixed(2)}\n`);
