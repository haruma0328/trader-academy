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
  var KNOWN_BADGES = {
    "first-official": 1, "official-3": 1, "score-80": 1, "good-skip": 1,
    "daily-3": 1, "daily-7": 1, "study-7": 1, "lesson-10": 1, "lesson-41": 1
  };
  function validDateKey(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ""))) return false;
    var p = String(v).split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }
  function sanitizeEntry(e) {
    if (!e || typeof e !== "object" || Array.isArray(e)) return null;
    var kind = e.kind, challengeId = String(e.challengeId || "");
    var season = Math.floor(Number(e.season));
    if (!(season >= 1 && season <= 999)) return null;
    if (kind === "daily") {
      if (!validDateKey(challengeId)) return null;
    } else if (kind === "replay") {
      if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(challengeId)) return null;
    } else return null;
    var expectedId = kind === "daily" ? "daily:" + challengeId
      : "replay:" + challengeId + ":s" + season;
    if (e.id !== expectedId) return null;
    var delta = Number(e.delta);
    if (!isFinite(delta) || Math.abs(delta) > 100000000) return null;
    var score = e.score == null ? null : Number(e.score);
    if (score != null && (!isFinite(score) || score < 0 || score > 100)) return null;
    var at = typeof e.at === "string" && e.at.length <= 40 && !isNaN(Date.parse(e.at))
      ? e.at : new Date(0).toISOString();
    var meta = e.meta && typeof e.meta === "object" && !Array.isArray(e.meta) ? e.meta : {};
    /* Keep only bounded, plain meta values so a restored backup cannot smuggle
       oversized or executable-looking payloads into the ledger. */
    var cleanMeta = {};
    ["direction", "directionLabel", "exitType", "quadrant"].forEach(function (k) {
      if (typeof meta[k] === "string") cleanMeta[k] = meta[k].slice(0, 80);
    });
    ["r", "entry", "exit", "trades", "skips"].forEach(function (k) {
      if (isFinite(Number(meta[k]))) cleanMeta[k] = Number(meta[k]);
    });
    if (meta.review && typeof meta.review === "object" && isFinite(Number(meta.review.score))) {
      cleanMeta.review = {
        score: clamp(Math.round(Number(meta.review.score)), 0, 100),
        categories: {}, quadrant: String(meta.review.quadrant || "").slice(0, 80),
        weakest: String(meta.review.weakest || "rationale").slice(0, 30),
        weakestLabel: String(meta.review.weakestLabel || "").slice(0, 40),
        trades: Math.max(0, Math.floor(Number(meta.review.trades) || 0)),
        skips: Math.max(0, Math.floor(Number(meta.review.skips) || 0)),
        realized: clamp(Math.round(Number(meta.review.realized) || 0), -100000000, 100000000)
      };
      ["rationale", "invalidation", "riskDesign", "sizing", "discipline"].forEach(function (k) {
        cleanMeta.review.categories[k] =
          clamp(Math.round(Number((meta.review.categories || {})[k]) || 0), 0, 20);
      });
    }
    return {
      id: expectedId, kind: kind, challengeId: challengeId,
      label: String(e.label || challengeId).slice(0, 100),
      season: season, at: at, delta: Math.round(delta), balanceAfter: INITIAL,
      score: score == null ? null : Math.round(score), meta: cleanMeta
    };
  }
  function sanitizeState(raw) {
    var s = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    var out = defaultState();
    out.season = clamp(Math.floor(Number(s.season) || 1), 1, 999);
    var seen = {};
    (Array.isArray(s.entries) ? s.entries : []).forEach(function (e) {
      var clean = sanitizeEntry(e);
      if (clean && !seen[clean.id]) { seen[clean.id] = 1; out.entries.push(clean); }
    });
    out.entries.sort(function (a, b) {
      return String(a.at).localeCompare(String(b.at)) || a.id.localeCompare(b.id);
    });
    var seasonSeen = {};
    (Array.isArray(s.seasons) ? s.seasons : []).forEach(function (x) {
      if (!x || typeof x !== "object") return;
      var season = Math.floor(Number(x.season));
      var finalBalance = Number(x.finalBalance);
      if (!(season >= 1 && season <= 999) || seasonSeen[season] || !isFinite(finalBalance)) return;
      seasonSeen[season] = 1;
      out.seasons.push({
        season: season,
        finalBalance: clamp(Math.round(finalBalance), 0, 100000000),
        entries: clamp(Math.floor(Number(x.entries) || 0), 0, 10000),
        reflection: String(x.reflection || "").slice(0, 400),
        endedAt: typeof x.endedAt === "string" && !isNaN(Date.parse(x.endedAt)) ? x.endedAt : ""
      });
    });
    var reviewSeen = {};
    (Array.isArray(s.reviews) ? s.reviews : []).forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var runId = String(r.runId || "");
      if (!/^[A-Za-z0-9:_-]{1,100}$/.test(runId) || reviewSeen[runId]) return;
      reviewSeen[runId] = 1;
      out.reviews.push({
        runId: runId,
        at: typeof r.at === "string" && !isNaN(Date.parse(r.at)) ? r.at : "",
        scenario: String(r.scenario || "").slice(0, 40),
        official: !!r.official,
        score: r.score == null ? null : clamp(Math.round(Number(r.score) || 0), 0, 100),
        realized: clamp(Math.round(Number(r.realized) || 0), -100000000, 100000000),
        trades: clamp(Math.floor(Number(r.trades) || 0), 0, 10000),
        skips: clamp(Math.floor(Number(r.skips) || 0), 0, 10000),
        noDecision: !!r.noDecision
      });
    });
    out.reviews = out.reviews.slice(0, 50);
    if (s.badges && typeof s.badges === "object" && !Array.isArray(s.badges)) {
      Object.keys(s.badges).forEach(function (k) {
        if (KNOWN_BADGES[k] && typeof s.badges[k] === "string" &&
            s.badges[k].length <= 40 && !isNaN(Date.parse(s.badges[k]))) {
          out.badges[k] = s.badges[k];
        }
      });
    }
    /* Balance and XP are derived from the sanitized ledger. Duplicate IDs are
       removed above, so a duplicated backup entry can never double-count. */
    var bal = INITIAL, peak = INITIAL, seasonBalances = {};
    out.entries.forEach(function (e) {
      if (seasonBalances[e.season] == null) seasonBalances[e.season] = INITIAL;
      seasonBalances[e.season] = Math.max(0, seasonBalances[e.season] + e.delta);
      e.balanceAfter = Math.round(seasonBalances[e.season]);
      if (e.season === out.season) {
        bal = e.balanceAfter;
        peak = Math.max(peak, bal);
      }
      if (e.score != null) out.xp += Math.round(e.score / 5);
    });
    out.balance = Math.round(bal);
    out.peak = Math.round(peak);
    return out;
  }
  function stateHasProgress(s) {
    return !!(s.entries.length || s.seasons.length || s.reviews.length ||
      Object.keys(s.badges).length || s.season > 1);
  }
  /* Merge a restored ledger into the current one by entry ID. Current entries
     win conflicts, so restoring a pre-challenge backup on the same device can
     never roll back an official record or make it earnable again. On a fresh
     device (no current progress) the restored season is adopted as-is. */
  function mergeLedgerState(currentRaw, restoredRaw) {
    var current = sanitizeState(currentRaw);
    var restored = sanitizeState(restoredRaw);
    if (!stateHasProgress(current)) return restored;
    var byId = {};
    restored.entries.forEach(function (e) { byId[e.id] = e; });
    current.entries.forEach(function (e) { byId[e.id] = e; });
    var seasonsByNo = {};
    restored.seasons.forEach(function (x) { seasonsByNo[x.season] = x; });
    current.seasons.forEach(function (x) { seasonsByNo[x.season] = x; });
    var reviewsById = {};
    restored.reviews.forEach(function (r) { reviewsById[r.runId] = r; });
    current.reviews.forEach(function (r) { reviewsById[r.runId] = r; });
    var badges = {};
    Object.keys(restored.badges).forEach(function (k) { badges[k] = restored.badges[k]; });
    Object.keys(current.badges).forEach(function (k) { badges[k] = current.badges[k]; });
    return sanitizeState({
      season: Math.max(current.season, restored.season),
      entries: Object.keys(byId).map(function (k) { return byId[k]; }),
      seasons: Object.keys(seasonsByNo).map(function (k) { return seasonsByNo[k]; }),
      reviews: Object.keys(reviewsById).map(function (k) { return reviewsById[k]; })
        .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }),
      badges: badges
    });
  }
  var PROGRESS_KEY = "ta_v1_official_replay_progress";
  var TERMINAL_PROGRESS = { abandoned: 1, "no-decision": 1, completed: 1, stale: 1 };
  /* Merge official replay progress on backup restore. A terminal state
     (abandoned / no-decision / completed) on this device can never be
     overwritten by an older active state from a backup, and a missing key in
     the backup never erases current progress. */
  function mergeOfficialProgress(currentRaw, restoredRaw) {
    function norm(raw) {
      var out = { version: 1, challenges: {}, last: null };
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
      var challenges = raw.challenges && typeof raw.challenges === "object" ? raw.challenges : {};
      Object.keys(challenges).forEach(function (k) {
        if (!/^\d{1,3}:[a-z0-9][a-z0-9-]{0,39}$/.test(k)) return;
        var v = challenges[k];
        if (!v || typeof v !== "object" || Array.isArray(v)) return;
        if (["active", "abandoned", "no-decision", "completed", "stale"].indexOf(v.status) < 0) return;
        out.challenges[k] = v;
      });
      if (typeof raw.last === "string" && out.challenges[raw.last]) out.last = raw.last;
      return out;
    }
    var current = norm(currentRaw), restored = norm(restoredRaw);
    var merged = { version: 1, challenges: {}, last: current.last || restored.last };
    Object.keys(restored.challenges).forEach(function (k) {
      merged.challenges[k] = restored.challenges[k];
    });
    Object.keys(current.challenges).forEach(function (k) {
      var cur = current.challenges[k], old = merged.challenges[k];
      if (!old || TERMINAL_PROGRESS[cur.status] || cur.status === "active") {
        merged.challenges[k] = cur;
      }
    });
    if (merged.last && !merged.challenges[merged.last]) merged.last = null;
    return merged;
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    return sanitizeState(s);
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
    if (opts.expectedSeason != null && Number(opts.expectedSeason) !== s.season) {
      return { recorded: false, duplicate: false, stale: true, reason: "season-changed", state: s };
    }
    if (opts.expectedBalance != null && Number(opts.expectedBalance) !== s.balance) {
      return { recorded: false, duplicate: false, stale: true, reason: "balance-changed", state: s };
    }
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
      score: (opts.score == null ? null : clamp(Math.round(Number(opts.score) || 0), 0, 100)),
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
  function stripInternalPrefix(t) {
    /* The app joins daily reason + invalidation with an internal "反証："
       marker. That marker is UI plumbing, not learner writing, so it must
       never earn keyword points by itself. */
    return String(t || "").replace(/反証\s*[:：]/g, " ").replace(/\s+/g, " ").trim();
  }
  function splitReason(reason, invalidation) {
    var raw = String(reason || "");
    var inv = String(invalidation || "").trim();
    if (!inv) {
      var m = raw.match(/^(.*?)(?:／|\/)?\s*反証\s*[:：]\s*(.*)$/);
      if (m) { raw = m[1]; inv = m[2].trim(); }
    }
    return { reason: stripInternalPrefix(raw), invalidation: stripInternalPrefix(inv) };
  }
  function rationaleScore(reason) {
    var t = stripInternalPrefix(reason);
    if (t.length < 8) return 0;
    var score = 3;
    if (t.length >= 16) score += 3;
    if (t.length >= 28) score += 2;
    if (/(トレンド|移動平均|押し目|戻り|支持|抵抗|レンジ|ブレイク|上抜け|下抜け|高値|安値|ギャップ|反発|収束|放れ|切り上げ|切り下げ)/.test(t)) score += 5;
    if (/(出来高|売買高|流動性)/.test(t)) score += 3;
    if (/[0-9０-９]/.test(t) || /(直近安値|直近高値|支持線|抵抗線|移動平均線|価格帯)/.test(t)) score += 4;
    return clamp(score, 0, 20);
  }
  function invalidationScore(text, hasStop) {
    var t = stripInternalPrefix(text);
    var score = hasStop ? 8 : 0;
    if (t.length >= 6 &&
        /(割ったら|割れたら|上回ったら|下回ったら|超えたら|抜けたら|撤退|損切り|崩れたら|捨てる|見直す)/.test(t)) score += 8;
    if (t.length >= 6 &&
        (/[0-9０-９]/.test(t) || /(直近安値|直近高値|支持線|抵抗線|移動平均線|安値|高値)/.test(t))) score += 4;
    return clamp(score, 0, 20);
  }
  function scoreTrade(t) {
    var parts = splitReason(t.reason, t.invalidation);
    var rr = (t.stopPct > 0 && t.tpPct > 0) ? t.tpPct / t.stopPct : 0;
    var riskDesign = 0;
    if (t.stopPct > 0) riskDesign += 5;
    if (t.tpPct > 0) riskDesign += 3;
    if (rr >= 1.5) riskDesign += 6; else if (rr >= 1) riskDesign += 4; else if (rr > 0) riskDesign += 1;
    if (t.stopPct >= 1 && t.stopPct <= 8) riskDesign += 3;
    else if (t.stopPct > 0 && t.stopPct <= 15) riskDesign += 1;
    if (t.riskPct != null && isFinite(t.riskPct) && t.riskPct <= 2) riskDesign += 3;
    var sizing = 0;
    if (t.riskPct == null || !isFinite(t.riskPct)) sizing = 2;
    else if (t.riskPct <= 1) sizing = 18;
    else if (t.riskPct <= 2) sizing = 16;
    else if (t.riskPct <= 5) sizing = 10;
    else if (t.riskPct <= 10) sizing = 5;
    else sizing = 2;
    if (t.positionPct != null && isFinite(t.positionPct)) {
      if (t.positionPct <= 50) sizing += 2;
      else if (t.positionPct <= 80) sizing += 1;
      else sizing = Math.min(sizing, 8);
    }
    var discipline = 8;
    if (t.exitType === "stop" || t.exitType === "tp") discipline = 20;
    else if (t.exitType === "gap-stop" || t.exitType === "gap-tp") discipline = 18;
    else if (t.exitType === "final") discipline = 12;
    else if (t.exitType === "manual") discipline = t.holdingBars >= 3 ? 13 : 9;
    if (t.warningsIgnored) discipline -= Math.min(8, t.warningsIgnored * 3);
    var rationale = rationaleScore(parts.reason);
    if (t.context) {
      var counterTrend = (t.side === "long" && t.context.trendPct < -5) ||
        (t.side === "short" && t.context.trendPct > 5);
      if (counterTrend && !/(逆張り|反発|底|天井|反転)/.test(parts.reason)) rationale -= 5;
      var chasing = (t.side === "long" && t.context.lastMovePct > 4) ||
        (t.side === "short" && t.context.lastMovePct < -4);
      if (chasing) rationale -= 3;
    }
    return {
      rationale: clamp(rationale, 0, 20),
      invalidation: invalidationScore(parts.invalidation || parts.reason, t.stopPct > 0),
      riskDesign: clamp(riskDesign, 0, 20),
      sizing: clamp(sizing, 0, 20),
      discipline: clamp(discipline, 0, 20)
    };
  }
  function scoreSkip(s) {
    /* Waiting is scored on context: unclear trend / extension / thin volume
       makes skipping a good decision; skipping a clean setup is neutral.
       Fixed category points are deliberately modest without written reasons. */
    var parts = splitReason(s.reason, s.invalidation);
    var base = 11;
    if (Math.abs(s.trendPct || 0) < 2) base += 4;
    if (Math.abs(s.lastMovePct || 0) > 3) base += 3;
    if (s.volumeRatio != null && s.volumeRatio < 0.8) base += 2;
    if (Math.abs(s.trendPct || 0) > 5 && Math.abs(s.lastMovePct || 0) <= 3 && !s.holding) base = 8;
    if (s.holding) base = Math.max(base, 13);
    var hasReason = parts.reason.length >= 8;
    var hasInvalidation = parts.invalidation.length >= 6;
    return {
      rationale: hasReason ? rationaleScore(parts.reason) : (parts.reason ? 0 : 4),
      invalidation: hasInvalidation
        ? invalidationScore(parts.invalidation, false)
        : (parts.invalidation ? 2 : 6),
      riskDesign: hasReason ? 15 : 10,
      sizing: hasReason ? 16 : 12,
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
      /* Advancing bars without any explicit decision is not a judgement. */
      return {
        score: 0, categories: cats, quadrant: "判断なし（見送りも未選択）",
        weakest: "rationale", weakestLabel: "根拠の具体性",
        trades: 0, skips: 0, realized: Math.round(Number(input.realized) || 0),
        noDecision: true
      };
    }
    CATEGORIES.forEach(function (c) { cats[c[0]] = Math.round(cats[c[0]] / totalWeight); });
    var score = CATEGORIES.reduce(function (a, c) { return a + cats[c[0]]; }, 0);
    /* A near-empty rationale caps the total: fixed risk/sizing points alone
       must not produce a "good judgement" or badge-level score. */
    if (cats.rationale < 6) score = Math.min(score, 49);
    else if (cats.rationale < 10) score = Math.min(score, 64);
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
    sanitizeState: sanitizeState, mergeLedgerState: mergeLedgerState,
    PROGRESS_KEY: PROGRESS_KEY, mergeOfficialProgress: mergeOfficialProgress,
    balance: function () { return load().balance; },
    season: function () { return load().season; },
    isOfficialAvailable: isOfficialAvailable,
    recordOfficial: recordOfficial, recordReview: recordReview,
    scoreReplay: scoreReplay, scoreTrade: scoreTrade, scoreSkip: scoreSkip,
    reviewHtml: reviewHtml, renderProfile: renderProfile, stats: stats,
    yen: yen, signedYen: signedYen, esc: esc
  };

  /* ---------- stage 2: daily judgement, share card, rank & badges ---------- */
  function todayKey(offset) {
    /* The daily challenge is keyed to the Asia/Tokyo calendar date for every
       user, so "everyone sees the same chart" holds across time zones. */
    var key;
    try {
      var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit"
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      key = map.year + "-" + map.month + "-" + map.day;
    } catch (e) {
      var d = new Date();
      key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
    }
    if (offset) {
      var p = key.split("-").map(Number);
      var shifted = new Date(Date.UTC(p[0], p[1] - 1, p[2] + offset));
      key = shifted.toISOString().slice(0, 10);
    }
    return key;
  }
  function hashSeed(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function dailyBars(dateKey) {
    var s = hashSeed("trader-academy-daily-" + dateKey) || 1;
    /* Unsigned LCG: rnd() always returns [0,1). A signed remainder here once
       produced negative values, invalid OHLCV and a near-certain short win. */
    function rnd() { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }
    /* Symmetric drifts calibrated over 2026-2030 so neither long nor short is
       systematically favoured (see audit regression test). */
    var regimes = [
      { drift: 0.003, vol: 0.011, label: "上昇基調" },
      { drift: -0.003, vol: 0.011, label: "下落基調" },
      { drift: 0, vol: 0.008, label: "レンジ" },
      { drift: 0, vol: 0.017, label: "値動き大きめ" }
    ];
    var regime = regimes[Math.floor(rnd() * regimes.length)];
    var bars = [], price = 1000;
    for (var i = 0; i < 36; i++) {
      var shock = (i === 27 && rnd() < 0.45) ? (rnd() - 0.5) * 0.07 : 0;
      var change = regime.drift + (rnd() - 0.5) * 2 * regime.vol + shock;
      var open = price * (1 + (i === 27 ? shock * 0.4 : 0));
      var close = Math.max(100, open * (1 + change));
      bars.push({
        o: Math.round(open), c: Math.round(close),
        h: Math.round(Math.max(open, close) * (1 + rnd() * regime.vol * 0.7)),
        l: Math.round(Math.min(open, close) * (1 - rnd() * regime.vol * 0.7)),
        v: Math.round(40 + rnd() * 60 + Math.abs(change) * 900)
      });
      price = close;
    }
    return { bars: bars, visible: 24, regime: regime.label };
  }
  function dailyEntry(dateKey) {
    return load().entries.find(function (e) {
      return e.kind === "daily" && e.challengeId === dateKey;
    }) || null;
  }
  function dailyStreak() {
    var s = load();
    var dates = {};
    s.entries.filter(function (e) { return e.kind === "daily"; })
      .forEach(function (e) { dates[e.challengeId] = true; });
    var offset = dates[todayKey(0)] ? 0 : -1;
    var streak = 0;
    while (dates[todayKey(offset - streak)]) streak++;
    return streak;
  }
  function drawDailyChart(revealed) {
    var svg = document.getElementById("taDailyChart");
    if (!svg) return;
    var data = dailyBars(todayKey(0));
    var bars = revealed ? data.bars : data.bars.slice(0, data.visible);
    var W = 760, H = 300, L = 48, R = 16, T = 14, B = 26, VOL_H = 44;
    var priceBottom = H - B - VOL_H - 8;
    var vals = [];
    bars.forEach(function (b) { vals.push(b.h, b.l); });
    var mn = Math.min.apply(null, vals) * 0.99, mx = Math.max.apply(null, vals) * 1.01;
    var y = function (v) { return T + (mx - v) / (mx - mn) * (priceBottom - T); };
    var maxVol = Math.max.apply(null, bars.map(function (b) { return b.v || 0; }).concat([1]));
    var step = (W - L - R) / 36;
    var out = "";
    for (var g = 0; g < 5; g++) {
      var yy = T + g * (priceBottom - T) / 4;
      out += '<line x1="' + L + '" y1="' + yy + '" x2="' + (W - R) + '" y2="' + yy +
        '" stroke="#E7D8C3"/><text x="4" y="' + (yy + 4) + '" fill="#4E6076" font-size="10">' +
        Math.round(mx - (mx - mn) * g / 4) + "</text>";
    }
    bars.forEach(function (b, i) {
      var x = L + step * (i + 0.5);
      var up = b.c >= b.o, col = up ? "#17A589" : "#E05B4B";
      var top = Math.min(y(b.o), y(b.c));
      var h = Math.max(2, Math.abs(y(b.o) - y(b.c)));
      var opacity = revealed && i >= data.visible ? 1 : (revealed ? 0.45 : 1);
      var volH = Math.max(1, (b.v || 0) / maxVol * VOL_H);
      out += '<g opacity="' + opacity + '"><line x1="' + x + '" y1="' + y(b.h) + '" x2="' + x +
        '" y2="' + y(b.l) + '" stroke="' + col + '" stroke-width="1.6"/><rect x="' + (x - step * 0.32) +
        '" y="' + top + '" width="' + (step * 0.64) + '" height="' + h + '" fill="' + col + '" rx="1"/>' +
        '<rect x="' + (x - step * 0.32) + '" y="' + (H - B - volH) + '" width="' + (step * 0.64) +
        '" height="' + volH + '" fill="' + col + '" opacity="0.55" rx="1"/></g>';
    });
    out += '<text x="4" y="' + (H - B - VOL_H + 10) + '" fill="#4E6076" font-size="10">出来高</text>';
    if (revealed) {
      var bx = L + step * data.visible;
      out += '<line x1="' + bx + '" y1="' + T + '" x2="' + bx + '" y2="' + (H - B) +
        '" stroke="#1E2A3A" stroke-dasharray="6 5"/><text x="' + (bx + 6) + '" y="' + (T + 14) +
        '" font-size="11" font-weight="bold" fill="#1E2A3A">ここから先が結果</text>';
    }
    svg.innerHTML = out;
  }
  function simulateDaily(direction, stopPct, rr) {
    var data = dailyBars(todayKey(0));
    var entry = data.bars[data.visible - 1].c;
    var ctxBars = data.bars.slice(data.visible - 10, data.visible);
    var priorVols = ctxBars.slice(0, -1).map(function (b) { return b.v || 0; });
    var avgPriorVol = priorVols.length
      ? priorVols.reduce(function (a, b) { return a + b; }, 0) / priorVols.length : 0;
    var volumeRatio = avgPriorVol > 0
      ? (data.bars[data.visible - 1].v || 0) / avgPriorVol : null;
    if (direction === "skip") {
      return {
        entry: entry, exit: entry, r: 0, exitType: "skip",
        trendPct: (entry / ctxBars[0].c - 1) * 100,
        lastMovePct: (entry / data.bars[data.visible - 2].c - 1) * 100,
        volumeRatio: volumeRatio
      };
    }
    var sign = direction === "long" ? 1 : -1;
    var stop = entry * (1 - sign * stopPct / 100);
    var tp = entry * (1 + sign * stopPct * rr / 100);
    var exit = data.bars[data.bars.length - 1].c, exitType = "final";
    for (var i = data.visible; i < data.bars.length; i++) {
      var b = data.bars[i];
      if (direction === "long") {
        if (b.o <= stop) { exit = b.o; exitType = "gap-stop"; break; }
        if (b.l <= stop) { exit = stop; exitType = "stop"; break; }
        if (b.o >= tp) { exit = b.o; exitType = "gap-tp"; break; }
        if (b.h >= tp) { exit = tp; exitType = "tp"; break; }
      } else {
        if (b.o >= stop) { exit = b.o; exitType = "gap-stop"; break; }
        if (b.h >= stop) { exit = stop; exitType = "stop"; break; }
        if (b.o <= tp) { exit = b.o; exitType = "gap-tp"; break; }
        if (b.l <= tp) { exit = tp; exitType = "tp"; break; }
      }
    }
    var r = sign * (exit - entry) / (entry * stopPct / 100);
    return {
      entry: entry, exit: Math.round(exit), r: clamp(r, -1.5, 3), exitType: exitType,
      trendPct: (entry / ctxBars[0].c - 1) * 100,
      lastMovePct: (entry / data.bars[data.visible - 2].c - 1) * 100,
      volumeRatio: volumeRatio
    };
  }
  function shareText(entry) {
    var meta = entry.meta || {};
    return "TRADER ACADEMY 今日のチャート判断（" + entry.challengeId + "・日本時間）\n" +
      "判断スコア " + (entry.score == null ? "—" : entry.score + "点") +
      "／" + (meta.quadrant || "") + "\n" +
      "連続参加 " + dailyStreak() + "日・シーズン" + entry.season +
      "の記録時仮想資金 " + yen(entry.balanceAfter) +
      "（元金100万円、換金不可）\n" +
      "損益より、根拠・反証条件・リスク設計を振り返る練習です。 #TRADERACADEMY";
  }
  function downloadShareCard(entry) {
    var meta = entry.meta || {};
    var canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 630;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFF6E9"; ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = "#1E2A3A"; ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 1152, 582);
    ctx.fillStyle = "#FF6B4A"; ctx.fillRect(24, 24, 1152, 92);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "900 44px sans-serif";
    ctx.fillText("TRADER ACADEMY", 56, 84);
    ctx.fillStyle = "#1E2A3A"; ctx.font = "900 58px sans-serif";
    ctx.fillText("今日のチャート判断", 56, 205);
    ctx.font = "700 34px sans-serif"; ctx.fillStyle = "#3D4C61";
    ctx.fillText(entry.challengeId + "（日本時間）　連続参加 " + dailyStreak() + "日", 56, 262);
    ctx.fillStyle = "#1E2A3A"; ctx.font = "900 96px sans-serif";
    ctx.fillText("判断 " + (entry.score == null ? "—" : entry.score) + "点", 56, 390);
    ctx.font = "900 42px sans-serif"; ctx.fillStyle = "#C7431F";
    ctx.fillText(meta.quadrant || "", 56, 460);
    ctx.font = "700 34px sans-serif"; ctx.fillStyle = "#1E2A3A";
    ctx.fillText("シーズン" + entry.season + "・記録時仮想資金 " + yen(entry.balanceAfter) +
      "（元金100万円・換金不可）", 56, 532);
    ctx.font = "600 27px sans-serif"; ctx.fillStyle = "#3D4C61";
    ctx.fillText("損益より、根拠・反証条件・リスク設計を振り返る練習です。", 56, 578);
    function finish() {
      canvas.toBlob(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "trader-academy-daily-" + entry.challengeId + ".png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }, "image/png");
    }
    if (window.taMascotSvg) {
      var svgText = window.taMascotSvg[(entry.score || 0) >= 65 ? "yousen" : "inen"]();
      /* An SVG loaded as an <img> needs an explicit namespace and size,
         otherwise some browsers rasterise it as a blank image. */
      if (svgText.indexOf("xmlns=") < 0) {
        svgText = svgText.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="110" ');
      }
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 940, 170, 190, 261); finish(); };
      img.onerror = finish;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
    } else finish();
  }
  function renderDailyResult(entry) {
    var host = document.getElementById("taDailyResult");
    if (!host || !entry) return;
    var meta = entry.meta || {};
    var review = meta.review || null;
    var current = load();
    var seasonNote = entry.season !== current.season
      ? '<br><span class="small muted">この結果はシーズン' + entry.season +
        'の記録です（現在はシーズン' + current.season + '）。記録時残高は' +
        yen(entry.balanceAfter) + 'で、現在の公式資金とは別シーズンの金額です。</span>'
      : "";
    host.innerHTML =
      '<div class="ta-game-review"><b>今日の結果は記録済みです</b>（公式反映は1日1回だけ。再訪しても二重計上されません）<br>' +
      '判断：' + esc(meta.directionLabel || "") + '　結果：' + signedYen(entry.delta) +
      '（固定リスク＝公式資金の1% × ' + (meta.r == null ? "—" : Number(meta.r).toFixed(2) + "R") + '）<br>' +
      'シーズン' + entry.season + 'の記録時残高：<b>' + yen(entry.balanceAfter) + '</b>' +
      '　現在の公式資金（シーズン' + current.season + '）：<b>' + yen(current.balance) + '</b>' +
      '　連続参加：' + dailyStreak() + '日' + seasonNote +
      (review ? reviewHtml(review, {}) : "") +
      '<div class="ta-game-actions">' +
      '<button type="button" id="taDailyShareImg">結果カード画像をダウンロード</button>' +
      '<button type="button" class="secondary" id="taDailyShareText">共有テキストをコピー</button>' +
      '<button type="button" class="secondary" data-game-view="account">プロフィールを見る</button>' +
      '</div><p class="small muted" id="taDailyShareMsg" aria-live="polite"></p></div>';
    host.querySelectorAll("[data-game-mascot]").forEach(function (el) {
      if (window.taMascotSvg) el.innerHTML = window.taMascotSvg[el.dataset.gameMascot]();
    });
    document.getElementById("taDailyShareImg").addEventListener("click", function () {
      downloadShareCard(entry);
    });
    document.getElementById("taDailyShareText").addEventListener("click", function () {
      var text = shareText(entry);
      var msg = document.getElementById("taDailyShareMsg");
      function done() { msg.textContent = "共有テキストをコピーしました。外部への自動送信はしていません。"; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else fallback();
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); }
        catch (e) { msg.textContent = text; }
        ta.remove();
      }
    });
  }
  function renderDaily() {
    var entry = dailyEntry(todayKey(0));
    drawDailyChart(!!entry);
    var form = document.getElementById("taDailyForm");
    if (form) form.hidden = !!entry;
    var status = document.getElementById("taDailyStatus");
    if (status) {
      status.innerHTML = entry
        ? "今日の判断は完了しています。結果と振り返りを確認しましょう。"
        : "日本時間（Asia/Tokyo）の日付シードで、全員同じ架空チャートです（" + todayKey(0) +
          "）。最初の24本（出来高バー付き）を見て判断し、結果の12本は回答後に開示します。" +
          "公式損益は公式資金の1%を1Rとする固定リスクで換算するため、一発逆転の無謀な賭けにはなりません。";
    }
    if (entry) renderDailyResult(entry);
  }
  function injectDaily() {
    if (document.getElementById("daily")) return;
    var main = document.querySelector("main") || document.body;
    var view = document.createElement("section");
    view.id = "daily";
    view.className = "view hidden";
    view.innerHTML =
      '<div class="card ta-daily-card">' +
      '<div class="eyebrow">DAILY CHART JUDGEMENT</div>' +
      '<h2>今日のチャート判断</h2>' +
      '<p class="muted" id="taDailyStatus" aria-live="polite"></p>' +
      '<svg id="taDailyChart" viewBox="0 0 760 300" role="img" aria-label="今日の架空ローソク足チャート" style="width:100%;height:auto"></svg>' +
      '<form id="taDailyForm">' +
      '<fieldset class="ta-daily-fieldset"><legend><b>判断</b></legend>' +
      '<label><input type="radio" name="taDailyDirection" value="long"> 買う</label>' +
      '<label><input type="radio" name="taDailyDirection" value="short"> 空売り</label>' +
      '<label><input type="radio" name="taDailyDirection" value="skip" checked> 見送る</label></fieldset>' +
      '<label class="ta-daily-label" for="taDailyReason"><b>根拠</b></label>' +
      '<input id="taDailyReason" maxlength="180" placeholder="例：押し目で安値切り上げ、出来高も増加">' +
      '<label class="ta-daily-label" for="taDailyInvalidation"><b>反証条件</b></label>' +
      '<input id="taDailyInvalidation" maxlength="180" placeholder="例：直近安値を割ったら見立てを捨てる">' +
      '<div class="two">' +
      '<div><label for="taDailyStop"><b>損切り幅</b></label><select id="taDailyStop">' +
      '<option value="2">2%</option><option value="3" selected>3%</option><option value="5">5%</option></select></div>' +
      '<div><label for="taDailyRr"><b>利確目標（RR比）</b></label><select id="taDailyRr">' +
      '<option value="1.5">1.5R</option><option value="2" selected>2R</option><option value="3">3R</option></select></div>' +
      '</div>' +
      '<p class="small muted">公式リスクは常に公式資金の1%固定です。損切り幅を広げても、失う金額は増えず建玉が小さくなる設計です。</p>' +
      '<button type="submit">判断を確定して結果を見る</button>' +
      '<p class="small ta-csv-error" id="taDailyError" aria-live="polite"></p>' +
      '</form><div id="taDailyResult"></div></div>';
    main.appendChild(view);
    document.getElementById("taDailyForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var dateKey = todayKey(0);
      if (dailyEntry(dateKey)) { renderDaily(); return; }
      var direction = (view.querySelector('input[name="taDailyDirection"]:checked') || {}).value || "skip";
      var reason = document.getElementById("taDailyReason").value.trim();
      var invalidation = document.getElementById("taDailyInvalidation").value.trim();
      var error = document.getElementById("taDailyError");
      if (direction !== "skip" && (reason.length < 8 || invalidation.length < 6)) {
        error.textContent = "取引する場合は、根拠を8文字以上、反証条件を6文字以上で具体的に書いてから確定しましょう。";
        return;
      }
      if (direction === "skip" && ((reason && reason.length < 8) ||
          (invalidation && invalidation.length < 6))) {
        error.textContent = "見送りの理由を書く場合は、根拠8文字以上・反証条件6文字以上で具体的に書きましょう（空欄の見送りも可能です）。";
        return;
      }
      error.textContent = "";
      var stopPct = Number(document.getElementById("taDailyStop").value);
      var rr = Number(document.getElementById("taDailyRr").value);
      var sim = simulateDaily(direction, stopPct, rr);
      var beforeState = load();
      var before = beforeState.balance;
      var delta = direction === "skip" ? 0 : Math.round(before * 0.01 * sim.r);
      var review = direction === "skip"
        ? scoreReplay({ trades: [], skips: [{
            reason: reason, invalidation: invalidation, trendPct: sim.trendPct,
            lastMovePct: sim.lastMovePct, volumeRatio: sim.volumeRatio
          }], realized: 0 })
        : scoreReplay({ trades: [{
            reason: reason, invalidation: invalidation, stopPct: stopPct, tpPct: stopPct * rr,
            riskPct: 1, positionPct: 100 / stopPct, side: direction,
            context: { trendPct: sim.trendPct, lastMovePct: sim.lastMovePct },
            exitType: sim.exitType, holdingBars: 6, warningsIgnored: 0
          }], skips: [], realized: delta });
      var labels = { long: "買う", short: "空売り", skip: "見送る" };
      var result = recordOfficial({
        kind: "daily", challengeId: dateKey,
        label: "デイリー判断 " + dateKey,
        delta: delta, score: review.score,
        expectedSeason: beforeState.season, expectedBalance: before,
        meta: {
          direction: direction, directionLabel: labels[direction],
          r: Math.round(sim.r * 100) / 100, entry: sim.entry, exit: sim.exit,
          exitType: sim.exitType, quadrant: review.quadrant, review: review
        }
      });
      renderDaily();
      renderHomeGame();
      return result;
    });
    renderDaily();
  }

  function rankInfo() {
    var s = load();
    var lessons = 0, studyDays = 0, quizPoints = 0, casePoints = 0;
    try { lessons = (JSON.parse(localStorage.getItem("ta_v14_done") || "[]") || []).length; } catch (e) {}
    try {
      var days = JSON.parse(localStorage.getItem("ta_v21_study_days") || "[]");
      studyDays = Array.isArray(days) ? days.length : Object.keys(days || {}).length;
    } catch (e) {}
    try {
      var quizHist = JSON.parse(localStorage.getItem("ta_v18_quiz_history") || "[]");
      if (Array.isArray(quizHist) && quizHist.length) {
        var bestPct = quizHist.reduce(function (a, h) {
          return Math.max(a, clamp(Number(h && h.pct) || 0, 0, 100));
        }, 0);
        quizPoints = Math.round(bestPct / 5); /* up to 20pt */
      }
    } catch (e) {}
    try {
      var caseDone = JSON.parse(localStorage.getItem("ta_v33_case_study") || "{}");
      if (caseDone && typeof caseDone === "object") {
        casePoints = Math.min(32, Object.keys(caseDone).filter(function (k) {
          return !!caseDone[k];
        }).length * 2);
      }
    } catch (e) {}
    var points = (s.xp || 0) + lessons * 2 + studyDays * 3 + quizPoints + casePoints;
    var ranks = [
      [0, "見習いトレーダー"], [60, "チャート読み"], [140, "リスク管理士"],
      [260, "判断の達人"], [420, "TRADER ACADEMY卒業生"]
    ];
    var current = ranks[0], next = null;
    ranks.forEach(function (r, i) {
      if (points >= r[0]) { current = r; next = ranks[i + 1] || null; }
    });
    return {
      points: points, rank: current[1], next: next, lessons: lessons,
      studyDays: studyDays, quizPoints: quizPoints, casePoints: casePoints
    };
  }
  function badgeList() {
    var s = load(), rank = rankInfo();
    var official = s.entries.length;
    var scored = s.entries.filter(function (e) { return e.score != null; });
    var avgScore = scored.length
      ? scored.reduce(function (a, e) { return a + e.score; }, 0) / scored.length : 0;
    var goodSkip = s.entries.some(function (e) {
      return e.kind === "daily" && e.meta && e.meta.direction === "skip" && (e.score || 0) >= 70;
    }) || s.reviews.some(function (r) {
      return (r.skips || 0) >= 1 && !(r.trades || 0) && (r.score || 0) >= 75;
    });
    var defs = [
      ["first-official", "公式挑戦デビュー", "公式挑戦を1回完了", official >= 1],
      ["official-3", "判断の継続者", "公式挑戦を3回完了", official >= 3],
      ["score-80", "冷静な判断", "公式挑戦2回以上の平均判断スコア80点以上",
        scored.length >= 2 && avgScore >= 80, true],
      ["good-skip", "見送り上手",
        "デイリー見送りで70点以上、または見送りのみのリプレイで75点以上", goodSkip, true],
      ["daily-3", "デイリー3日連続", "今日のチャート判断に3日連続参加", dailyStreak() >= 3],
      ["daily-7", "デイリー7日連続", "今日のチャート判断に7日連続参加", dailyStreak() >= 7],
      ["study-7", "学習習慣", "累計学習7日", rank.studyDays >= 7],
      ["lesson-10", "基礎固め", "レッスン10本完了", rank.lessons >= 10],
      ["lesson-41", "全レッスン完走", "41レッスン完了", rank.lessons >= 41]
    ];
    var changed = false;
    defs.forEach(function (d) {
      if (d[3] && !s.badges[d[0]]) { s.badges[d[0]] = new Date().toISOString(); changed = true; }
    });
    if (changed) save(s);
    return defs.map(function (d) {
      /* Score-based badges are always derived from current evidence, so a
         badge earned under an older, looser calibration does not persist. */
      return {
        id: d[0], name: d[1], desc: d[2],
        unlocked: d[4] ? !!d[3] : (!!s.badges[d[0]] || d[3])
      };
    });
  }
  function renderRank() {
    var host = document.getElementById("taGameRank");
    if (!host) return;
    var rank = rankInfo(), badges = badgeList();
    host.innerHTML =
      '<div class="ta-game-rank"><div><span class="small muted">判断力ランク</span>' +
      '<div class="ta-game-rank-name">' + esc(rank.rank) + '</div>' +
      '<span class="small muted">' + rank.points + 'pt' +
      (rank.next ? "／次のランク「" + esc(rank.next[1]) + "」まであと" + (rank.next[0] - rank.points) + "pt" : "／最高ランク") +
      '。利益額ではなく、判断スコア・レッスン・学習継続・クイズ（' + rank.quizPoints +
      'pt）・ケーススタディ（' + rank.casePoints + 'pt）で上がります。</span></div>' +
      '<span class="ta-game-mascot" data-game-mascot="yousen"></span></div>' +
      '<h4>プロセスバッジ</h4><div class="ta-game-badges">' +
      badges.map(function (b) {
        return '<div class="ta-game-badge' + (b.unlocked ? " unlocked" : "") + '">' +
          '<b>' + (b.unlocked ? "★ " : "☆ ") + esc(b.name) + '</b>' +
          '<span>' + esc(b.desc) + '</span></div>';
      }).join("") + '</div>';
    host.querySelectorAll("[data-game-mascot]").forEach(function (el) {
      if (window.taMascotSvg) el.innerHTML = window.taMascotSvg[el.dataset.gameMascot]();
    });
  }
  function renderHome() {
    var menu = document.querySelector(".ta-today-menu");
    if (!menu) return;
    var host = document.getElementById("taHomeGame");
    if (!host) {
      host = document.createElement("div");
      host.id = "taHomeGame";
      host.className = "ta-home-game";
      var links = menu.querySelector(".ta-today-links");
      if (links) menu.insertBefore(host, links);
      else menu.appendChild(host);
    }
    var s = load(), rank = rankInfo(), done = !!dailyEntry(todayKey(0));
    host.innerHTML =
      '<div class="ta-home-game-main"><span class="ta-game-mascot" data-game-mascot="yousen"></span>' +
      '<div><b>今日のチャート判断</b><span>' + (done
        ? "今日は完了済み。連続参加" + dailyStreak() + "日、結果を振り返ろう。"
        : "日本時間の日付で全員同じ架空チャート。買う／空売り／見送るを判断し、公式反映は1日1回だけ。") +
      '</span></div></div>' +
      '<div class="ta-home-game-stats"><span>仮想資金 <b>' + yen(s.balance) + '</b></span>' +
      '<span>ランク <b>' + esc(rank.rank) + '</b></span></div>' +
      '<div class="ta-game-actions">' +
      '<button type="button" id="taHomeDailyBtn">' + (done ? "今日の結果を見る" : "今日の判断に挑戦 →") + '</button>' +
      '<button type="button" class="secondary" data-game-view="account">プロフィール資金</button>' +
      '</div>';
    host.querySelectorAll("[data-game-mascot]").forEach(function (el) {
      if (window.taMascotSvg) el.innerHTML = window.taMascotSvg[el.dataset.gameMascot]();
    });
    document.getElementById("taHomeDailyBtn").addEventListener("click", function () {
      window.TAGameDaily.open();
    });
  }
  window.TAGameDaily = {
    open: function () {
      injectDaily();
      if (typeof window.switchView === "function") window.switchView("daily");
      renderDaily();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    todayKey: todayKey, bars: dailyBars, simulate: simulateDaily, streak: dailyStreak
  };
  window.TAGameRank = { render: renderRank, info: rankInfo, badges: badgeList };
  window.TAGameHome = { render: renderHome };

  function init() {
    injectProfile();
    injectDaily();
    setTimeout(function () { renderHome(); renderRank(); }, 80);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
