# @veenie/risk

[![npm](https://img.shields.io/npm/v/@veenie/risk?color=fe4100&labelColor=171d27)](https://www.npmjs.com/package/@veenie/risk)
[![license](https://img.shields.io/npm/l/@veenie/risk?color=fe4100&labelColor=171d27)](LICENSE)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@veenie/risk?color=fe4100&labelColor=171d27)](https://bundlephobia.com/package/@veenie/risk)

A high-performance, dependency-free Monte Carlo risk simulation and statistics engine in TypeScript. 

It handles advanced probability distributions, NORTA correlation matrices (Cholesky decomposition), Spearman rank sensitivity (for Tornado charts), and seeded RNG. 

Built to power **[MonteSheet](https://montesheet.com)** — the Wall Street-grade Monte Carlo simulator for Google Sheets.

## Quick Start

```bash
npm install @veenie/risk
```

```typescript
import { generateCorrelatedSamples, computeStats } from '@veenie/risk';

// Define 2 variables: a Normal distribution and a PERT distribution
const variables = [
  { distId: 'normal', base: 100, params: { spread: 0.1 } },
  { distId: 'pert', base: 50, params: { min: 30, mode: 50, max: 90 } }
];

// Define how they move together (Optional: Cholesky correlation matrix)
const correlationMatrix = [
  [1.0, 0.8], 
  [0.8, 1.0]
];

// Run 100,000 iterations in milliseconds (returns a 2D Float64Array)
const samples = generateCorrelatedSamples(
  100_000, 
  variables, 
  correlationMatrix, 
  'reproducible-seed-123'
);

// Extract the first variable's results and get the stats
const var1Samples = samples.map(row => row[0]);
const stats = computeStats(var1Samples);

console.log(`P10: ${stats.p10}, P50: ${stats.p50}, P90: ${stats.p90}`);
```

Or test it directly from the CLI:

```bash
npx @veenie/risk --dist pert --base 100 --min 50 --max 150 --sims 50000
```

## Features

- **9 Probability Distributions:** Normal, Lognormal, Triangular, PERT, Uniform, Discrete Uniform, Beta, Poisson, and Bernoulli.
- **Correlated Sampling (NORTA):** Generate dependent random variables using the Normal-to-Anything (NORTA) method and Cholesky decomposition. 
- **Audit-Ready Reproducibility:** Uses Mulberry32 PRNG and `djb2` string hashing so simulations with the same seed yield mathematically identical results.
- **Comprehensive Statistics:** Instantly calculates P10/P50/P90, Mean, Standard Deviation, Skewness, Excess Kurtosis, and adaptive Histogram binning.
- **Sensitivity Analysis:** Includes a Pearson/Spearman Rank correlation solver to rank which inputs drive the most variance (ideal for generating Tornado Charts).

## Why this exists

If you are building financial models, project cost estimators, or engineering tolerance simulations in JS/TS, you usually have to string together 5 different unmaintained math libraries. 

`@veenie/risk` abstracts the hardest parts of Monte Carlo simulation (Inverse CDF sampling and matrix decomposition) into a single, highly optimized, 5kb package. It is designed to be fed directly into headless calculation engines like HyperFormula, or used to power interactive web calculators.

## License

MIT. See [LICENSE](LICENSE). Built by [Veenie Aerospace](https://veenie.space).