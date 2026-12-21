import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import '../data.js';
import '../app.js';
import '../matrix-ga.js';
import { buildIndexNowPayload, INDEXNOW_KEY } from '../scripts/indexnow-submit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATS = globalThis.TRIVIA_CATEGORIES;
const E = globalThis.KrillionEngine;
const GA = globalThis.MatrixGA;

// --- Zero-dependency deterministic Mulberry32 PRNG + shrinking property harness ---
function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
    str(alphabet, minLen, maxLen) {
      const len = this.int(minLen, maxLen);
      let s = '';
      for (let i = 0; i < len; i++) s += alphabet[Math.floor(this.next() * alphabet.length)];
      return s;
    }
  };
}

function shrinkString(s) {
  const out = [];
  if (s.length > 0) {
    out.push('');
    out.push(s.slice(0, Math.floor(s.length / 2)));
    out.push(s.slice(Math.floor(s.length / 2)));
    for (let i = 0; i < Math.min(s.length, 16); i++) {
      out.push(s.slice(0, i) + s.slice(i + 1));
    }
  }
  return out;
}

function forAll({ seed, trials = 300, gen, shrink, check }) {
  const rng = makeRng(seed);
  for (let t = 0; t < trials; t++) {
    let val = gen(rng);
    let err = null;
    try { check(val); } catch (e) { err = e; }
    if (err) {
      if (shrink) {
        let improved = true;
        let steps = 0;
        while (improved && steps < 64) {
          improved = false;
          steps++;
          for (const cand of shrink(val)) {
            try { check(cand); } catch (e2) {
              val = cand;
              err = e2;
              improved = true;
              break;
            }
          }
        }
      }
      throw new Error(`Property failed (trial=${t}, minimal=${JSON.stringify(val)}): ${err.message}`);
    }
  }
}

function refLevenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Int32Array(n + 1);
    row[0] = i;
    return row;
  });
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function popcount32(x) {
  let n = x >>> 0, c = 0;
  while (n) { n &= n - 1; c++; }
  return c;
}

