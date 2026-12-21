// Reproducible benchmark comparing baseline (git commit 195c5ec) evaluator
// against the optimized KrillionEngine in app.js across all 12 categories.
import { performance } from 'node:perf_hooks';
import '../data.js';
import '../app.js';

const CATS = globalThis.TRIVIA_CATEGORIES;
const { evaluateAnswer, isEditDistAtMost1, getCategoryIndex } = globalThis.KrillionEngine;

// --- Verbatim baseline logic from git commit 195c5ec ---
function baselineNorm(s) {
  return (s || '').toLowerCase().trim().replace(/[^a-z0-9\s'-]/g, '').replace(/\s+/g, ' ');
}

function baselineEditDist(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

function baselineMatchList(val, list) {
  for (const item of list) {
    if (val === item) return item;
    if (val.length >= 5 && item.length >= 5 && baselineEditDist(val, item) <= 1) return item;
  }
  return null;
}

function baselineEvaluate(rawInput, cat) {
  const val = baselineNorm(rawInput);
  if (!val) return { pts: 0, tier: 'Missed', css: 't-miss', emoji: '⬜', msg: 'Time expired or empty answer.' };
  if (baselineMatchList(val, cat.rare)) {
    return { pts: 100, tier: 'One in a Krillion! (+100)', css: 't-krillion', emoji: '🟣', msg: `"${rawInput}" is a super rare pick! Huge rarity bonus!` };
  }
  if (baselineMatchList(val, cat.uncommon)) {
    return { pts: 65, tier: 'Blue Whale Tier (+65)', css: 't-whale', emoji: '🔵', msg: `"${rawInput}" is a solid uncommon answer — well above average!` };
  }
  if (baselineMatchList(val, cat.common)) {
    return { pts: 25, tier: 'Plankton Tier (+25)', css: 't-common', emoji: '🟡', msg: `"${rawInput}" is correct, but very popular. Think more niche next time!` };
  }
  return { pts: 0, tier: 'Not Recognized (+0)', css: 't-miss', emoji: '🔴', msg: `"${rawInput}" wasn't found in our verified dictionary for "${cat.prompt}".` };
}

// Build realistic mixed workload across all 12 categories
const mixedQueries = [];
const missQueries = [];
const editPairs = [];

for (const cat of CATS) {
  for (const w of cat.rare) mixedQueries.push([w, cat]);
  for (const w of cat.uncommon) mixedQueries.push([w.toUpperCase(), cat]);
  for (const w of cat.common) mixedQueries.push([`  ${w}  `, cat]);
  for (const w of cat.rare.slice(0, 8)) {
    if (w.length >= 5) {
      const typo = w.slice(0, 2) + (w[2] === 'z' ? 'q' : 'z') + w.slice(3);
      mixedQueries.push([typo, cat]);
      editPairs.push([typo, w]);
      editPairs.push([w.slice(0, 2) + 'xx' + w.slice(4), w]);
    }
  }
  for (const m of ['xyzzyplugh', 'notavalidword', 'superlongmiss', 'qwertyuiop', 'foobarbaz', 'platypus', 'zzzzzz', 'abcdefg']) {
    mixedQueries.push([m, cat]);
    missQueries.push([m, cat]);
  }
}

// Pre-warm indexes (equivalent to first page load indexing 12 categories)
const tIdx0 = performance.now();
for (const cat of CATS) getCategoryIndex(cat);
const idxBuildMs = performance.now() - tIdx0;

// Verify exact point equivalence except for the 2 documented baseline bugs ('f#' and 'csharp')
const diffs = [];
for (const [q, cat] of mixedQueries) {
  const b = baselineEvaluate(q, cat).pts;
  const o = evaluateAnswer(q, cat, false).pts;
  if (b !== o) diffs.push({ cat: cat.id, q, baseline: b, optimized: o });
}

// Warmup JIT
for (let r = 0; r < 5; r++) {
  for (const [q, c] of mixedQueries) { baselineEvaluate(q, c); evaluateAnswer(q, c, false); }
  for (const [a, b] of editPairs) { baselineEditDist(a, b); isEditDistAtMost1(a, b); }
}

function bench(name, runs, fnOld, fnNew) {
  const t0 = performance.now();
  let sumOld = 0;
  for (let r = 0; r < runs; r++) sumOld += fnOld();
  const msOld = performance.now() - t0;

  const t1 = performance.now();
  let sumNew = 0;
  for (let r = 0; r < runs; r++) sumNew += fnNew();
  const msNew = performance.now() - t1;

  const speedup = msOld / msNew;
  console.log(`${name}`);
  console.log(`  Baseline:  ${msOld.toFixed(2)} ms (checksum=${sumOld})`);
  console.log(`  Optimized: ${msNew.toFixed(2)} ms (checksum=${sumNew})`);
  console.log(`  Speedup:   ${speedup.toFixed(2)}x\n`);
  return { msOld, msNew, speedup };
}

console.log(`Index build for all ${CATS.length} categories (928 words): ${idxBuildMs.toFixed(3)} ms`);
console.log(`Equivalence check diffs (expected only documented bugs 'f#' and 'csharp'):`, diffs);
console.log('');

const rMixed = bench(
  `1) Mixed Full Evaluate (${mixedQueries.length} queries x 100 iters = ${mixedQueries.length * 100} evals)`,
  100,
  () => { let s = 0; for (const [q, c] of mixedQueries) s += baselineEvaluate(q, c).pts; return s; },
  () => { let s = 0; for (const [q, c] of mixedQueries) s += evaluateAnswer(q, c, false).pts; return s; }
);

const rMiss = bench(
  `2) Unrecognized Miss Worst-Case (${missQueries.length} queries x 500 iters = ${missQueries.length * 500} evals)`,
  500,
  () => { let s = 0; for (const [q, c] of missQueries) s += baselineEvaluate(q, c).pts; return s; },
  () => { let s = 0; for (const [q, c] of missQueries) s += evaluateAnswer(q, c, false).pts; return s; }
);

const rEdit = bench(
  `3) Edit-Distance <= 1 Kernel (${editPairs.length} pairs x 1000 iters = ${editPairs.length * 1000} ops)`,
  1000,
  () => { let s = 0; for (const [a, b] of editPairs) s += baselineEditDist(a, b) <= 1 ? 1 : 0; return s; },
  () => { let s = 0; for (const [a, b] of editPairs) s += isEditDistAtMost1(a, b) ? 1 : 0; return s; }
);

console.log(`SUMMARY: Mixed=${rMixed.speedup.toFixed(1)}x | MissWorstCase=${rMiss.speedup.toFixed(1)}x | EditKernel=${rEdit.speedup.toFixed(1)}x`);
