// Rare Trivia / Krillion 25-Second Practice Simulator
(function () {
  const CATS = window.TRIVIA_CATEGORIES || [];
  if (!CATS.length) return;
  const IS_ZH = (document.documentElement.lang || '').toLowerCase().startsWith('zh');
  const PROMPT_ZH = {
    "us-states": "说出一个美国州名（输入英文）",
    "dog-breeds": "说出一种犬种名称（输入英文）",
    "elements": "说出一种元素周期表化学元素（输入英文）",
    "world-capitals": "说出一个国家首都（输入英文）",
    "musical-instruments": "说出一种乐器（输入英文）",
    "fruits": "说出一种水果（输入英文）",
    "olympic-sports": "说出一项奥运会比赛项目（输入英文）",
    "ocean-animals": "说出一种海洋生物（输入英文）",
    "board-games": "说出一款桌游名称（输入英文）",
    "programming-languages": "说出一种编程语言（输入英文）",
    "pizza-toppings": "说出一种披萨配料（输入英文）",
    "moons-space": "说出一颗太阳系行星或卫星（输入英文）"
  };
  const TIP_ZH = {
    "us-states": "避开 California、Texas、New York、Florida，优先选怀俄明/佛蒙特等小州（如 Wyoming、Vermont、Delaware）。",
    "dog-breeds": "跳过 Golden Retriever、Poodle、Husky，冷门牧羊犬与视觉猎犬稳拿 +100（如 Saluki、Puli、Basenji）。",
    "elements": "避开 Gold、Oxygen、Carbon、Iron，镧系元素和过渡金属全是宝藏（如 Osmium、Iridium、Bismuth）。",
    "world-capitals": "跳过 Paris、Tokyo、London，中亚、太平洋岛国和欧洲小国首都得分最高（如 Vaduz、Thimphu、Suva）。",
    "musical-instruments": "跳过 Piano、Guitar、Violin，民族乐器与巴洛克乐器极易拿高分（如 Erhu、Pipa、Guzheng、Theremin）。",
    "fruits": "忘掉 Apple、Banana、Mango，东南亚与小众热带水果几乎都是 +100（如 Yuzu、Loquat、Rambutan、Salak）。",
    "olympic-sports": "避开 Swimming、Basketball、Tennis，考虑冰雪滑行项目或小众田径/马术（如 Luge、Skeleton、Keirin）。",
    "ocean-animals": "别填 Shark、Whale、Dolphin，深海生物和无脊椎动物最稳（如 Coelacanth、Nudibranch、Oarfish）。",
    "board-games": "避开 Monopoly、Chess、Uno，现代德式桌游和古典抽象棋胜率最高（如 Scythe、Azul、Xiangqi、Shogi）。",
    "programming-languages": "避开 Python、JavaScript、Java、C++，函数式或小众语言轻松 +100（如 Erlang、Gleam、Ada、Forth）。",
    "pizza-toppings": "跳过 Pepperoni、Cheese、Mushroom，精品奶酪、香草与意式腌肉最冷门（如 Burrata、Nduja、Capers）。",
    "moons-space": "跳过 Mars、Earth、Jupiter，土星/天王星/海王星卫星几乎全是 +100（如 Mimas、Oberon、Miranda）。"
  };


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
    const pName = (IS_ZH && PROMPT_ZH[currentCat.id]) ? PROMPT_ZH[currentCat.id] : currentCat.prompt;
    if (!val) return { pts: 0, tier: IS_ZH ? '未作答 (+0)' : 'Missed', css: 't-miss', emoji: '⬜', msg: IS_ZH ? '倒计时结束或未输入有效英文答案。' : 'Time expired or empty answer.' };
    if (matchList(val, currentCat.rare)) {
      return { pts: 100, tier: IS_ZH ? '万中无一！(+100)' : 'One in a Krillion! (+100)', css: 't-krillion', emoji: '🟣', msg: IS_ZH ? `“${rawInput}” 属于超稀有冷门答案！拿满 +100 稀有度加分！` : `"${rawInput}" is a super rare pick! Huge rarity bonus!` };
    }
    if (matchList(val, currentCat.uncommon)) {
      return { pts: 65, tier: IS_ZH ? '蓝鲸级冷门 (+65)' : 'Blue Whale Tier (+65)', css: 't-whale', emoji: '🔵', msg: IS_ZH ? `“${rawInput}” 是很不错的进阶冷门词——远高于平均水平！` : `"${rawInput}" is a solid uncommon answer — well above average!` };
    }
    if (matchList(val, currentCat.common)) {
      return { pts: 25, tier: IS_ZH ? '浮游生物常见词 (+25)' : 'Plankton Tier (+25)', css: 't-common', emoji: '🟡', msg: IS_ZH ? `“${rawInput}” 答案正确，但太大众啦！下次尽量想更冷门的词。` : `"${rawInput}" is correct, but very popular. Think more niche next time!` };
    }
    return { pts: 0, tier: IS_ZH ? '词库未收录 (+0)' : 'Not Recognized (+0)', css: 't-miss', emoji: '🔴', msg: IS_ZH ? `“${rawInput}” 未在「${pName}」的英文校验词库中找到（请检查英文拼写）。` : `"${rawInput}" wasn't found in our verified dictionary for "${currentCat.prompt}".` };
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
      elRoundMeta.textContent = IS_ZH ? `每日挑战 • 第 ${roundIdx + 1} / 5 轮` : `Daily Challenge • Round ${roundIdx + 1} of 5`;
    } else {
      currentCat = CATS[Math.floor(Math.random() * CATS.length)];
      elRoundMeta.textContent = IS_ZH ? `无尽练习模式 • 第 ${roundIdx + 1} 轮` : `Endless Practice • Round ${roundIdx + 1}`;
    }

    elPrompt.textContent = (IS_ZH && PROMPT_ZH[currentCat.id]) ? PROMPT_ZH[currentCat.id] : currentCat.prompt;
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
      <div class="examples-list"><strong>${IS_ZH ? '高分策略：' : 'Pro Strategy:'}</strong> ${(IS_ZH && TIP_ZH[currentCat.id]) ? TIP_ZH[currentCat.id] : currentCat.tip}</div>
      <div class="examples-list"><strong>${IS_ZH ? '+100 冷门示例词：' : '+100 Rare Examples:'}</strong> ${sampleRare}</div>
    `;
    elFeedback.classList.add('show');

    if (mode === 'daily' && roundIdx >= 4) {
      showDailySummary();
    } else {
      elNext.style.display = 'inline-block';
      elNext.textContent = IS_ZH ? (mode === 'daily' ? `下一轮 (${roundIdx + 2}/5) →` : '下一题库 →') : (mode === 'daily' ? `Next Round (${roundIdx + 2}/5) →` : 'Next Category →');
    }
  }

  function showDailySummary() {
    const today = new Date().toISOString().slice(0, 10);
    const bar = roundResults.map(r => r.res.emoji).join('');
    const shareTxt = IS_ZH
      ? `Krillion 冷门词每日挑战 (${today}) — ${score}/500 分\n${bar}\n来挑战我的冷门词得分：${window.location.href}`
      : `Krillion Practice (${today}) — ${score}/500\n${bar}\nBeat my rarity score: ${window.location.href}`;
    elSummary.innerHTML = `
      <h3 style="color:#fff;margin-bottom:8px;">${IS_ZH ? '今日 5 轮挑战完成！' : 'Daily 5-Round Challenge Complete!'}</h3>
      <p style="font-size:1.5rem;font-weight:900;color:#fbbf24;margin-bottom:6px;">${score} / 500 ${IS_ZH ? '分' : 'Points'}</p>
      <p style="font-size:1.4rem;letter-spacing:4px;margin-bottom:14px;">${bar}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-gold" id="btnCopyShare">${IS_ZH ? '📋 复制分享战绩' : '📋 Share Result'}</button>
        <button type="button" class="btn btn-primary" id="btnTryEndless">${IS_ZH ? '继续无尽练习 →' : 'Play Endless Mode →'}</button>
      </div>
    `;
    elSummary.classList.add('show');
    document.getElementById('btnCopyShare').addEventListener('click', () => {
      navigator.clipboard && navigator.clipboard.writeText(shareTxt).then(() => {
        document.getElementById('btnCopyShare').textContent = IS_ZH ? '✅ 已复制！' : '✅ Copied!';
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