// --- 1. Normalization Properties ---
test('Property: norm(s) is idempotent, whitespace-clean, and preserves +/#/-/\' symbols', () => {
  const messyAlphabet = "abcXYZ019 \t\n\r!@#$%^&*()_+-=[]{}|;:'\",.<>?/`~\u00a0\u3000\u2019\u2018中文🦐";
  const RE_CLEAN = /^[a-z0-9'+#-]*(?: [a-z0-9'+#-]+)*$/;

  forAll({
    seed: 1001,
    trials: 600,
    gen: (r) => r.str(messyAlphabet, 0, 48),
    shrink: shrinkString,
    check: (s) => {
      const n1 = E.norm(s);
      const n2 = E.norm(n1);
      assert.equal(n2, n1, 'norm must be idempotent');
      assert.match(n1, RE_CLEAN, `norm output violated clean grammar: ${JSON.stringify(n1)}`);
    }
  });

  // Historical & newly discovered bug regressions
  assert.equal(E.norm('! wyoming !'), 'wyoming');
  assert.equal(E.norm('  (F#)  '), 'f#');
  assert.equal(E.norm('C++'), 'c++');
  assert.equal(E.norm('C#'), 'c#');
  assert.equal(E.norm('Nuku\u2019alofa'), "nuku'alofa");
  assert.equal(E.norm('new\u3000york\u00a0city'), 'new york city');
  assert.equal(E.norm(null), '');
  assert.equal(E.norm(undefined), '');
  assert.equal(E.norm(42), '42');
  assert.equal(E.norm('   !!!   '), '');
});

// --- 2. Edit-Distance <= 1 & Bitmask Properties ---
test('Property: isEditDistAtMost1 matches exact DP Levenshtein <= 1 and charMask has zero false negatives', () => {
  const alpha = "abcd01 -'+#";
  forAll({
    seed: 2002,
    trials: 1200,
    gen: (r) => {
      const a = r.str(alpha, 0, 12);
      const mode = r.int(0, 4);
      let b;
      if (mode === 0) b = a;
      else if (mode === 1 && a.length > 0) {
        const i = r.int(0, a.length - 1);
        b = a.slice(0, i) + r.pick(alpha) + a.slice(i + 1); // 1-sub
      } else if (mode === 2) {
        const i = r.int(0, a.length);
        b = a.slice(0, i) + r.pick(alpha) + a.slice(i); // 1-ins
      } else if (mode === 3 && a.length > 0) {
        const i = r.int(0, a.length - 1);
        b = a.slice(0, i) + a.slice(i + 1); // 1-del
      } else {
        b = r.str(alpha, 0, 12);
      }
      return [a, b];
    },
    check: ([a, b]) => {
      const expected = refLevenshtein(a, b) <= 1;
      const got = E.isEditDistAtMost1(a, b);
      assert.equal(got, expected, `Mismatch for (${JSON.stringify(a)}, ${JSON.stringify(b)})`);
      assert.equal(E.isEditDistAtMost1(b, a), got, 'Symmetry violated');
      assert.equal(E.isEditDistAtMost1(a, a), true, 'Reflexivity violated');

      const ma = E.charMask(a);
      const mb = E.charMask(b);
      assert.ok(ma >= 0 && mb >= 0, 'charMask must be non-negative 31-bit int');
      if (expected) {
        assert.ok(popcount32(ma & ~mb) <= 1, 'charMask false negative (a & ~b)');
        assert.ok(popcount32(mb & ~ma) <= 1, 'charMask false negative (b & ~a)');
      }
    }
  });

  // Transposition must have distance 2 -> false
  assert.equal(E.isEditDistAtMost1('ab', 'ba'), false);
  assert.equal(E.isEditDistAtMost1('wyoming', 'wyoimng'), false);
});

// --- 3. Evaluation, Exact-Match Precedence, Typo Forgiveness & Bilingual Parity ---
test('Property: every exact dictionary entry across all 12 categories scores its exact tier (no fuzzy hijacking)', () => {
  const rng = makeRng(3003);
  const tierPts = { rare: 100, uncommon: 65, common: 25 };

  for (const cat of CATS) {
    assert.ok(Array.isArray(cat.zh) && cat.zh.length === 2, `${cat.id} missing zh tuple`);
    const seen = new Set();
    for (const [tier, pts] of Object.entries(tierPts)) {
      for (const word of cat[tier]) {
        assert.equal(E.norm(word), word, `Dictionary entry not pre-normalized: ${cat.id}.${tier}:${word}`);
        assert.equal(seen.has(word), false, `Duplicate word across tiers: ${cat.id}:${word}`);
        seen.add(word);

        const en = E.evaluateAnswer(word, cat, false);
        const zh = E.evaluateAnswer(word, cat, true);
        assert.equal(en.pts, pts, `Exact word ${cat.id}.${tier}:"${word}" got ${en.pts}`);
        assert.equal(en.tierKey, tier);
        assert.equal(en.matched, word);
        assert.equal(zh.pts, en.pts);
        assert.equal(zh.tierKey, en.tierKey);
        assert.equal(zh.css, en.css);
        assert.equal(zh.emoji, en.emoji);

        // Random casing + outer whitespace + outer punctuation invariance
        const noisy = `  ! ${rng.next() < 0.5 ? word.toUpperCase() : word} ?  `;
        const noisyRes = E.evaluateAnswer(noisy, cat, false);
        assert.equal(noisyRes.pts, pts, `Noisy "${noisy}" in ${cat.id} failed invariance`);
      }
    }
  }

  // Explicit regression checks for discovered bugs
  const pl = CATS.find((c) => c.id === 'programming-languages');
  assert.equal(E.evaluateAnswer('F#', pl).pts, 100);
  assert.equal(E.evaluateAnswer('C++', pl).pts, 25);
  assert.equal(E.evaluateAnswer('C#', pl).pts, 25);
  assert.equal(E.evaluateAnswer('csharp', pl).pts, 25);
  assert.equal(E.evaluateAnswer('fsharp', pl).pts, 100);
  assert.equal(E.evaluateAnswer('fsharg', pl).pts, 100);
  assert.equal(E.evaluateAnswer('d++', pl).pts, 0, 'd++ must NOT collapse to d');
  assert.equal(E.evaluateAnswer('d#', pl).pts, 0, 'd# must NOT collapse to d');
});

test('Property: fuzzy matching respects len>=5 threshold, 1-edit forgiveness, 2-edit rejection & codomain', () => {
  const validPts = new Set([0, 25, 65, 100]);
  const letters = 'abcdefghijklmnopqrstuvwxyz';

  forAll({
    seed: 3004,
    trials: 500,
    gen: (r) => ({ cat: r.pick(CATS), raw: r.str("abcdeXYZ019 !?'+#-\u3000", 0, 24) }),
    check: ({ cat, raw }) => {
      const en = E.evaluateAnswer(raw, cat, false);
      const zh = E.evaluateAnswer(raw, cat, true);
      assert.ok(validPts.has(en.pts), `Invalid pts ${en.pts}`);
      assert.equal(en.pts, zh.pts);
      assert.equal(en.tierKey, zh.tierKey);
      const n = E.norm(raw);
      if (!n) {
        assert.equal(en.pts, 0);
        assert.equal(en.tierKey, 'empty');
      } else if (en.matched) {
        const d = refLevenshtein(n, en.matched);
        assert.ok(d === 0 || (d === 1 && n.length >= 5 && en.matched.length >= 5));
      }
    }
  });

  // Short words (< 5 chars) must NEVER trigger fuzzy matching
  const pl = CATS.find((c) => c.id === 'programming-languages');
  assert.equal(E.evaluateAnswer('adax', pl).pts, 0); // len 4 vs 'ada' len 3
  assert.equal(E.evaluateAnswer('elmx', pl).pts, 0); // len 4 vs 'elm' len 3
  const os = CATS.find((c) => c.id === 'olympic-sports');
  assert.equal(E.evaluateAnswer('luga', os).pts, 0); // len 4 vs 'luge' len 4

  // Verify 1-edit typo on len>=5 rare words always scores 100 (unless exact match in another tier)
  const rng = makeRng(3005);
  for (const cat of CATS) {
    const idx = E.getCategoryIndex(cat);
    for (const w of cat.rare) {
      if (w.length < 5) continue;
      const pos = rng.int(0, w.length - 1);
      const repl = letters[(letters.indexOf(w[pos]) + 1 + rng.int(0, 24)) % 26];
      const typo = w.slice(0, pos) + repl + w.slice(pos + 1);
      if (!idx.exact.has(typo)) {
        const res = E.evaluateAnswer(typo, cat, false);
        assert.equal(res.pts, 100, `1-edit typo "${typo}" of rare "${w}" in ${cat.id} got ${res.pts}`);
      }
    }
  }
});

// --- 4. Seeded Shuffle & Daily Deck Properties ---
test('Property: seededShuffle is a pure deterministic bijection and immune to FNV-1a zero fixed point', () => {
  forAll({
    seed: 4001,
    trials: 400,
    gen: (r) => ({ n: r.int(0, 20), seedStr: r.str('abc0123-_:!?XYZ', 0, 24) }),
    check: ({ n, seedStr }) => {
      const orig = Array.from({ length: n }, (_, i) => i);
      const snap = orig.slice();
      const s1 = E.seededShuffle(orig, seedStr);
      const s2 = E.seededShuffle(orig, seedStr);
      assert.deepEqual(orig, snap, 'seededShuffle mutated input');
      assert.deepEqual(s1, s2, 'seededShuffle not deterministic');
      assert.equal(s1.length, n);
      assert.deepEqual(s1.slice().sort((a, b) => a - b), orig, 'Not a permutation');
    }
  });

  // Exact FNV-1a-32 zero preimage regression ('akhnp9x' -> fnv1a32 === 0)
  assert.equal(E.fnv1a32('akhnp9x'), 0);
  const shuf = E.seededShuffle([0, 1, 2, 3, 4, 5, 6, 7], 'akhnp9x');
  assert.notDeepEqual(shuf, [1, 2, 3, 4, 5, 6, 7, 0], 'Zero-state absorbing cyclic shift bug detected!');

  // Non-string seeds & deck bounds
  for (const weird of [null, undefined, 0, NaN, 20261221, {}]) {
    const deck = E.pickDailyDeck(CATS, weird, 5);
    assert.equal(deck.length, 5);
    assert.equal(new Set(deck.map((c) => c.id)).size, 5);
  }
  assert.equal(E.pickDailyDeck(CATS.slice(0, 3), '2026-12-21', 5).length, 3);
  assert.equal(E.pickDailyDeck(CATS, '2026-12-21', 0).length, 0);
});

// --- 5. State Machine, Storage Parsing & Timer Properties ---
test('Property: nextGameState, parseSafeInt, and computeTimeLeftMs satisfy bounds & monotonicity', () => {
  const ptsChoices = [0, 25, 65, 100];
  forAll({
    seed: 5001,
    trials: 400,
    gen: (r) => ({
      initBest: r.int(0, 300),
      initStreak: r.int(0, 10),
      rounds: Array.from({ length: r.int(1, 20) }, () => r.pick(ptsChoices))
    }),
    check: ({ initBest, initStreak, rounds }) => {
      let st = { score: 0, bestScore: initBest, streak: initStreak };
      let expectedScore = 0;
      for (const pts of rounds) {
        const prev = st;
        st = E.nextGameState(st, pts);
        expectedScore += pts;
        assert.equal(st.score, expectedScore);
        assert.ok(st.score >= prev.score, 'score must be monotone non-decreasing');
        assert.ok(st.bestScore >= prev.bestScore && st.bestScore >= st.score, 'bestScore monotonicity');
        assert.ok(st.streak >= 0, 'streak non-negative');
        if (pts >= 65) assert.equal(st.streak, prev.streak + 1);
        else if (pts === 0) assert.equal(st.streak, 0);
        else assert.equal(st.streak, prev.streak);
      }
    }
  });

  // Corrupted storage values -> safe 0
  for (const bad of [null, undefined, '', 'NaN', 'abc', '-10', '-999', 'Infinity', NaN, -5]) {
    assert.equal(E.parseSafeInt(bad), 0);
  }
  assert.equal(E.parseSafeInt('425'), 425);

  // Timer clamping & monotonicity
  forAll({
    seed: 5002,
    trials: 400,
    gen: (r) => {
      const t0 = r.int(1_000_000, 9_000_000);
      const t1 = t0 + r.int(-5000, 35000);
      const t2 = t1 + r.int(0, 15000);
      return [t0, t1, t2];
    },
    check: ([deadline, a, b]) => {
      const ra = E.computeTimeLeftMs(deadline, a, 25000);
      const rb = E.computeTimeLeftMs(deadline, b, 25000);
      assert.ok(ra >= 0 && ra <= 25000);
      assert.ok(rb >= 0 && rb <= 25000);
      assert.ok(rb <= ra, 'Timer must be monotone non-increasing');
    }
  });
  assert.equal(E.computeTimeLeftMs(NaN, 0), 0);
  assert.equal(E.computeTimeLeftMs(1000, Infinity), 0);
});

// --- 6. XSS Safety & Full DOM Controller Integration (Mock DOM) ---
function createMockDom(lang = 'en') {
  const byId = new Map();
  class MockNode {
    constructor(tag, id = '') {
      this.tagName = tag.toUpperCase();
      this.id = id;
      this.className = '';
      this.value = '';
      this.disabled = false;
      this.style = {};
      this.children = [];
      this.listeners = new Map();
      this._text = '';
      this._classes = new Set();
      this.classList = {
        add: (c) => this._classes.add(c),
        remove: (c) => this._classes.delete(c),
        toggle: (c, f) => (f === undefined ? (this._classes.has(c) ? this._classes.delete(c) : this._classes.add(c)) : (f ? this._classes.add(c) : this._classes.delete(c))),
        contains: (c) => this._classes.has(c)
      };
    }
    set innerHTML(_) { throw new Error('FORBIDDEN: innerHTML must never be written in app.js (XSS guard)'); }
    get textContent() {
      return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text;
    }
    set textContent(v) {
      this._text = String(v);
      this.children = [];
    }
    appendChild(child) {
      if (child.tagName === '#FRAGMENT') this.children.push(...child.children);
      else this.children.push(child);
      if (child.id) byId.set(child.id, child);
      return child;
    }
    addEventListener(evt, fn) {
      const list = this.listeners.get(evt) || [];
      list.push(fn);
      this.listeners.set(evt, list);
    }
    dispatch(evt, payload = {}) {
      for (const fn of (this.listeners.get(evt) || [])) fn(payload);
    }
    focus() {}
  }

  for (const id of [
    'modeDaily', 'modeEndless', 'statScore', 'statBest', 'statStreak',
    'timerBar', 'roundMeta', 'promptTitle', 'answerInput', 'btnSubmit',
    'btnNext', 'feedbackBox', 'summaryBox'
  ]) byId.set(id, new MockNode('div', id));

  return {
    documentElement: { lang },
    getElementById: (id) => byId.get(id) || null,
    createElement: (tag) => new MockNode(tag),
    createTextNode: (t) => { const n = new MockNode('#TEXT'); n._text = String(t); return n; },
    createDocumentFragment: () => new MockNode('#FRAGMENT'),
    _nodes: byId
  };
}

test('Security & Integration: zero innerHTML XSS, corrupted/throwing storage resilience, full 5-round daily flow', () => {
  // escapeHtml invariant
  const payloads = [
    '<img src=x onerror=alert(1)>',
    '<script>alert("xss")</script>',
    "'\"&<>`",
    '<svg/onload=fetch(1)>'
  ];
  for (const p of payloads) {
    const esc = E.escapeHtml(p);
    assert.equal(/[<>"]/.test(esc), false, `Unescaped HTML in ${esc}`);
    assert.equal(esc.includes("'"), false, `Unescaped single quote in ${esc}`);
  }

  // Corrupted storage recovers cleanly
  const corruptStore = new Map([['krillion_best', 'NaN'], ['krillion_streak', '-50']]);
  const storage = { getItem: (k) => corruptStore.get(k) ?? null, setItem: (k, v) => corruptStore.set(k, v) };
  const doc = createMockDom('en');
  const ctrl = E.initApp(CATS, doc, storage);
  try {
    assert.equal(ctrl.getState().bestScore, 0);
    assert.equal(ctrl.getState().streak, 0);

    // Submit XSS payload on round 1 -> must NOT call innerHTML and must render text safely
    doc.getElementById('answerInput').value = '<img src=x onerror=alert(1)>';
    doc.getElementById('btnSubmit').dispatch('click');
    assert.ok(doc.getElementById('feedbackBox').classList.contains('show'));
    assert.ok(doc.getElementById('feedbackBox').textContent.includes('<img src=x onerror=alert(1)>'));

    // Finish remaining 4 daily rounds -> summaryBox must show
    for (let r = 1; r < 5; r++) {
      doc.getElementById('btnNext').dispatch('click');
      ctrl.submitAnswer('');
    }
    assert.ok(doc.getElementById('summaryBox').classList.contains('show'));
    assert.ok(doc.getElementById('summaryBox').textContent.includes('0 / 500 Points'));

    // Switch to endless mode cleanly
    doc.getElementById('modeEndless').dispatch('click');
    assert.equal(ctrl.getState().mode, 'endless');
    assert.equal(ctrl.getState().score, 0);
  } finally {
    ctrl.destroy();
  }

  // Throwing storage (Safari private mode / blocked iframe) must NOT crash
  const throwingStorage = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); }
  };
  const zhDoc = createMockDom('zh-CN');
  const zhCtrl = E.initApp(CATS, zhDoc, throwingStorage);
  try {
    assert.ok(zhDoc.getElementById('roundMeta').textContent.includes('每日挑战'));
    zhCtrl.submitAnswer('wyoming');
    assert.ok(zhDoc.getElementById('feedbackBox').textContent.includes('高分策略：'));
  } finally {
    zhCtrl.destroy();
  }
});

