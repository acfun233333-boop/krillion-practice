// Rare Trivia / Krillion 25-Second Practice Simulator
(function (root) {
  'use strict';

  const ROUND_MS = 25000;
  const DAILY_ROUNDS = 5;
  const FUZZY_MIN_LEN = 5;
  const TIER_ORDER = ['rare', 'uncommon', 'common'];

  const TIERS = {
    rare:     { pts: 100, css: 't-krillion', emoji: '🟣', en: 'One in a Krillion! (+100)', zh: '万中无一！(+100)' },
    uncommon: { pts: 65,  css: 't-whale',    emoji: '🔵', en: 'Blue Whale Tier (+65)',     zh: '蓝鲸级冷门 (+65)' },
    common:   { pts: 25,  css: 't-common',   emoji: '🟡', en: 'Plankton Tier (+25)',       zh: '浮游生物常见词 (+25)' },
    empty:    { pts: 0,   css: 't-miss',     emoji: '⬜', en: 'Missed',                    zh: '未作答 (+0)' },
    miss:     { pts: 0,   css: 't-miss',     emoji: '🔴', en: 'Not Recognized (+0)',       zh: '词库未收录 (+0)' }
  };

  // ASCII class lookup: 0=drop, 1=keep, 2=space, 3=upper A-Z
  const CHAR_CLASS = new Uint8Array(128);
  for (let c = 97; c <= 122; c++) CHAR_CLASS[c] = 1;
  for (let c = 48; c <= 57; c++) CHAR_CLASS[c] = 1;
  for (let c = 65; c <= 90; c++) CHAR_CLASS[c] = 3;
  for (const c of [39, 45, 43, 35]) CHAR_CLASS[c] = 1; // ' - + #
  for (const c of [32, 9, 10, 11, 12, 13]) CHAR_CLASS[c] = 2;

  const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const RE_HTML_ESC = /[&<>"']/g;
  const indexCache = new WeakMap();

  function escapeHtml(s) {
    return String(s ?? '').replace(RE_HTML_ESC, (ch) => HTML_ESC[ch]);
  }

  function norm(s) {
    if (typeof s !== 'string') s = s == null ? '' : String(s);
    const n = s.length;
    if (!n) return '';

    // Zero-allocation fast path for already-normalized ASCII strings
    let clean = true;
    let prevSpace = true;
    for (let i = 0; i < n; i++) {
      const c = s.charCodeAt(i);
      const cls = c < 128 ? CHAR_CLASS[c] : 0;
      if (cls === 1) prevSpace = false;
      else if (c === 32 && !prevSpace && i + 1 < n) prevSpace = true;
      else { clean = false; break; }
    }
    if (clean) return s;

    let out = '';
    let space = false;
    for (let i = 0; i < n; i++) {
      const c = s.charCodeAt(i);
      const cls = c < 128 ? CHAR_CLASS[c] : 0;
      let ch = 0;
      if (cls === 1) ch = c;
      else if (cls === 3) ch = c + 32;
      else if (c === 8216 || c === 8217) ch = 39;
      else if (cls === 2 || c === 160 || c === 12288) space = true;
      if (ch) {
        if (space && out.length) out += ' ';
        out += String.fromCharCode(ch);
        space = false;
      }
    }
    return out;
  }

  // 31-bit non-negative character presence bitmask for O(1) Levenshtein-<=1 pre-filtering
  function charMask(s) {
    let m = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 97 && c <= 122) m |= 1 << (c - 97);
      else if (c >= 48 && c <= 57) m |= 1 << 26;
      else if (c === 32) m |= 1 << 27;
      else if (c === 45) m |= 1 << 28;
      else if (c === 39) m |= 1 << 29;
      else m |= 1 << 30;
    }
    return m;
  }

  // Exact zero-allocation O(min(|a|, |b|)) check for Levenshtein(a, b) <= 1
  function isEditDistAtMost1(a, b) {
    const la = a.length;
    const lb = b.length;
    const diff = la - lb;
    if (diff > 1 || diff < -1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < la && j < lb) {
      if (a.charCodeAt(i) === b.charCodeAt(j)) {
        i++;
        j++;
      } else {
        if (++edits > 1) return false;
        if (diff > 0) i++;
        else if (diff < 0) j++;
        else { i++; j++; }
      }
    }
    return edits + (la - i) + (lb - j) <= 1;
  }

  function buildCategoryIndex(cat) {
    const exact = new Map();
    const buckets = TIER_ORDER.map((tierKey) => {
      const temp = [];
      for (const raw of (cat[tierKey] || [])) {
        const w = norm(raw);
        if (!w) continue;
        if (!exact.has(w)) exact.set(w, tierKey);
        if (w.length >= FUZZY_MIN_LEN) (temp[w.length] || (temp[w.length] = [])).push(w);
      }
      const byLen = new Array(temp.length);
      for (let l = FUZZY_MIN_LEN; l < temp.length; l++) {
        const words = temp[l];
        if (!words) continue;
        const masks = new Int32Array(words.length);
        for (let k = 0; k < words.length; k++) masks[k] = charMask(words[k]);
        byLen[l] = { words, masks };
      }
      return { tierKey, byLen };
    });
    const sampleRare = (cat.rare || []).slice(0, 6)
      .map((w) => w.replace(/\b\w/g, (c) => c.toUpperCase())).join(', ');
    return { exact, buckets, sampleRare };
  }

  function getCategoryIndex(cat) {
    let idx = indexCache.get(cat);
    if (!idx) {
      idx = buildCategoryIndex(cat);
      indexCache.set(cat, idx);
    }
    return idx;
  }

  function formatMsg(tierKey, raw, prompt, isZh) {
    if (tierKey === 'empty') return isZh ? '倒计时结束或未输入有效英文答案。' : 'Time expired or empty answer.';
    if (tierKey === 'rare') return isZh ? `“${raw}” 属于超稀有冷门答案！拿满 +100 稀有度加分！` : `"${raw}" is a super rare pick! Huge rarity bonus!`;
    if (tierKey === 'uncommon') return isZh ? `“${raw}” 是很不错的进阶冷门词——远高于平均水平！` : `"${raw}" is a solid uncommon answer — well above average!`;
    if (tierKey === 'common') return isZh ? `“${raw}” 答案正确，但太大众啦！下次尽量想更冷门的词。` : `"${raw}" is correct, but very popular. Think more niche next time!`;
    return isZh ? `“${raw}” 未在「${prompt}」的英文校验词库中找到（请检查英文拼写）。` : `"${raw}" wasn't found in our verified dictionary for "${prompt}".`;
  }

  function makeResult(tierKey, raw, prompt, matched, isZh) {
    const t = TIERS[tierKey];
    return { pts: t.pts, tierKey, tier: isZh ? t.zh : t.en, css: t.css, emoji: t.emoji, matched, msg: formatMsg(tierKey, raw, prompt, isZh) };
  }

  function evaluateAnswer(rawInput, cat, isZh = false) {
    const raw = String(rawInput ?? '');
    const prompt = (isZh && cat.zh && cat.zh[0]) || cat.prompt;
    const val = norm(raw);
    if (!val) return makeResult('empty', raw, prompt, null, isZh);

    const idx = getCategoryIndex(cat);
    // Exact lookup across all tiers first (O(1)) prevents fuzzy hijacking of exact lower-tier words
    const exactTier = idx.exact.get(val);
    if (exactTier) return makeResult(exactTier, raw, prompt, val, isZh);

    const len = val.length;
    if (len >= FUZZY_MIN_LEN) {
      const vm = charMask(val);
      for (const { tierKey, byLen } of idx.buckets) {
        const lo = Math.max(FUZZY_MIN_LEN, len - 1);
        const hi = Math.min(byLen.length - 1, len + 1);
        for (let tl = lo; tl <= hi; tl++) {
          const b = byLen[tl];
          if (!b) continue;
          for (let k = 0; k < b.words.length; k++) {
            const bm = b.masks[k];
            const d1 = vm & ~bm;
            const d2 = bm & ~vm;
            if ((d1 & (d1 - 1)) === 0 && (d2 & (d2 - 1)) === 0 && isEditDistAtMost1(val, b.words[k])) {
              return makeResult(tierKey, raw, prompt, b.words[k], isZh);
            }
          }
        }
      }
    }
    return makeResult('miss', raw, prompt, null, isZh);
  }

  function fnv1a32(seedStr) {
    const s = String(seedStr ?? '');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  // Deterministic non-mutating Fisher-Yates shuffle (guards xorshift32 zero fixed point)
  function seededShuffle(arr, seedStr) {
    let h = fnv1a32(seedStr) || 0x9e3779b9;
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      const j = (h >>> 0) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function pickDailyDeck(cats, dateStr, count = DAILY_ROUNDS) {
    return seededShuffle(cats, dateStr).slice(0, Math.max(0, Math.min(count | 0, cats.length)));
  }

  function parseSafeInt(raw) {
    const n = Number.parseInt(String(raw ?? '0'), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function nextGameState(state, pts) {
    const prevScore = parseSafeInt(state && state.score);
    const prevBest = parseSafeInt(state && state.bestScore);
    const prevStreak = parseSafeInt(state && state.streak);
    const add = Number.isFinite(pts) && pts > 0 ? Math.trunc(pts) : 0;
    const score = prevScore + add;
    return {
      score,
      bestScore: score > prevBest ? score : prevBest,
      streak: add >= 65 ? prevStreak + 1 : add === 0 ? 0 : prevStreak
    };
  }

  function computeTimeLeftMs(deadlineMs, nowMs, durationMs = ROUND_MS) {
    const rem = deadlineMs - nowMs;
    return !Number.isFinite(rem) || rem <= 0 ? 0 : Math.min(rem, durationMs);
  }

  function buildShareText({ dateStr, score, maxScore, emojis, url, isZh }) {
    return isZh
      ? `Krillion 冷门词每日挑战 (${dateStr}) — ${score}/${maxScore} 分\n${emojis}\n来挑战我的冷门词得分：${url}`
      : `Krillion Practice (${dateStr}) — ${score}/${maxScore}\n${emojis}\nBeat my rarity score: ${url}`;
  }

  function initApp(cats, doc, storage) {
    if (!Array.isArray(cats) || !cats.length || !doc) return null;
    const ui = {};
    for (const id of [
      'modeDaily', 'modeEndless', 'statScore', 'statBest', 'statStreak',
      'timerBar', 'roundMeta', 'promptTitle', 'answerInput', 'btnSubmit',
      'btnNext', 'feedbackBox', 'summaryBox'
    ]) ui[id] = doc.getElementById(id);
    if (!ui.modeDaily || !ui.answerInput || !ui.btnSubmit) return null;

    const isZh = (doc.documentElement && doc.documentElement.lang || '').toLowerCase().startsWith('zh');
    const readStore = (k) => { try { return storage ? storage.getItem(k) : null; } catch { return null; } };
    const writeStore = (k, v) => { try { if (storage) storage.setItem(k, String(v)); } catch {} };
    const node = (tag, props, children) => {
      const el = doc.createElement(tag);
      if (props) Object.assign(el, props);
      for (const ch of (children || [])) {
        el.appendChild(typeof ch === 'string' ? doc.createTextNode(ch) : ch);
      }
      return el;
    };

    let mode = 'daily';
    let roundIdx = 0;
    let dailyDeck = [];
    let currentCat = null;
    let roundResults = [];
    let timerId = null;
    let deadlineMs = 0;
    let lastBarPct = -1;
    let locked = false;
    let state = {
      score: 0,
      bestScore: parseSafeInt(readStore('krillion_best')),
      streak: parseSafeInt(readStore('krillion_streak'))
    };

    const setTimerPct = (pct) => {
      if (pct !== lastBarPct) {
        lastBarPct = pct;
        ui.timerBar.style.width = `${pct}%`;
      }
    };

    const updateHeader = () => {
      ui.statScore.textContent = String(state.score);
      ui.statBest.textContent = String(state.bestScore);
      ui.statStreak.textContent = String(state.streak);
    };

    function renderBox(container, nodes) {
      const frag = doc.createDocumentFragment();
      for (const n of nodes) frag.appendChild(n);
      container.textContent = '';
      container.appendChild(frag);
      container.classList.add('show');
    }

    function showDailySummary() {
      const dateStr = new Date().toISOString().slice(0, 10);
      const emojis = roundResults.map((r) => r.res.emoji).join('');
      const maxScore = dailyDeck.length * 100;
      const shareTxt = buildShareText({
        dateStr, score: state.score, maxScore, emojis,
        url: typeof location !== 'undefined' ? location.href : '', isZh
      });
      const btnShare = node('button', { type: 'button', className: 'btn btn-gold', id: 'btnCopyShare' }, [isZh ? '📋 复制分享战绩' : '📋 Share Result']);
      const btnEndless = node('button', { type: 'button', className: 'btn btn-primary', id: 'btnTryEndless' }, [isZh ? '继续无尽练习 →' : 'Play Endless Mode →']);
      btnShare.addEventListener('click', () => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          navigator.clipboard.writeText(shareTxt).then(() => {
            btnShare.textContent = isZh ? '✅ 已复制！' : '✅ Copied!';
          }).catch(() => {});
        }
      });
      btnEndless.addEventListener('click', () => switchMode('endless'));
      renderBox(ui.summaryBox, [
        node('h3', { className: 'summary-title' }, [isZh ? '今日 5 轮挑战完成！' : 'Daily 5-Round Challenge Complete!']),
        node('p', { className: 'summary-score' }, [`${state.score} / ${maxScore} ${isZh ? '分' : 'Points'}`]),
        node('p', { className: 'summary-bar' }, [emojis]),
        node('div', { className: 'summary-actions' }, [btnShare, btnEndless])
      ]);
    }

    function submitAnswer(overrideVal) {
      if (locked || !currentCat) return;
      locked = true;
      clearInterval(timerId);
      ui.answerInput.disabled = true;
      ui.btnSubmit.disabled = true;

      const res = evaluateAnswer(overrideVal !== undefined ? overrideVal : ui.answerInput.value, currentCat, isZh);
      const prevBest = state.bestScore;
      state = nextGameState(state, res.pts);
      if (state.bestScore > prevBest) writeStore('krillion_best', state.bestScore);
      writeStore('krillion_streak', state.streak);
      roundResults.push({ cat: currentCat.prompt, res });
      updateHeader();

      const tip = (isZh && currentCat.zh && currentCat.zh[1]) || currentCat.tip;
      renderBox(ui.feedbackBox, [
        node('span', { className: `tier-tag ${res.css}` }, [res.tier]),
        node('p', { className: 'feedback-msg' }, [res.msg]),
        node('div', { className: 'examples-list' }, [node('strong', null, [isZh ? '高分策略：' : 'Pro Strategy:']), ` ${tip}`]),
        node('div', { className: 'examples-list' }, [node('strong', null, [isZh ? '+100 冷门示例词：' : '+100 Rare Examples:']), ` ${getCategoryIndex(currentCat).sampleRare}`])
      ]);

      if (mode === 'daily' && roundIdx >= dailyDeck.length - 1) {
        showDailySummary();
      } else {
        ui.btnNext.style.display = 'inline-block';
        ui.btnNext.textContent = mode === 'daily'
          ? (isZh ? `下一轮 (${roundIdx + 2}/${dailyDeck.length}) →` : `Next Round (${roundIdx + 2}/${dailyDeck.length}) →`)
          : (isZh ? '下一题库 →' : 'Next Category →');
      }
    }

    function startRound() {
      clearInterval(timerId);
      locked = false;
      ui.feedbackBox.classList.remove('show');
      ui.summaryBox.classList.remove('show');
      ui.btnNext.style.display = 'none';
      ui.answerInput.disabled = false;
      ui.btnSubmit.disabled = false;
      ui.answerInput.value = '';

      if (mode === 'daily') {
        if (roundIdx >= dailyDeck.length) return;
        currentCat = dailyDeck[roundIdx];
        ui.roundMeta.textContent = isZh ? `每日挑战 • 第 ${roundIdx + 1} / ${dailyDeck.length} 轮` : `Daily Challenge • Round ${roundIdx + 1} of ${dailyDeck.length}`;
      } else {
        let pick = cats[Math.floor(Math.random() * cats.length)];
        if (cats.length > 1 && pick === currentCat) pick = cats[(cats.indexOf(currentCat) + 1) % cats.length];
        currentCat = pick;
        ui.roundMeta.textContent = isZh ? `无尽练习模式 • 第 ${roundIdx + 1} 轮` : `Endless Practice • Round ${roundIdx + 1}`;
      }

      ui.promptTitle.textContent = (isZh && currentCat.zh && currentCat.zh[0]) || currentCat.prompt;
      deadlineMs = Date.now() + ROUND_MS;
      setTimerPct(100);
      if (typeof ui.answerInput.focus === 'function') ui.answerInput.focus();
      timerId = setInterval(() => {
        const rem = computeTimeLeftMs(deadlineMs, Date.now(), ROUND_MS);
        setTimerPct(Math.round((rem / ROUND_MS) * 1000) / 10);
        if (rem <= 0) submitAnswer('');
      }, 100);
    }

    function switchMode(newMode) {
      mode = newMode === 'endless' ? 'endless' : 'daily';
      ui.modeDaily.classList.toggle('active', mode === 'daily');
      ui.modeEndless.classList.toggle('active', mode === 'endless');
      state = { score: 0, bestScore: state.bestScore, streak: state.streak };
      roundIdx = 0;
      roundResults = [];
      dailyDeck = pickDailyDeck(cats, new Date().toISOString().slice(0, 10), DAILY_ROUNDS);
      updateHeader();
      startRound();
    }

    ui.btnSubmit.addEventListener('click', () => submitAnswer());
    ui.answerInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (!locked) submitAnswer();
      else if (ui.btnNext.style.display !== 'none') { roundIdx++; startRound(); }
    });
    ui.btnNext.addEventListener('click', () => { roundIdx++; startRound(); });
    ui.modeDaily.addEventListener('click', () => switchMode('daily'));
    ui.modeEndless.addEventListener('click', () => switchMode('endless'));

    switchMode('daily');
    return { switchMode, submitAnswer, startRound, destroy: () => clearInterval(timerId), getState: () => ({ ...state, mode, roundIdx }) };
  }

  const api = {
    ROUND_MS, DAILY_ROUNDS, FUZZY_MIN_LEN, TIERS,
    escapeHtml, norm, charMask, isEditDistAtMost1,
    buildCategoryIndex, getCategoryIndex, evaluateAnswer,
    fnv1a32, seededShuffle, pickDailyDeck, parseSafeInt,
    nextGameState, computeTimeLeftMs, buildShareText, initApp
  };

  root.KrillionEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && Array.isArray(root.TRIVIA_CATEGORIES) && root.TRIVIA_CATEGORIES.length) {
    initApp(root.TRIVIA_CATEGORIES, document, typeof localStorage !== 'undefined' ? localStorage : null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
