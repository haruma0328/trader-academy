/* TRADER ACADEMY game layer: profile virtual capital + judgement review.
   Official capital only moves on unique challenges (first clear of each
   built-in replay scenario per season, and the daily judgement). Replays,
   CSV imports and free practice never move official capital. */
(function () {
  "use strict";
  var KEY = "ta_v1_game_ledger";
  var INITIAL = 1000000;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function yen(n) {
    var v = Math.round(Number(n) || 0);
    return (v < 0 ? "-¥" : "¥") + Math.abs(v).toLocaleString("ja-JP");
  }
  function signedYen(n) {
    var v = Math.round(Number(n) || 0);
    return (v > 0 ? "+" : "") + yen(v);
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function defaultState() {
    return {
      version: 1, season: 1, initial: INITIAL, balance: INITIAL, peak: INITIAL,
      entries: [], seasons: [], reviews: [], xp: 0, badges: {}, daily: {}
    };
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    if (!s || typeof s !== "object") s = defaultState();
    var d = defaultState();
    Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
    if (!Array.isArray(s.entries)) s.entries = [];
    if (!Array.isArray(s.seasons)) s.seasons = [];
    if (!Array.isArray(s.reviews)) s.reviews = [];
    if (!s.badges || typeof s.badges !== "object") s.badges = {};
    if (!s.daily || typeof s.daily !== "object") s.daily = {};
    s.season = Math.max(1, Math.floor(Number(s.season) || 1));
    s.initial = INITIAL;
    /* Balance is derived from the current-season ledger, so a tampered or
       stale cached balance cannot drift from the recorded entries. */
    var bal = INITIAL, peak = INITIAL;
    s.entries.filter(function (e) { return e && e.season === s.season; })
      .forEach(function (e) {
        bal += Number(e.delta) || 0;
        e.balanceAfter = Math.round(bal);
        peak = Math.max(peak, bal);
      });
    s.balance = Math.round(bal);
    s.peak = Math.round(Math.max(peak, Number(s.peak) || INITIAL));
    return s;
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  function entryIdFor(kind, id, season) {
    return kind + ":" + id + ":s" + season;
  }
  function isOfficialAvailable(kind, id) {
    var s = load();
    if (kind === "daily") {
      return !s.entries.some(function (e) { return e && e.kind === "daily" && e.challengeId === id; });
    }
    var eid = entryIdFor(kind, id, s.season);
    return !s.entries.some(function (e) { return e && e.id === eid; });
  }
  function recordOfficial(opts) {
    var s = load();
    var eid = opts.kind === "daily"
      ? "daily:" + opts.challengeId
      : entryIdFor(opts.kind, opts.challengeId, s.season);
    var existing = s.entries.find(function (e) { return e && e.id === eid; });
    if (existing) return { recorded: false, duplicate: true, entry: existing, state: s };
    var delta = Math.round(Number(opts.delta) || 0);
    delta = Math.max(delta, -s.balance); /* balance never goes below zero */
    var entry = {
      id: eid, kind: opts.kind, challengeId: opts.challengeId,
      label: opts.label || opts.challengeId, season: s.season,
      at: new Date().toISOString(), delta: delta,
      balanceAfter: s.balance + delta,
      score: (opts.score == null ? null : Math.round(opts.score)),
      meta: opts.meta || {}
    };
    s.entries.push(entry);
    s.balance = entry.balanceAfter;
    s.peak = Math.max(s.peak, s.balance);
    if (entry.score != null) s.xp += Math.round(entry.score / 5);
    save(s);
    renderProfile();
    renderHomeGame();
    return { recorded: true, duplicate: false, entry: entry, state: s };
  }
  function recordReview(review) {
    var s = load();
    if (review && review.runId && s.reviews.some(function (r) { return r.runId === review.runId; })) return s;
    s.reviews.unshift(review);
    s.reviews = s.reviews.slice(0, 50);
    save(s);
    return s;
  }

  /* ---------- judgement scoring (process, not P/L) ---------- */
  var CATEGORIES = [
    ["rationale", "根拠の具体性"],
    ["invalidation", "反証条件"],
    ["riskDesign", "リスク設計"],
    ["sizing", "ポジションサイズ"],
    ["discipline", "実行規律・見送り"]
  ];
  function rationaleScore(reason) {
    var t = String(reason || "").trim();
    var score = 0;
    if (t.length >= 8) score += 6;
    if (t.length >= 20) score += 4;
    if (/(トレンド|移動平均|押し目|戻り|支持|抵抗|レンジ|ブレイク|上抜け|下抜け|高値|安値|出来高|ギャップ|反発|収束|放れ)/.test(t)) score += 6;
    if (/(割ったら|割れたら|上回ったら|下回ったら|超えたら|抜けたら|撤退|損切り|反証|崩れたら)/.test(t)) score += 2;
    if (/[0-9０-９]/.test(t) || /(直近安値|直近高値|支持線|抵抗線|移動平均線)/.test(t)) score += 2;
    return clamp(score, 0, 20);
  }
  function scoreTrade(t) {
    var rr = (t.stopPct > 0 && t.tpPct > 0) ? t.tpPct / t.stopPct : 0;
    var riskDesign = 0;
    if (t.stopPct > 0) riskDesign += 7;
    if (t.tpPct > 0) riskDesign += 4;
    if (rr >= 1.5) riskDesign += 6; else if (rr >= 1) riskDesign += 4; else if (rr > 0) riskDesign += 1;
    if (t.stopPct >= 1 && t.stopPct <= 8) riskDesign += 3;
    else if (t.stopPct > 0 && t.stopPct <= 15) riskDesign += 1;
    var sizing = 0;
    if (t.riskPct == null || !isFinite(t.riskPct)) sizing = 2;
    else if (t.riskPct <= 1) sizing = 20;
    else if (t.riskPct <= 2) sizing = 17;
    else if (t.riskPct <= 5) sizing = 11;
    else if (t.riskPct <= 10) sizing = 6;
    else sizing = 2;
    if (t.positionPct > 80) sizing = Math.min(sizing, 8);
    var discipline = 10;
    if (t.exitType === "stop" || t.exitType === "tp") discipline = 20;
    else if (t.exitType === "gap-stop" || t.exitType === "gap-tp") discipline = 18;
    else if (t.exitType === "final") discipline = 13;
    else if (t.exitType === "manual") discipline = t.holdingBars >= 3 ? 14 : 10;
    if (t.warningsIgnored) discipline -= Math.min(8, t.warningsIgnored * 3);
    var invalidation = (t.stopPct > 0 ? 12 : 0) +
      (/(割ったら|割れたら|上回ったら|下回ったら|超えたら|抜けたら|撤退|反証|崩れたら)/.test(t.reason || "") ? 8 : 0);
    return {
      rationale: rationaleScore(t.reason),
      invalidation: clamp(invalidation, 0, 20),
      riskDesign: clamp(riskDesign, 0, 20),
      sizing: clamp(sizing, 0, 20),
      discipline: clamp(discipline, 0, 20)
    };
  }
  function scoreSkip(s) {
    /* Waiting is scored on context: unclear trend / extension / thin volume
       makes skipping a good decision; skipping a clean setup is neutral. */
    var base = 11;
    if (Math.abs(s.trendPct || 0) < 2) base += 4;
    if (Math.abs(s.lastMovePct || 0) > 3) base += 3;
    if (s.volumeRatio != null && s.volumeRatio < 0.8) base += 2;
    if (Math.abs(s.trendPct || 0) > 5 && Math.abs(s.lastMovePct || 0) <= 3 && !s.holding) base = 8;
    if (s.holding) base = Math.max(base, 13);
    var rationale = s.reason ? rationaleScore(s.reason) : 8;
    return {
      rationale: rationale,
      invalidation: s.reason && /(割ったら|上回ったら|超えたら|抜けたら|反証|崩れたら)/.test(s.reason) ? 16 : 11,
      riskDesign: 15, sizing: 16,
      discipline: clamp(base, 0, 20)
    };
  }
  function scoreReplay(input) {
    var trades = input.trades || [], skips = input.skips || [];
    var parts = [];
    trades.forEach(function (t) { parts.push({ cats: scoreTrade(t), weight: 2 }); });
    skips.forEach(function (s) { parts.push({ cats: scoreSkip(s), weight: 1 }); });
    var cats = {}, totalWeight = 0;
    CATEGORIES.forEach(function (c) { cats[c[0]] = 0; });
    parts.forEach(function (p) {
      totalWeight += p.weight;
      CATEGORIES.forEach(function (c) { cats[c[0]] += p.cats[c[0]] * p.weight; });
    });
    if (!totalWeight) {
      CATEGORIES.forEach(function (c) { cats[c[0]] = 10; });
    } else {
      CATEGORIES.forEach(function (c) { cats[c[0]] = Math.round(cats[c[0]] / totalWeight); });
    }
    var score = CATEGORIES.reduce(function (a, c) { return a + cats[c[0]]; }, 0);
    var realized = Number(input.realized) || 0;
    var goodJudgement = score >= 65;
    var goodResult = realized > 0;
    var quadrant = realized === 0
      ? (goodJudgement ? "良い判断・結果は横ばい" : "悪い判断・結果は横ばい")
      : goodJudgement
        ? (goodResult ? "良い判断・良い結果" : "良い判断・悪い結果（想定内損失）")
        : (goodResult ? "悪い判断・良い結果（運）" : "悪い判断・悪い結果");
    var weakest = CATEGORIES.slice().sort(function (a, b) { return cats[a[0]] - cats[b[0]]; })[0];
    return {
      score: score, categories: cats, quadrant: quadrant,
      weakest: weakest[0], weakestLabel: weakest[1],
      trades: trades.length, skips: skips.length, realized: Math.round(realized)
    };
  }
  var LESSON_FOR = {
    rationale: ["08-34", "Lesson 34 期待値とリスク管理", "casestudy", "ケーススタディで根拠を言語化"],
    invalidation: ["07-27", "Lesson 27 エントリー・出口設計", "casestudy", "ケーススタディで反証条件を練習"],
    riskDesign: ["08-31", "Lesson 31 リスクリワード", "calculators", "計算ツール集でRRを確認"],
    sizing: ["08-32", "Lesson 32 ポジションサイズ", "calculators", "計算ツール集で株数を逆算"],
    discipline: ["10-40", "Lesson 40 週次レビューと記録", "review", "復習リストで弱点を固める"]
  };
  function reviewHtml(review, opts) {
    opts = opts || {};
    var bars = CATEGORIES.map(function (c) {
      var v = review.categories[c[0]];
      return '<div class="ta-game-cat"><span>' + c[1] + '</span>' +
        '<span class="ta-game-catbar"><i style="width:' + (v * 5) + '%"></i></span>' +
        '<b>' + v + '/20</b></div>';
    }).join("");
    var lesson = LESSON_FOR[review.weakest] || LESSON_FOR.rationale;
    return '<div class="ta-game-review">' +
      '<div class="ta-game-review-head"><span class="ta-game-mascot" data-game-mascot="' +
      (review.score >= 65 ? "yousen" : "inen") + '"></span>' +
      '<div><b>判断レビュー：' + review.score + '点</b>（損益とは別に、判断プロセスを採点）<br>' +
      '<span class="ta-game-quadrant">' + esc(review.quadrant) + '</span>' +
      '<span class="small muted">　取引' + review.trades + '回／見送り・保有継続' + review.skips + '回</span></div></div>' +
      bars +
      '<p class="small">' + (opts.csv
        ? "CSV練習では未来の値動きを知らない前提で、方向の正誤ではなくプロセス中心に採点しています。結果を知った後知恵で断定しないのがポイントです。"
        : "儲かったかどうかと、判断が良かったかどうかは別です。良い判断でも想定内損失は起きますし、悪い判断が運で勝つこともあります。") + '</p>' +
      '<p class="small"><b>次に練習するなら：</b>' + (review.categories[review.weakest] >= 18
        ? "全カテゴリが高水準です。同じ規律を別のシナリオでも再現できるか試しましょう。"
        : "いちばん伸びしろがあるのは「" + esc(review.weakestLabel) + "」です。") + '</p>' +
      '<div class="ta-game-actions">' +
      '<button type="button" class="ta-quick-button" data-game-lesson="' + lesson[0] + '">' + esc(lesson[1]) + 'へ</button>' +
      '<button type="button" class="ta-quick-button" data-game-view="' + lesson[2] + '">' + esc(lesson[3]) + '</button>' +
      '<button type="button" class="ta-quick-button" data-game-view="account">プロフィール資金を見る</button>' +
      '</div></div>';
  }

  /* ---------- profile capital card ---------- */
  function stats(s) {
    var entries = s.entries.filter(function (e) { return e.season === s.season; });
    var scored = entries.filter(function (e) { return e.score != null; });
    var peak = INITIAL, maxDd = 0, points = [INITIAL];
    entries.forEach(function (e) {
      points.push(e.balanceAfter);
      peak = Math.max(peak, e.balanceAfter);
      if (peak > 0) maxDd = Math.max(maxDd, (peak - e.balanceAfter) / peak * 100);
    });
    return {
      entries: entries, points: points, maxDd: maxDd,
      avgScore: scored.length
        ? Math.round(scored.reduce(function (a, e) { return a + e.score; }, 0) / scored.length)
        : null
    };
  }
  function graphSvg(points) {
    if (points.length < 2) points = [INITIAL, points[0] || INITIAL];
    var W = 640, H = 150, L = 14, R = 14, T = 14, B = 24;
    var mn = Math.min.apply(null, points.concat([INITIAL])) * 0.98;
    var mx = Math.max.apply(null, points.concat([INITIAL])) * 1.02;
    if (mx - mn < 1000) { mx += 500; mn -= 500; }
    var x = function (i) { return L + (W - L - R) * (points.length === 1 ? 0 : i / (points.length - 1)); };
    var y = function (v) { return T + (mx - v) / (mx - mn) * (H - T - B); };
    var line = points.map(function (v, i) { return x(i).toFixed(1) + "," + y(v).toFixed(1); }).join(" ");
    var dots = points.map(function (v, i) {
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="4" fill="#FF6B4A" stroke="#1E2A3A" stroke-width="1.6"/>';
    }).join("");
    return '<svg class="ta-game-graph" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="仮想資金の推移">' +
      '<line x1="' + L + '" y1="' + y(INITIAL) + '" x2="' + (W - R) + '" y2="' + y(INITIAL) +
      '" stroke="#D8C7AC" stroke-dasharray="6 5"/><text x="' + L + '" y="' + (y(INITIAL) - 5) +
      '" font-size="11" fill="#4E6076">元金100万円</text>' +
      '<polyline points="' + line + '" fill="none" stroke="#177A4C" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      dots + '</svg>';
  }
  function renderProfile() {
    var host = document.getElementById("taGameProfile");
    if (!host) return;
    var s = load(), st = stats(s);
    var ratio = (s.balance / INITIAL - 1) * 100;
    var canRestart = s.balance <= INITIAL * 0.5;
    var ledger = st.entries.slice().reverse().slice(0, 12).map(function (e) {
      return '<div class="ta-game-ledger-row"><span>' + esc(e.label) +
        (e.score != null ? ' <span class="small muted">判断' + e.score + '点</span>' : "") +
        '<br><span class="small muted">' + esc(String(e.at || "").slice(0, 10)) + '</span></span>' +
        '<b class="' + (e.delta >= 0 ? "ta-game-plus" : "ta-game-minus") + '">' + signedYen(e.delta) +
        '</b><span class="small muted">残高 ' + yen(e.balanceAfter) + '</span></div>';
    }).join("");
    var pastSeasons = s.seasons.length
      ? '<p class="small muted">過去シーズン：' + s.seasons.map(function (x) {
          return "S" + x.season + " 最終" + yen(x.finalBalance);
        }).join("／") + '</p>' : "";
    host.innerHTML =
      '<div class="ta-game-profile-head"><span class="ta-game-mascot" data-game-mascot="yousen"></span>' +
      '<div><div class="eyebrow">VIRTUAL CAPITAL · SEASON ' + s.season + '</div>' +
      '<h3>学習用仮想資金</h3>' +
      '<p class="small muted">元金100万円から始まる、学習専用の仮想資金です。実在のお金ではなく、換金・交換・景品への交換はできません。' +
      '公式資金が動くのは、内蔵リプレイ各シナリオの初回完了とデイリー判断だけ。再挑戦・CSV・自由練習は練習モードで、公式資金には反映されません。' +
      'クイズやケーススタディは資金ではなく、判断スコアとランク側に反映されます。</p></div></div>' +
      '<div class="ta-game-stats">' +
      '<div class="stat-tile"><span class="small muted">現在の仮想資金</span><span class="num">' + yen(s.balance) + '</span></div>' +
      '<div class="stat-tile"><span class="small muted">元金比</span><span class="num">' + (ratio >= 0 ? "+" : "") + ratio.toFixed(1) + '%</span></div>' +
      '<div class="stat-tile"><span class="small muted">累計損益</span><span class="num">' + signedYen(s.balance - INITIAL) + '</span></div>' +
      '<div class="stat-tile"><span class="small muted">最大ドローダウン</span><span class="num">' + st.maxDd.toFixed(1) + '%</span></div>' +
      '<div class="stat-tile"><span class="small muted">公式挑戦</span><span class="num">' + st.entries.length + '回</span></div>' +
      '<div class="stat-tile"><span class="small muted">平均判断スコア</span><span class="num">' + (st.avgScore == null ? "—" : st.avgScore + "点") + '</span></div>' +
      '</div>' +
      graphSvg(st.points) +
      '<div id="taGameRank"></div>' +
      (ledger ? '<h4>公式資金の台帳</h4><div class="ta-game-ledger">' + ledger + '</div>'
              : '<p class="small muted">まだ公式挑戦の記録はありません。チャートリプレイの内蔵シナリオを最後まで終えると、初回だけ損益がここに反映されます。</p>') +
      pastSeasons +
      '<div class="ta-game-actions">' +
      '<button type="button" data-game-view="simulator">公式シナリオに挑戦</button>' +
      '<button type="button" class="secondary" id="taGameDailyBtn">今日のチャート判断</button>' +
      '</div>' +
      (canRestart
        ? '<div class="callout small"><b>再建シーズンの条件を満たしています。</b>' +
          '資金が元金の半分以下になったため、振り返りを書くと新しいシーズンを100万円から始められます。' +
          '過去シーズンの記録は消えずに残ります。安易なリセットで損失をなかったことにはできません。' +
          '<textarea id="taGameReflection" rows="3" maxlength="400" placeholder="例：損切りを遠ざけて損失を広げた。次は1回のリスクを資金の1%以内にする" style="width:100%;margin-top:8px"></textarea>' +
          '<button type="button" class="secondary" id="taGameRestart" style="margin-top:8px">振り返りを保存して新シーズン開始</button>' +
          '<p class="small muted" id="taGameRestartMsg"></p></div>'
        : '<p class="small muted">シーズン再開始は、資金が元金の半分以下になり、振り返りを書いた場合だけ可能です。無制限リセットはできません。</p>');
    host.querySelectorAll("[data-game-mascot]").forEach(function (el) {
      if (window.taMascotSvg) el.innerHTML = window.taMascotSvg[el.dataset.gameMascot]();
    });
    var dailyBtn = document.getElementById("taGameDailyBtn");
    if (dailyBtn) dailyBtn.addEventListener("click", function () {
      if (window.TAGameDaily) window.TAGameDaily.open();
      else if (typeof window.switchView === "function") window.switchView("simulator");
    });
    var restart = document.getElementById("taGameRestart");
    if (restart) restart.addEventListener("click", function () {
      var text = (document.getElementById("taGameReflection").value || "").trim();
      var msg = document.getElementById("taGameRestartMsg");
      if (text.length < 20) { msg.textContent = "振り返りを20文字以上書いてから開始しましょう。何を直すかが次のシーズンの武器になります。"; return; }
      var cur = load();
      if (cur.balance > INITIAL * 0.5) { msg.textContent = "再開始条件を満たしていません。"; return; }
      cur.seasons.push({
        season: cur.season, finalBalance: cur.balance,
        entries: cur.entries.filter(function (e) { return e.season === cur.season; }).length,
        reflection: text, endedAt: new Date().toISOString()
      });
      cur.season += 1;
      cur.balance = INITIAL;
      cur.peak = INITIAL;
      save(cur);
      renderProfile();
      renderHomeGame();
    });
    if (window.TAGameRank) window.TAGameRank.render();
  }
  function injectProfile() {
    var account = document.getElementById("account");
    if (!account || document.getElementById("taGameProfile")) return;
    var card = account.querySelector(":scope > .card") || account;
    var host = document.createElement("div");
    host.id = "taGameProfile";
    host.className = "card ta-game-profile";
    var grid = card.querySelector(":scope > .grid");
    if (grid && grid.nextSibling) card.insertBefore(host, grid.nextSibling);
    else card.appendChild(host);
    renderProfile();
  }

  /* Home strip is filled by stage 2 (daily / rank); keep a safe no-op here. */
  function renderHomeGame() {
    if (window.TAGameHome) window.TAGameHome.render();
  }

  document.addEventListener("click", function (e) {
    var lessonBtn = e.target.closest ? e.target.closest("[data-game-lesson]") : null;
    if (lessonBtn) { location.hash = "#lesson/" + lessonBtn.dataset.gameLesson; return; }
    var viewBtn = e.target.closest ? e.target.closest("[data-game-view]") : null;
    if (viewBtn && typeof window.switchView === "function") window.switchView(viewBtn.dataset.gameView);
  });
  window.addEventListener("hashchange", function () { setTimeout(renderProfile, 60); });

  window.TAGame = {
    KEY: KEY, INITIAL: INITIAL, load: load, save: save,
    balance: function () { return load().balance; },
    season: function () { return load().season; },
    isOfficialAvailable: isOfficialAvailable,
    recordOfficial: recordOfficial, recordReview: recordReview,
    scoreReplay: scoreReplay, scoreTrade: scoreTrade, scoreSkip: scoreSkip,
    reviewHtml: reviewHtml, renderProfile: renderProfile, stats: stats,
    yen: yen, signedYen: signedYen, esc: esc
  };

  function init() { injectProfile(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