// --- 7. Matrix GA & IndexNow Payload Tests ---
test('MatrixGA event classification, slug extraction, and idempotent binding', () => {
  assert.equal(GA.extractTargetSlug('https://acfun233333-boop.github.io/snowman-smash/'), 'snowman-smash');
  assert.equal(GA.extractTargetSlug('https://acfun233333-boop.github.io/fps-sensitivity-converter/?x=1'), 'fps-sensitivity-converter');
  assert.equal(GA.classifyButtonEvent('btnCopyShare', 'Share Result'), 'share_or_download');
  assert.equal(GA.classifyButtonEvent('', '复制分享战绩'), 'share_or_download');
  assert.equal(GA.classifyButtonEvent('btnSubmit', 'Lock In'), 'tool_use');

  const events = [];
  const listeners = {};
  const fakeDoc = { addEventListener: (k, fn) => { listeners[k] = (listeners[k] || 0) + 1; } };
  const fakeWin = { gtag: (...args) => events.push(args) };
  GA.bindMatrixGa(fakeDoc, fakeWin, { pathname: '/krillion-practice/' });
  GA.bindMatrixGa(fakeDoc, fakeWin, { pathname: '/krillion-practice/' }); // second bind must be no-op
  assert.equal(listeners.click, 1);
  assert.equal(listeners.change, 1);
});

