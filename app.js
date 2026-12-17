// Rare Trivia / Krillion 25-Second Practice Simulator
(function () {
  const CATS = window.TRIVIA_CATEGORIES || [];
  if (!CATS.length) return;

  const elModeDaily = document.getElementById('modeDaily');
  const elModeEndless = document.getElementById('modeEndless');
  const elStatScore = document.getElementById('statScore');
  const elStatBest = document.getElementById('statBest');
  const elStatStreak = document.getElementById('statStreak');
  const elTimerBar = document.getElementById('timerBar');
  const elRoundMeta = document.getElementById('roundMeta');
  const elPrompt = document.getElementById('promptTitle');
  const elInput = document.getElementById('answerInput');
  const elSubmit = document.getElementById('btnSubmit');
  const elNext = document.getElementById('btnNext');
  const elFeedback = document.getElementById('feedbackBox');
  const elSummary = document.getElementById('summaryBox');

  let mode = 'daily'; // 'daily' (5 fixed rounds/day) or 'endless'
  let roundIdx = 0;
  let dailyDeck = [];
  let currentCat = null;
  let score = 0;
  let roundResults = [];
  let bestScore = parseInt(localStorage.getItem('krillion_best') || '0', 10);
  let streak = parseInt(localStorage.getItem('krillion_streak') || '0', 10);
  let timeLeft = 25.0;
  let timerId = null;
  let locked = false;

  // Seeded PRNG for Daily 5-Round Challenge (same prompts worldwide each day!)
  function seededShuffle(arr, seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
      const j = (h >>> 0) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function norm(s) {
    return (s || '').toLowerCase().trim().replace(/[^a-z0-9\s'-]/g, '').replace(/\s+/g, ' ');
  }

  // Small typo tolerance (Levenshtein <= 1 for words >= 5 chars)
  function editDist(a, b) {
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

  function matchList(val, list) {
    for (const item of list) {
      if (val === item) return item;
      if (val.length >= 5 && item.length >= 5 && editDist(val, item) <= 1) return item;
    }
    return null;
  }

  function evaluate(rawInput) {
    const val = norm(rawInput);
    if (!val) return { pts: 0, tier: 'Missed', css: 't-miss', emoji: '⬜', msg: 'Time expired or empty answer.' };
    if (matchList(val, currentCat.rare)) {
      return { pts: 100, tier: 'One in a Krillion! (+100)', css: 't-krillion', emoji: '🟣', msg: `"${rawInput}" is a super rare pick! Huge rarity bonus!` };
    }
    if (matchList(val, currentCat.uncommon)) {
      return { pts: 65, tier: 'Blue Whale Tier (+65)', css: 't-whale', emoji: '🔵', msg: `"${rawInput}" is a solid uncommon answer — well above average!` };
    }
    if (matchList(val, currentCat.common)) {
      return { pts: 25, tier: 'Plankton Tier (+25)', css: 't-common', emoji: '🟡', msg: `"${rawInput}" is correct, but very popular. Think more niche next time!` };
    }
    return { pts: 0, tier: 'Not Recognized (+0)', css: 't-miss', emoji: '🔴', msg: `"${rawInput}" wasn't found in our verified dictionary for "${currentCat.prompt}".` };
  }

  function updateHeader() {
    elStatScore.textContent = score;
    elStatBest.textContent = bestScore;
    elStatStreak.textContent = streak;
  }

  function startRound() {
    clearInterval(timerId);
    locked = false;
    elFeedback.classList.remove('show');
    elSummary.classList.remove('show');
    elNext.style.display = 'none';
    elInput.disabled = false;
    elSubmit.disabled = false;
    elInput.value = '';

    if (mode === 'daily') {
      currentCat = dailyDeck[roundIdx];
      elRoundMeta.textContent = `Daily Challenge • Round ${roundIdx + 1} of 5`;
    } else {
      currentCat = CATS[Math.floor(Math.random() * CATS.length)];
      elRoundMeta.textContent = `Endless Practice • Round ${roundIdx + 1}`;
    }

    elPrompt.textContent = currentCat.prompt;
    timeLeft = 25.0;
    elTimerBar.style.width = '100%';
    elInput.focus();

    timerId = setInterval(() => {
      timeLeft = Math.max(0, timeLeft - 0.1);
      elTimerBar.style.width = `${(timeLeft / 25) * 100}%`;
      if (timeLeft <= 0) {
        submitAnswer('');
      }
    }, 100);
  }

  function submitAnswer(overrideVal) {
    if (locked) return;
    locked = true;
    clearInterval(timerId);
    elInput.disabled = true;
    elSubmit.disabled = true;

    const val = overrideVal !== undefined ? overrideVal : elInput.value;
    const res = evaluate(val);
    score += res.pts;
    if (res.pts >= 65) streak += 1; else if (res.pts === 0) streak = 0;
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem('krillion_best', String(bestScore));
    }
    localStorage.setItem('krillion_streak', String(streak));
    roundResults.push({ cat: currentCat.prompt, res });
    updateHeader();

    const sampleRare = currentCat.rare.slice(0, 6).map(w => w.replace(/\b\w/g, c => c.toUpperCase())).join(', ');
    elFeedback.innerHTML = `
      <span class="tier-tag ${res.css}">${res.tier}</span>
      <p style="color:#fff;margin-bottom:6px;">${res.msg}</p>
      <div class="examples-list"><strong>Pro Strategy:</strong> ${currentCat.tip}</div>
      <div class="examples-list"><strong>+100 Rare Examples:</strong> ${sampleRare}</div>
    `;
    elFeedback.classList.add('show');

    if (mode === 'daily' && roundIdx >= 4) {
      showDailySummary();
    } else {
      elNext.style.display = 'inline-block';
      elNext.textContent = mode === 'daily' ? `Next Round (${roundIdx + 2}/5) →` : 'Next Category →';
    }
  }

  function showDailySummary() {
    const today = new Date().toISOString().slice(0, 10);
    const bar = roundResults.map(r => r.res.emoji).join('');
    const shareTxt = `Krillion Practice (${today}) — ${score}/500\n${bar}\nBeat my rarity score: ${window.location.href}`;
    elSummary.innerHTML = `
      <h3 style="color:#fff;margin-bottom:8px;">Daily 5-Round Challenge Complete!</h3>
      <p style="font-size:1.5rem;font-weight:900;color:#fbbf24;margin-bottom:6px;">${score} / 500 Points</p>
      <p style="font-size:1.4rem;letter-spacing:4px;margin-bottom:14px;">${bar}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-gold" id="btnCopyShare">📋 Share Result</button>
        <button type="button" class="btn btn-primary" id="btnTryEndless">Play Endless Mode →</button>
      </div>
    `;
    elSummary.classList.add('show');
    document.getElementById('btnCopyShare').addEventListener('click', () => {
      navigator.clipboard && navigator.clipboard.writeText(shareTxt).then(() => {
        document.getElementById('btnCopyShare').textContent = '✅ Copied!';
      });
    });
    document.getElementById('btnTryEndless').addEventListener('click', () => switchMode('endless'));
  }

  function switchMode(newMode) {
    mode = newMode;
    elModeDaily.classList.toggle('active', mode === 'daily');
    elModeEndless.classList.toggle('active', mode === 'endless');
    score = 0;
    roundIdx = 0;
    roundResults = [];
    const today = new Date().toISOString().slice(0, 10);
    dailyDeck = seededShuffle(CATS, today).slice(0, 5);
    updateHeader();
    startRound();
  }

  elSubmit.addEventListener('click', () => submitAnswer());
  elInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (!locked) submitAnswer();
      else if (elNext.style.display !== 'none') { roundIdx++; startRound(); }
    }
  });
  elNext.addEventListener('click', () => { roundIdx++; startRound(); });
  elModeDaily.addEventListener('click', () => switchMode('daily'));
  elModeEndless.addEventListener('click', () => switchMode('endless'));

  switchMode('daily');
})();