test('IndexNow sitemap parser builds valid deduplicated payload and rejects malformed input', () => {
  const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const p = buildIndexNowPayload(xml);
  assert.equal(p.host, 'acfun233333-boop.github.io');
  assert.equal(p.key, INDEXNOW_KEY);
  assert.equal(p.keyLocation, `https://acfun233333-boop.github.io/krillion-practice/${INDEXNOW_KEY}.txt`);
  assert.equal(p.urlList.length, 17);
  assert.equal(new Set(p.urlList).size, 17);

  // Deduplication
  const dup = buildIndexNowPayload('<loc>https://example.com/a/</loc><loc>https://example.com/a/</loc>');
  assert.equal(dup.urlList.length, 1);

  // Reject empty, mismatched host, or non-http(s) protocol
  assert.throws(() => buildIndexNowPayload('<urlset></urlset>'));
  assert.throws(() => buildIndexNowPayload('<loc>https://a.com/1</loc><loc>https://b.com/2</loc>'));
  assert.throws(() => buildIndexNowPayload('<loc>javascript:alert(1)</loc>'));
});

// --- 8. SEO, i18n, Ad Slot & Relative Path Preservation Invariants ---
test('SEO & Site Structure: all pages, static H1s, Adsterra slots, relative paths & deduplication intact', () => {
  const required = [
    'index.html', 'zh/index.html', 'about.html', 'privacy.html', 'terms.html',
    'robots.txt', 'sitemap.xml', 'llms.txt', '.nojekyll',
    'google3d7322812dec8cd5.html', 'f4c8a9e2b7d14036958e2a1c6f3b0d94.txt',
    ...CATS.map((c) => `rare-${c.id}.html`)
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required SEO file: ${rel}`);
  }

  const contentPages = ['index.html', 'zh/index.html', ...CATS.map((c) => `rare-${c.id}.html`)];
  for (const rel of contentPages) {
    const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const dir = path.dirname(path.join(ROOT, rel));

    // Static semantic H1 (never "Loading...")
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)];
    assert.equal(h1s.length, 1, `${rel} must have exactly one <h1>`);
    assert.equal(/loading/i.test(h1s[0][1]), false, `${rel} <h1> must never be Loading...`);

    // Both Adsterra ad scripts preserved
    assert.ok(html.includes('58e7ec0127e7b1b1457c7a83a70e2176'), `${rel} missing top Adsterra 728x90`);
    assert.ok(html.includes('1bdbbdad6a2acc6546c24332c0c0223d'), `${rel} missing native Adsterra banner`);

    // Duplicated inline matrix CSS/JS removed and replaced with external shared files
    assert.equal(html.includes('data-matrix-css'), false, `${rel} still has duplicated inline matrix CSS`);
    assert.match(html, /<script defer src="(?:\.\.\/)?matrix-ga\.js" data-matrix-ga="1"><\/script>/, `${rel} missing external matrix-ga.js`);

    // Verify every local stylesheet/script relative path resolves to a real file
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|mailto:|#|javascript:)/i.test(ref)) continue;
      const cleanRef = ref.split('#')[0].split('?')[0];
      if (!cleanRef) continue;
      assert.ok(fs.existsSync(path.resolve(dir, cleanRef)), `Broken relative asset in ${rel}: ${ref}`);
    }

    // Every external target="_blank" link has rel containing noopener
    for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
      assert.match(m[0], /rel="[^"]*noopener[^"]*"/i, `Missing rel=noopener in ${rel}: ${m[0]}`);
    }
  }
});
