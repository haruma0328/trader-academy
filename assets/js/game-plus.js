/* TRADER ACADEMY game layer: profile virtual capital + judgement review.
   Official capital only moves on unique challenges (first clear of each
   built-in replay scenario per season, and the daily judgement). Replays,
   CSV imports and free practice never move official capital. */
(function () {
  "use strict";
  var KEY = "ta_v1_game_ledger";
  var INITIAL = 1000000;
  var MAX_SEASON = 99;
  var KNOWN_REPLAY_IDS = { trend: 1, range: 1, crash: 1 };
  var REPLAY_BAR_COUNT = 48;
  /* Official capital / daily judgement launched on 2026-12-19 (Asia/Tokyo).
     Records dated before the feature existed can never be genuine, however
     internally consistent a restored backup looks. */
  var FEATURE_START = "2026-12-19";
  var FEATURE_START_MS = Date.UTC(2026, 11, 18, 15, 0, 0); /* 12-19 00:00 JST */
  var DAY_MS = 86400000;
  /* Timestamps are generated on-device at record time. Only a small clock
     skew is plausible; a record dated well into the future is fabricated
     or corrupted and must not be adopted. */
  var CLOCK_TOLERANCE_MS = 2 * 60 * 60 * 1000;
  var MAX_BALANCE = 100000000;
  var MAX_XP = 20000;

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
  function dateKeyMs(v) {
    var p = String(v).split("-").map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }
  function elapsedFeatureDays() {
    var days = Math.floor((dateKeyMs(todayKey(0)) - dateKeyMs(FEATURE_START)) / DAY_MS) + 1;
    return Math.max(1, days);
  }
  /* Upper bound for the current season balance: at most +3.1% per daily
     judgement since launch, and at most a doubling from each of the three
     official replays. Anything above this cannot have happened. */
  function maxPlausibleBalance() {
    var bound = INITIAL * Math.pow(1.031, elapsedFeatureDays()) * 8;
    return Math.min(MAX_BALANCE, Math.ceil(bound));
  }
  function maxPlausibleEntries(seasonCount) {
    return elapsedFeatureDays() + 3 * Math.max(1, seasonCount || 1);
  }
  /* Tighter bound for an official replay's start cash. It is the ledger
     balance at challenge start, so with no prior official entries it must
     be exactly the initial capital. Each prior entry can at most double
     the balance (a replay; at most the two other scenarios in the season)
     or add 3.1% (a daily judgement; at most one per elapsed day). */
  function maxStartCash(season, entriesAtStart) {
    if (!isInt(season) || season < 1 ||
        !isInt(entriesAtStart) || entriesAtStart < 0) return 0;
    /* Each past season needed at least one entry to fall to restart level,
       so at most this many prior entries can belong to the current season
       (whose balance restarted from the initial capital). */
    var currentPrior = entriesAtStart - (season - 1);
    if (currentPrior < 0) return 0;
    if (currentPrior === 0) return INITIAL;
    var replayDoublings = Math.min(2, currentPrior);
    var dailyWins = Math.min(elapsedFeatureDays(),
      Math.max(0, currentPrior - replayDoublings));
    var bound = INITIAL * Math.pow(2, replayDoublings) *
      Math.pow(1.031, dailyWins);
    return Math.min(MAX_BALANCE, Math.ceil(bound));
  }
  function isPlainObject(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
  }
  function isInt(v) { return typeof v === "number" && Number.isInteger(v); }
  function isFiniteNumber(v) { return typeof v === "number" && isFinite(v); }
  function sanitizeEntry(e) {
    if (!isPlainObject(e)) return null;
    var kind = e.kind, challengeId = e.challengeId;
    var season = e.season;
    if (!isInt(season) || season < 1 || season > MAX_SEASON) return null;
    if (typeof challengeId !== "string") return null;
    if (kind === "daily") {
      /* A daily record cannot predate the feature launch or be dated in
         the future (Asia/Tokyo). */
      if (!validDateKey(challengeId) || challengeId < FEATURE_START ||
          challengeId > todayKey(0)) return null;
    } else if (kind === "replay") {
      /* Only the three built-in fictional scenarios can move official
         capital. Invented replay IDs in a backup are dropped. */
      if (!KNOWN_REPLAY_IDS[challengeId]) return null;
    } else return null;
    var expectedId = kind === "daily" ? "daily:" + challengeId
      : "replay:" + challengeId + ":s" + season;
    if (e.id !== expectedId) return null;
    var delta = e.delta;
    if (!isInt(delta) || Math.abs(delta) > 100000000) return null;
    var score = e.score == null ? null : e.score;
    if (score != null && (!isInt(score) || score < 0 || score > 100)) return null;
    /* The recording timestamp must be consistent with the challenge: a
       daily judgement is recorded on its challenge day (Asia/Tokyo), and
       nothing official can be recorded before launch or in the future.
       Only a small clock skew is tolerated. */
    var atMs = typeof e.at === "string" && e.at.length <= 40 ? Date.parse(e.at) : NaN;
    var nowMs = Date.now();
    if (isNaN(atMs) || atMs < FEATURE_START_MS - CLOCK_TOLERANCE_MS ||
        atMs > nowMs + CLOCK_TOLERANCE_MS) return null;
    if (kind === "daily") {
      /* Challenge day in JST is [dayMs-9h, dayMs+15h); allow 12h of grace
         on either side for clock/migration differences, not several days
         of backfilling. */
      var dayMs = dateKeyMs(challengeId);
      if (atMs < dayMs - 21 * 60 * 60 * 1000 ||
          atMs > dayMs + 27 * 60 * 60 * 1000) return null;
    }
    var at = e.at;
    var meta = isPlainObject(e.meta) ? e.meta : {};
    /* Keep only bounded, plain meta values so a restored backup cannot smuggle
       oversized or executable-looking payloads into the ledger. */
    var cleanMeta = {};
    ["direction", "directionLabel", "exitType", "quadrant"].forEach(function (k) {
      if (typeof meta[k] === "string") cleanMeta[k] = meta[k].slice(0, 80);
    });
    if (isFiniteNumber(meta.r) && meta.r >= -1.5 && meta.r <= 3) cleanMeta.r = meta.r;
    ["entry", "exit"].forEach(function (k) {
      if (isFiniteNumber(meta[k]) && meta[k] > 0 && meta[k] <= 100000) cleanMeta[k] = meta[k];
    });
    ["trades", "skips"].forEach(function (k) {
      if (isInt(meta[k]) && meta[k] >= 0 && meta[k] <= 200) cleanMeta[k] = meta[k];
    });
    var hasValidReview = false;
    if (isPlainObject(meta.review) && isInt(meta.review.score) &&
        meta.review.score >= 0 && meta.review.score <= 100 &&
        isPlainObject(meta.review.categories)) {
      var categories = {}, categorySum = 0, categoriesOk = true;
      ["rationale", "invalidation", "riskDesign", "sizing", "discipline"].forEach(function (k) {
        var v = meta.review.categories[k];
        if (!isInt(v) || v < 0 || v > 20) categoriesOk = false;
        else { categories[k] = v; categorySum += v; }
      });
      /* The stored review must agree with the entry score. A score above
         the sum of its own categories is capped to that sum, so a tampered
         or inconsistently restored entry cannot keep badge-level credit. */
      if (categoriesOk && categorySum - meta.review.score <= 40) {
        var reviewScore = Math.min(meta.review.score, categorySum);
        if (score != null) score = Math.min(score, reviewScore);
        hasValidReview = true;
        cleanMeta.review = {
          score: reviewScore,
          categories: categories,
          quadrant: String(meta.review.quadrant || "").slice(0, 80),
          weakest: String(meta.review.weakest || "rationale").slice(0, 30),
          weakestLabel: String(meta.review.weakestLabel || "").slice(0, 40),
          trades: isInt(meta.review.trades) ? clamp(meta.review.trades, 0, 200) : 0,
          skips: isInt(meta.review.skips) ? clamp(meta.review.skips, 0, 200) : 0,
          realized: isInt(meta.review.realized)
            ? clamp(meta.review.realized, -10000000, 10000000) : 0
        };
      }
    }
    /* Without a review whose categories support it, a stored score is
       capped below badge level everywhere (XP, averages, badges). */
    if (!hasValidReview && score != null) score = Math.min(score, 49);
    return {
      id: expectedId, kind: kind, challengeId: challengeId,
      label: typeof e.label === "string" ? e.label.slice(0, 100) : challengeId,
      season: season, at: at, delta: delta, balanceAfter: INITIAL,
      score: score, meta: cleanMeta
    };
  }
  /* Effective score for XP/badges: an entry recorded under a looser past
     calibration (or with a thin rationale) cannot keep badge-level credit. */
  function effectiveScore(entry) {
    if (!entry || entry.score == null) return null;
    var score = entry.score;
    var review = entry.meta && entry.meta.review;
    if (!review || !review.categories) return Math.min(score, 49);
    var rationale = review.categories.rationale;
    if (isInt(rationale)) {
      if (rationale < 6) score = Math.min(score, 49);
      else if (rationale < 10) score = Math.min(score, 64);
      else if (rationale < 12) score = Math.min(score, 74);
    }
    return score;
  }
  function sanitizeState(raw) {
    var s = isPlainObject(raw) ? raw : {};
    var out = defaultState();
    /* Past-season records must be contiguous from season 1, and a restart is
       only possible at or below half the initial capital. The current season
       is therefore derived from those records: a backup claiming season 999
       (or any season without the restart history to reach it) is not kept. */
    var seasonByNo = {};
    (Array.isArray(s.seasons) ? s.seasons : []).forEach(function (x) {
      if (!isPlainObject(x) || !isInt(x.season) || x.season < 1 ||
          x.season >= MAX_SEASON || seasonByNo[x.season]) return;
      if (!isInt(x.finalBalance) || x.finalBalance < 0 ||
          x.finalBalance > INITIAL * 0.5) return;
      if (!isInt(x.entries) || x.entries < 0 || x.entries > 10000) return;
      /* A restart requires a written reflection of 20+ characters and a
         plausible end timestamp; both are part of the genuine record. */
      if (typeof x.reflection !== "string" || x.reflection.trim().length < 20) return;
      var endedMs = typeof x.endedAt === "string" ? Date.parse(x.endedAt) : NaN;
      if (isNaN(endedMs) || endedMs < FEATURE_START_MS - CLOCK_TOLERANCE_MS ||
          endedMs > Date.now() + CLOCK_TOLERANCE_MS) return;
      seasonByNo[x.season] = {
        season: x.season,
        finalBalance: x.finalBalance,
        entries: x.entries,
        reflection: x.reflection.slice(0, 400),
        endedAt: x.endedAt
      };
    });
    var claimedSeasons = [];
    for (var sn = 1; seasonByNo[sn]; sn++) claimedSeasons.push(seasonByNo[sn]);
    var seen = {}, candidates = [];
    (Array.isArray(s.entries) ? s.entries : []).forEach(function (e) {
      var clean = sanitizeEntry(e);
      if (clean && clean.season <= claimedSeasons.length + 1 && !seen[clean.id]) {
        seen[clean.id] = 1; candidates.push(clean);
      }
    });
    candidates.sort(function (a, b) {
      return String(a.at).localeCompare(String(b.at)) || a.id.localeCompare(b.id);
    });
    /* Validate each delta against the running balance of its season. A daily
       judgement risks 1% of capital for at most 3R (about +3%) and at worst
       about -1.5R; a replay position is capped by the cash itself, so one
       entry can never move more than the balance that existed before it.
       Abnormal entries such as a single +100,000,000 yen record are
       dropped, not clamped into the ledger. Statistically impossible
       daily winning streaks (15+ straight wins, or 8+ straight near-max
       wins) keep their participation record but cannot move official
       capital or earn badge-level score. */
    function adoptEntries(list, seasonLimit) {
      var balances = {}, adopted = [], counts = {};
      var dailyWinStreak = 0, dailyMaxWinStreak = 0;
      var entryCap = maxPlausibleEntries(seasonLimit);
      list.forEach(function (e) {
        if (e.season > seasonLimit || adopted.length >= entryCap) return;
        if (balances[e.season] == null) balances[e.season] = INITIAL;
        var before = balances[e.season];
        if (e.kind === "daily") {
          if (e.delta > Math.ceil(before * 0.031) ||
              e.delta < -Math.ceil(before * 0.016)) return;
          if (e.meta.direction === "skip" && e.delta !== 0) return;
          if (isFiniteNumber(e.meta.r)) {
            var expected = Math.round(before * 0.01 * e.meta.r);
            if (Math.abs(expected - e.delta) > Math.max(2, before * 0.0005)) return;
          }
        } else if (Math.abs(e.delta) > before) return;
        var entry = e;
        if (e.kind === "daily") {
          if (e.delta > 0) {
            dailyWinStreak++;
            dailyMaxWinStreak = e.delta >= before * 0.025
              ? dailyMaxWinStreak + 1 : 0;
          } else { dailyWinStreak = 0; dailyMaxWinStreak = 0; }
          if (dailyWinStreak > 14 || dailyMaxWinStreak > 7) {
            entry = Object.assign({}, e, {
              delta: 0,
              score: e.score == null ? null : Math.min(e.score, 49)
            });
          }
        }
        var after = Math.max(0, before + entry.delta);
        if (after > maxPlausibleBalance()) return;
        balances[e.season] = after;
        entry.balanceAfter = Math.round(after);
        counts[e.season] = (counts[e.season] || 0) + 1;
        adopted.push(entry);
      });
      return { entries: adopted, balances: balances, counts: counts };
    }
    /* A claimed past season is only genuine if its final balance and entry
       count match the adopted ledger for that season, seasons end in
       chronological order, and the entry timestamps agree with the season
       boundary: no entry of the finished season may be recorded after it
       ended, and no entry of the next season may predate the restart.
       Truncate at the first inconsistency and drop every later-season
       entry with it. */
    var adoptedAll = adoptEntries(candidates, claimedSeasons.length + 1);
    var validSeasonCount = 0, lastEndedMs = 0;
    for (var vi = 0; vi < claimedSeasons.length; vi++) {
      var rec = claimedSeasons[vi];
      var seasonBalance = adoptedAll.balances[rec.season];
      var seasonCount = adoptedAll.counts[rec.season] || 0;
      var endedMs2 = Date.parse(rec.endedAt);
      var chronologyOk = !adoptedAll.entries.some(function (e) {
        var eMs = Date.parse(e.at);
        if (e.season === rec.season) return eMs > endedMs2 + CLOCK_TOLERANCE_MS;
        if (e.season === rec.season + 1) return eMs < endedMs2 - CLOCK_TOLERANCE_MS;
        return false;
      });
      if (seasonBalance == null || Math.round(seasonBalance) !== rec.finalBalance ||
          seasonCount !== rec.entries || !chronologyOk ||
          endedMs2 < lastEndedMs - CLOCK_TOLERANCE_MS) break;
      lastEndedMs = endedMs2;
      validSeasonCount++;
    }
    out.seasons = claimedSeasons.slice(0, validSeasonCount);
    out.season = Math.min(MAX_SEASON, validSeasonCount + 1);
    out.entries = validSeasonCount === claimedSeasons.length
      ? adoptedAll.entries
      : adoptEntries(candidates, out.season).entries;
    var reviewSeen = {};
    (Array.isArray(s.reviews) ? s.reviews : []).forEach(function (r) {
      if (!isPlainObject(r)) return;
      var runId = typeof r.runId === "string" ? r.runId : "";
      if (!/^[A-Za-z0-9:_-]{1,100}$/.test(runId) || reviewSeen[runId]) return;
      if (typeof r.scenario !== "string" ||
          !(KNOWN_REPLAY_IDS[r.scenario] || /^csv:.{1,80}$/.test(r.scenario))) return;
      if (r.score != null && (!isInt(r.score) || r.score < 0 || r.score > 100)) return;
      if (!isInt(r.realized) || Math.abs(r.realized) > 10000000) return;
      if (!isInt(r.trades) || r.trades < 0 || r.trades > 200) return;
      if (!isInt(r.skips) || r.skips < 0 || r.skips > 200) return;
      var reviewAtMs = typeof r.at === "string" ? Date.parse(r.at) : NaN;
      if (isNaN(reviewAtMs) || reviewAtMs < FEATURE_START_MS - CLOCK_TOLERANCE_MS ||
          reviewAtMs > Date.now() + CLOCK_TOLERANCE_MS) return;
      var categories = null, categorySum = 0;
      if (isPlainObject(r.categories)) {
        var catsOk = true;
        categories = {};
        ["rationale", "invalidation", "riskDesign", "sizing", "discipline"].forEach(function (k) {
          if (!isInt(r.categories[k]) || r.categories[k] < 0 || r.categories[k] > 20) catsOk = false;
          else { categories[k] = r.categories[k]; categorySum += r.categories[k]; }
        });
        if (!catsOk) categories = null;
      }
      /* A review score without supporting categories is capped below
         badge level, exactly like a ledger entry. */
      var reviewScore = r.score == null ? null
        : categories ? Math.min(r.score, categorySum) : Math.min(r.score, 49);
      reviewSeen[runId] = 1;
      out.reviews.push({
        runId: runId,
        at: r.at,
        scenario: r.scenario.slice(0, 100),
        official: !!r.official,
        score: reviewScore,
        categories: categories,
        realized: r.realized,
        trades: r.trades,
        skips: r.skips,
        noDecision: !!r.noDecision
      });
    });
    out.reviews = out.reviews.slice(0, 50);
    if (isPlainObject(s.badges)) {
      Object.keys(s.badges).forEach(function (k) {
        var badgeMs = typeof s.badges[k] === "string" ? Date.parse(s.badges[k]) : NaN;
        if (KNOWN_BADGES[k] && typeof s.badges[k] === "string" &&
            s.badges[k].length <= 40 && !isNaN(badgeMs) &&
            badgeMs <= Date.now() + CLOCK_TOLERANCE_MS) {
          out.badges[k] = s.badges[k];
        }
      });
    }
    /* Balance and XP are derived from the sanitized ledger. Duplicate IDs are
       removed above, so a duplicated backup entry can never double-count. */
    var bal = INITIAL, peak = INITIAL;
    out.entries.forEach(function (e) {
      if (e.season === out.season) {
        bal = e.balanceAfter;
        peak = Math.max(peak, bal);
      }
      var eff = effectiveScore(e);
      if (eff != null) out.xp += Math.round(eff / 5);
    });
    out.xp = Math.min(out.xp, MAX_XP, 20 * maxPlausibleEntries(out.season));
    out.balance = Math.min(Math.round(bal), maxPlausibleBalance());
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
  function validRunId(v) {
    return typeof v === "string" && /^[A-Za-z0-9:_-]{1,100}$/.test(v);
  }
  function boundedText(v, max) {
    return typeof v === "string" && v.length <= max ? v : null;
  }
  function sanitizeContext(v) {
    if (!isPlainObject(v)) return null;
    if (!isFiniteNumber(v.trendPct) || Math.abs(v.trendPct) > 100) return null;
    if (!isFiniteNumber(v.lastMovePct) || Math.abs(v.lastMovePct) > 100) return null;
    if (!(v.volumeRatio == null ||
          (isFiniteNumber(v.volumeRatio) && v.volumeRatio >= 0 && v.volumeRatio <= 20))) return null;
    return { trendPct: v.trendPct, lastMovePct: v.lastMovePct, volumeRatio: v.volumeRatio };
  }
  function sanitizeDecision(v, index, startCash, closed) {
    if (!isPlainObject(v)) return null;
    if (v.side !== "long" && v.side !== "short") return null;
    if (!isInt(v.qty) || v.qty < 1 || v.qty > 1000000) return null;
    if (!isFiniteNumber(v.entry) || v.entry <= 0 || v.entry > 100000) return null;
    if (!isInt(v.entryIndex) || v.entryIndex < 9 || v.entryIndex > index) return null;
    var reason = boundedText(v.reason, 180);
    if (reason == null || reason.length < 8) return null;
    if (!isFiniteNumber(v.stopPct) || v.stopPct < 0 || v.stopPct > 50) return null;
    if (!isFiniteNumber(v.tpPct) || v.tpPct < 0 || v.tpPct > 50) return null;
    if (!isFiniteNumber(v.riskYen) || v.riskYen < 0 || v.riskYen > startCash) return null;
    if (!isFiniteNumber(v.riskPct) || v.riskPct < 0 || v.riskPct > 100) return null;
    if (!isFiniteNumber(v.positionPct) || v.positionPct < 0 || v.positionPct > 100) return null;
    if (!isInt(v.warningsIgnored) || v.warningsIgnored < 0 || v.warningsIgnored > 20) return null;
    var context = sanitizeContext(v.context);
    if (!context) return null;
    var out = {
      side: v.side, qty: v.qty, entry: v.entry, entryIndex: v.entryIndex,
      reason: reason, stopPct: v.stopPct, tpPct: v.tpPct,
      riskYen: Math.round(v.riskYen), riskPct: v.riskPct,
      positionPct: v.positionPct, warningsIgnored: v.warningsIgnored,
      context: context
    };
    if (closed) {
      if (!isInt(v.pl) || Math.abs(v.pl) > startCash) return null;
      if (!isFiniteNumber(v.exitPrice) || v.exitPrice <= 0 || v.exitPrice > 100000) return null;
      var exitReason = boundedText(v.exitReason, 120);
      if (exitReason == null) return null;
      if (!isInt(v.holdingBars) || v.holdingBars < 0 ||
          v.entryIndex + v.holdingBars > index) return null;
      if (["stop", "tp", "gap-stop", "gap-tp", "final", "manual"].indexOf(v.exitType) < 0) return null;
      var expectedPl = Math.round((v.side === "long"
        ? v.exitPrice - v.entry : v.entry - v.exitPrice) * v.qty);
      if (Math.abs(expectedPl - v.pl) > Math.max(2, v.qty)) return null;
      out.pl = v.pl; out.exitPrice = v.exitPrice; out.exitReason = exitReason;
      out.holdingBars = v.holdingBars; out.exitType = v.exitType;
    }
    return out;
  }
  function sanitizeSkipRecord(v, index) {
    if (!isPlainObject(v)) return null;
    if (!isInt(v.index) || v.index < 9 || v.index > index) return null;
    var reason = boundedText(v.reason == null ? "" : v.reason, 180);
    if (reason == null) return null;
    if (typeof v.holding !== "boolean") return null;
    var context = sanitizeContext(v);
    if (!context) return null;
    return {
      index: v.index, reason: reason, holding: v.holding,
      trendPct: context.trendPct, lastMovePct: context.lastMovePct,
      volumeRatio: context.volumeRatio
    };
  }
  function sanitizePosition(v, index, startCash, cash) {
    if (v == null) return null;
    if (!isPlainObject(v)) return undefined;
    if (v.side !== "long" && v.side !== "short") return undefined;
    if (!isInt(v.qty) || v.qty < 1 || v.qty > 1000000) return undefined;
    if (!isFiniteNumber(v.entry) || v.entry <= 0 || v.entry > 100000) return undefined;
    /* Entry is capped by the virtual cash (margin for shorts), so the
       position value can never exceed the cash recorded beside it. */
    if (v.qty * v.entry > cash + 1) return undefined;
    var reason = boundedText(v.reason, 180);
    if (reason == null || reason.length < 8) return undefined;
    var stop = v.stop == null ? null : v.stop;
    var tp = v.tp == null ? null : v.tp;
    if (stop != null && (!isFiniteNumber(stop) || stop <= 0 || stop > 100000)) return undefined;
    if (tp != null && (!isFiniteNumber(tp) || tp <= 0 || tp > 100000)) return undefined;
    if (v.side === "long") {
      if (stop != null && (stop > v.entry || stop < v.entry * 0.49)) return undefined;
      if (tp != null && (tp < v.entry || tp > v.entry * 1.51)) return undefined;
    } else {
      if (stop != null && (stop < v.entry || stop > v.entry * 1.51)) return undefined;
      if (tp != null && (tp > v.entry || tp < v.entry * 0.49)) return undefined;
    }
    var decision = sanitizeDecision(v.decision, index, startCash, false);
    if (!decision || decision.side !== v.side || decision.qty !== v.qty ||
        decision.entry !== v.entry || decision.reason !== reason) return undefined;
    if ((decision.stopPct > 0) !== (stop != null) ||
        (decision.tpPct > 0) !== (tp != null)) return undefined;
    return {
      side: v.side, qty: v.qty, entry: v.entry, stop: stop, tp: tp,
      reason: reason, decision: decision
    };
  }
  function terminalProgress(status, challengeId, season, runId, updatedAt) {
    var ms = typeof updatedAt === "string" ? Date.parse(updatedAt) : NaN;
    return {
      status: status, challengeId: challengeId, season: season,
      runId: validRunId(runId) ? runId : "invalid-progress",
      /* A terminal record never carries a future timestamp forward. */
      updatedAt: !isNaN(ms) && ms <= Date.now() + CLOCK_TOLERANCE_MS
        ? updatedAt : new Date(0).toISOString()
    };
  }
  /* Deep validation of one official-progress record. Anything inconsistent
     becomes a minimal terminal "stale" record: the challenge is consumed as
     practice, the simulator never sees malformed state, and no abnormal
     cash amount can be carried into an official ledger entry. */
  function sanitizeOfficialProgressEntry(key, v) {
    var m = /^([0-9]{1,2}):([a-z0-9][a-z0-9-]{0,39})$/.exec(String(key || ""));
    if (!m || !isPlainObject(v)) return null;
    var season = Number(m[1]), challengeId = m[2];
    if (!KNOWN_REPLAY_IDS[challengeId] || season < 1 || season > MAX_SEASON) return null;
    if (v.challengeId !== challengeId || v.season !== season) return null;
    var statuses = ["active", "abandoned", "no-decision", "completed", "stale"];
    if (statuses.indexOf(v.status) < 0) return null;
    if (TERMINAL_PROGRESS[v.status]) {
      return terminalProgress(v.status, challengeId, season, v.runId, v.updatedAt);
    }
    function stale() {
      return terminalProgress("stale", challengeId, season, v.runId, v.updatedAt);
    }
    if (!validRunId(v.runId)) return stale();
    if (!isInt(v.index) || v.index < 9 || v.index >= REPLAY_BAR_COUNT) return stale();
    if (!isInt(v.ledgerEntriesAtStart) || v.ledgerEntriesAtStart < 0 ||
        v.ledgerEntriesAtStart > maxPlausibleEntries(season)) return stale();
    /* Start cash is the ledger balance at challenge start. It must be
       reachable from the initial capital through the recorded number of
       prior official entries in this season and the elapsed days since
       launch; a merely self-consistent large start cash is stale. The
       resume path additionally fingerprints it against the live ledger. */
    if (!isInt(v.startCash) || v.startCash < 1 ||
        v.startCash > maxStartCash(season, v.ledgerEntriesAtStart)) return stale();
    if (v.ledgerBalanceAtStart !== v.startCash) return stale();
    var updatedMs = typeof v.updatedAt === "string" ? Date.parse(v.updatedAt) : NaN;
    if (isNaN(updatedMs) || updatedMs < FEATURE_START_MS - CLOCK_TOLERANCE_MS ||
        updatedMs > Date.now() + CLOCK_TOLERANCE_MS) return stale();
    if (!isFiniteNumber(v.cash) || v.cash < 0 || v.cash > v.startCash * 2) return stale();
    if (!isFiniteNumber(v.realized) || Math.abs(v.realized) > v.startCash) return stale();
    /* Cash only moves when a position closes, by exactly the realized P/L. */
    if (Math.abs(v.cash - (v.startCash + v.realized)) > 1) return stale();
    if (!Array.isArray(v.equity) ||
        (v.equity.length !== v.index - 8 && v.equity.length !== v.index - 9) ||
        v.equity.length < 1) return stale();
    for (var i = 0; i < v.equity.length; i++) {
      if (!isFiniteNumber(v.equity[i]) || v.equity[i] < 0 ||
          v.equity[i] > v.startCash * 2) return stale();
    }
    if (Math.abs(v.equity[0] - v.startCash) > 1) return stale();
    if (!Array.isArray(v.trades) || v.trades.length > 200) return stale();
    if (!Array.isArray(v.skips) || v.skips.length > 200) return stale();
    var trades = [], realizedSum = 0;
    for (var ti = 0; ti < v.trades.length; ti++) {
      var trade = sanitizeDecision(v.trades[ti], v.index, v.startCash, true);
      if (!trade) return stale();
      trades.push(trade); realizedSum += trade.pl;
    }
    if (Math.abs(realizedSum - v.realized) > Math.max(2, trades.length)) return stale();
    var skips = [];
    for (var si = 0; si < v.skips.length; si++) {
      var skip = sanitizeSkipRecord(v.skips[si], v.index);
      if (!skip) return stale();
      skips.push(skip);
    }
    var position = sanitizePosition(v.position, v.index, v.startCash, v.cash);
    if (position === undefined) return stale();
    if (!Array.isArray(v.logs) || v.logs.length > 30) return stale();
    var logs = [];
    for (var li = 0; li < v.logs.length; li++) {
      var log = boundedText(v.logs[li], 500);
      if (log == null) return stale();
      logs.push(log);
    }
    var pendingWarning = v.pendingWarning == null ? null : boundedText(v.pendingWarning, 600);
    if (v.pendingWarning != null && pendingWarning == null) return stale();
    if (typeof v.updatedAt !== "string" || isNaN(Date.parse(v.updatedAt))) return stale();
    return {
      status: "active", challengeId: challengeId, season: season,
      startCash: v.startCash, ledgerBalanceAtStart: v.ledgerBalanceAtStart,
      ledgerEntriesAtStart: v.ledgerEntriesAtStart, runId: v.runId,
      index: v.index, cash: v.cash, realized: v.realized,
      position: position, trades: trades, skips: skips,
      logs: logs, equity: v.equity.slice(), pendingWarning: pendingWarning,
      updatedAt: v.updatedAt
    };
  }
  function sanitizeOfficialProgressStore(raw) {
    var out = { version: 1, challenges: {}, last: null };
    if (!isPlainObject(raw) || !isPlainObject(raw.challenges)) return out;
    Object.keys(raw.challenges).forEach(function (k) {
      var clean = sanitizeOfficialProgressEntry(k, raw.challenges[k]);
      if (clean) out.challenges[k] = clean;
    });
    if (typeof raw.last === "string" && out.challenges[raw.last]) out.last = raw.last;
    return out;
  }
  /* Merge official replay progress on backup restore. A terminal state on
     either side wins over an active state, so an older active backup can
     never resurrect a finished/abandoned challenge, and a missing key in
     the backup never erases current progress. On a fresh device the
     restored (sanitized) progress is adopted for migration. */
  function mergeOfficialProgress(currentRaw, restoredRaw) {
    var current = sanitizeOfficialProgressStore(currentRaw);
    var restored = sanitizeOfficialProgressStore(restoredRaw);
    var merged = { version: 1, challenges: {}, last: current.last || restored.last };
    Object.keys(restored.challenges).forEach(function (k) {
      merged.challenges[k] = restored.challenges[k];
    });
    Object.keys(current.challenges).forEach(function (k) {
      var cur = current.challenges[k], old = merged.challenges[k];
      if (!old || TERMINAL_PROGRESS[cur.status] || !TERMINAL_PROGRESS[old.status]) {
        merged.challenges[k] = cur;
      }
      /* else: restored terminal beats current active (anti-resurrection). */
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
  function loadOfficialProgressStore() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "null"); } catch (e) {}
    return sanitizeOfficialProgressStore(raw);
  }
  function recordOfficial(opts) {
    var s = load();
    function stale(reason) {
      return { recorded: false, duplicate: false, stale: true, reason: reason, state: s };
    }
    if (opts.kind === "daily") {
      if (!validDateKey(opts.challengeId) || opts.challengeId < FEATURE_START ||
          opts.challengeId > todayKey(0)) {
        return stale("invalid-daily");
      }
    } else if (opts.kind === "replay") {
      if (!KNOWN_REPLAY_IDS[opts.challengeId]) return stale("unknown-replay");
      /* Multi-tab guard: another tab may have abandoned / completed /
         voided this challenge after this tab loaded it. The stored
         progress is re-read immediately before recording, and a terminal
         state (or a different run) can never be recorded from here. */
      var progress = loadOfficialProgressStore()
        .challenges[s.season + ":" + opts.challengeId];
      if (progress && TERMINAL_PROGRESS[progress.status]) {
        return stale("progress-" + progress.status);
      }
      if (opts.expectedRunId != null &&
          (!progress || progress.status !== "active" ||
           progress.runId !== opts.expectedRunId)) {
        return stale("progress-run-changed");
      }
    } else return stale("unknown-kind");
    if (opts.expectedSeason != null && Number(opts.expectedSeason) !== s.season) {
      return stale("season-changed");
    }
    if (opts.expectedBalance != null && Number(opts.expectedBalance) !== s.balance) {
      return stale("balance-changed");
    }
    var eid = opts.kind === "daily"
      ? "daily:" + opts.challengeId
      : entryIdFor(opts.kind, opts.challengeId, s.season);
    var existing = s.entries.find(function (e) { return e && e.id === eid; });
    if (existing) return { recorded: false, duplicate: true, entry: existing, state: s };
    if (!isFiniteNumber(opts.delta)) return stale("invalid-delta");
    var delta = Math.round(opts.delta);
    var limit = opts.kind === "daily" ? Math.ceil(s.balance * 0.031) : s.balance;
    if (Math.abs(delta) > limit) return stale("delta-out-of-range");
    var entry = {
      id: eid, kind: opts.kind, challengeId: opts.challengeId,
      label: opts.label || opts.challengeId, season: s.season,
      at: new Date().toISOString(), delta: delta,
      balanceAfter: s.balance + delta,
      score: (opts.score == null ? null : clamp(Math.round(Number(opts.score) || 0), 0, 100)),
      meta: opts.meta || {}
    };
    s.entries.push(entry);
    /* Re-sanitize before saving so the stored shape is always the clean one. */
    s = sanitizeState(s);
    save(s);
    renderProfile();
    renderHomeGame();
    var saved = s.entries.find(function (e) { return e.id === eid; });
    if (!saved) return stale("entry-rejected");
    return { recorded: true, duplicate: false, entry: saved, state: s };
  }
  function recordReview(review) {
    var s = load();
    if (review && review.runId && s.reviews.some(function (r) { return r.runId === review.runId; })) return s;
    s.reviews.unshift(review);
    s.reviews = s.reviews.slice(0, 50);
    s = sanitizeState(s);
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
  /* --- rationale quality -------------------------------------------------
     Keyword enumeration is not a judgement. Credit is given per *claim*:
     a clause that links a concept (trend / level / volume / pattern /
     context) to a relation or change ("切り上げている", "上回った",
     "増えている", "割ったら" ...). Noun lists, copied placeholders,
     repeated phrases and direction-contradicting claims are capped. */
  /* Credit is given per *compatible claim*: a concept paired with a relation
     that can actually apply to it ("安値を切り上げ", "出来高が増えている",
     "移動平均を上回る"). Noun + generic-adjective lists ("トレンド強い"),
     nonsensical pairings ("出来高が支持している"), negated claims,
     repeated claims and unresolved two-sided lists are capped. */
  var CONCEPTS = [
    ["trend", /(トレンド|移動平均|上昇基調|下落基調|方向感)/],
    ["level", /(支持|抵抗|サポート|レジスタンス|直近安値|直近高値|安値|高値|価格帯|節目)/],
    ["volume", /(出来高|売買高|流動性)/],
    ["pattern", /(押し目|戻り|レンジ|ブレイク|上抜け|下抜け|ギャップ|反発|反落|収束|放れ|切り上げ|切り下げ|下ヒゲ|上ヒゲ|包み足|はらみ)/],
    ["context", /(決算|イベント|指数|金利|為替|物価|過熱|乖離|値幅|ボラティリティ|需給|信用残|空売り比率)/]
  ];
  /* [category, direction, pattern] — direction: bull / bear / neutral /
     uncertain. Volume and event context are direction-neutral evidence. */
  var CLAIMS = [
    ["trend", "bull", /(上昇トレンド|上昇基調|トレンド(が|は)上向き|上向きのトレンド|移動平均(線)?(を|が).{0,8}(上回|上抜け|超え)|移動平均(線)?の上回り|移動平均(線)?(が|は)(上向き|上昇)|ゴールデンクロス|高値と安値の切り上げ)/],
    ["trend", "bear", /(下降トレンド|下落基調|トレンド(が|は)下向き|下向きのトレンド|移動平均(線)?(を|が).{0,8}(下回|下抜け|割り込)|移動平均(線)?の下回り|移動平均(線)?(が|は)(下向き|下落)|デッドクロス|高値と安値の切り下げ)/],
    ["trend", "uncertain", /(方向感が(な|乏し)|トレンドが(不明瞭|横ばい)|移動平均(線)?が横ばい|方向が定まら)/],
    ["level", "bull", /(安値(を|が|の)?切り上げ|高値(を|が|の)?更新|支持(線|帯)?(で|から).{0,6}(止ま|反発|維持|跳ね返)|支持(線|帯)?(は|が)(維持|守られ)|サポート(で|から).{0,6}(止ま|反発)|直近高値(を|が).{0,4}(超え|上抜け|更新)|抵抗(線|帯)?(を|が).{0,4}(上抜け|超え|突破))/],
    ["level", "bear", /(高値(を|が|の)?切り下げ|安値(を|が|の)?更新|抵抗(線|帯)?(で|から).{0,6}(止ま|反落|跳ね返|抑え)|抵抗(線|帯)?(は|が)(維持|抑え)|レジスタンス(で|から).{0,6}(止ま|反落)|直近安値(を|が).{0,4}(割|下抜け|更新)|支持(線|帯)?(を|が).{0,4}(下抜け|割|崩れ))/],
    ["level", "uncertain", /(支持(線|帯)?(と|や)抵抗(線|帯)?の間|上限(に|へ)(近づ|接近)|下限(に|へ)(近づ|接近)|節目(に|へ)(近づ|接近)|価格帯の真ん中|中途半端な価格帯)/],
    ["volume", "neutral", /(出来高|売買高)(が|も|は)?.{0,6}(増え|増加|膨ら|伴っ|急増)|流動性(が|は).{0,4}(高|十分)/],
    ["volume", "uncertain", /(出来高|売買高)(が|も|は)?.{0,6}(減っ|減少|細っ|乏し|伴わな)|流動性(が|は).{0,4}(低|乏し)/],
    ["pattern", "bull", /(押し目(から|で|を|は|が)?(反発|切り上げ|上昇|買)|下ヒゲ|上抜け(て|た|し|確認|定着)|ブレイク(アウト)?(し|して|した|確認)|包み足|ギャップアップ|収束(から|して)?(上|放れ)|価格が反発|株価が反発|底(を|が)?固め|下げ止ま(り|って|った))/],
    ["pattern", "bear", /(戻り売り|戻り(から|で|は|が)(反落|切り下げ|下落)|上ヒゲ|下抜け(て|た|し|確認|定着)|ブレイクダウン|ギャップダウン|収束(から|して)?(下|放れ)|価格が反落|株価が反落|天井(を|が)?固め|上げ止ま(り|って|った))/],
    ["pattern", "uncertain", /(レンジ(の|内|上限|下限|相場|で推移|は上限|は下限|は横ばい|はもみ合い)|上限と下限の間|もみ合い|横ばい(で|に)?推移|はらみ足|方向感のない値動き)/],
    ["context", "bull", /(指数|市場全体|セクター)(が|も|は)?.{0,6}(上昇|上向き|堅調)|需給(が|は).{0,6}(改善|締ま|良好)|空売り比率(が|は).{0,6}(低下|下が)|信用買い残(が|は).{0,6}(減っ|減少)|決算(が|は).{0,6}(好調|上振れ|増益)|上方修正|業績(が|は).{0,4}(好調|改善)/],
    ["context", "bear", /(指数|市場全体|セクター)(が|も|は)?.{0,6}(下落|下向き|軟調)|需給(が|は).{0,6}(悪化|緩ん|重い)|空売り比率(が|は).{0,6}(上昇|上が)|信用買い残(が|は).{0,6}(増え|増加|積み上が)|決算(が|は).{0,6}(不調|下振れ|減益)|下方修正|業績(が|は).{0,4}(不調|悪化)/],
    ["context", "uncertain", /(決算前|イベント前|発表前|過熱|急騰直後|急落直後|値幅が大き|ボラティリティ(が|は).{0,4}(高|大き)|材料がな|判断できな|条件が揃(うまで|わない|っていない)|リスクが高|乖離(が|は).{0,4}(大き|拡大))/]
  ];
  var GENERIC_ADJECTIVE = /(強い|弱い|不明瞭|近い|少ない|多い|大きい|小さい|微妙|普通|不明)/;
  /* Negation in all its common paraphrases. A negated claim is evidence
     that the setup is absent, never evidence that it is present. */
  var NEGATION = /(ていない|てない|していない|してない|せず|しない|なかった|ておらず|ていません|とは言えない|とはいえない|わけではない|わけでもない|とは言い難い|とは言いがたい|とは言えないし|確認できない|確認できず|確認できていない|見られない|見られず|認められない|認められず|未確認|成立していない|成立せず|成立していないし|揃っていない|揃わず|伴っていない|至っていない|達していない|見当たらない|見当たらず|未成立|未達|伴わない|伴わず)/;
  /* Epistemic modality: the proposition is presented as uncertain,
     conjectured, questioned or merely possible, not as an established
     fact ("切り上げているとは限らない / のではないか / かもしれない").
     Sentence-final epistemic markers scope over the coordinated claims
     before them, so they are tracked separately from local negation. */
  var EPISTEMIC = /(とは限らない|とはかぎらない|限らない|のではないか|のではないでしょうか|んじゃないか|かもしれない|かも知れない|かも|だろう|でしょう|はず(だ|です|である)?|可能性がある|可能性も|かどうか|か否か|らしい|ようだ|みたいだ|っぽい|気がする|思われる|見込み|予定だ|[?？])/;
  /* A claim stated only as a future / unmet condition
     ("切り上げてから買う", "増えたら買いたい") is not an established
     fact about the current chart. */
  var HYPOTHETICAL = /(れば|たら|場合|なら|買いたい|売りたい|入りたい|確認できたら|揃ったら|なったら|てから|た後で|たあとで|た後(に|は)?(買|売|入|検討)|たあと(に|は)?(買|売|入|検討)|を待って|確認してから|次第|になってから|揃ってから|成立してから)/;
  /* Clause-initial modality adverbs scope over the whole clause. */
  var MODAL_PREFIX = /^(もしかすると|もしかしたら|おそらく|恐らく|たぶん|多分|もし|仮に|ひょっとすると)/;
  var WAITING = /(待つ|待ち|見送る|見送り|入らない|条件が揃うまで|確認できるまで|揃うまで|成立するまで)/;
  /* Integration means an actual weighting judgement or timeframe
     priority. Merely naming a timeframe ("日足"), saying "総合すると",
     or stating a bare conclusion ("結論は買い") does not integrate
     two-sided evidence; a conclusion needs a weighting reason. */
  var INTEGRATION = /(重く見|重視|優先|の方が(強い|重要|大きい|重い)|より(強い|重要|大きい|重い)|が勝る|優位|決め手|主な根拠|相殺|比重|ウェイト|主因|軸に(見る|する)|中心に見る|結論(として|は|、)?(買|売|見送|ロング|ショート|上目線|下目線).{0,30}(理由|ため|ので|から)|上位足(を|の)(重視|優先)|日足(を|の)(重視|優先)|週足(を|の)(重視|優先)|条件を満た|上抜けたら(買|入|検討)|下抜けたら(売|撤退|検討)|割らなければ|維持できれば|崩れなければ|(日足|週足|月足|上位足).{0,24}(短期|下位足|時間足)|(短期|下位足|時間足).{0,24}(日足|週足|月足|上位足))/;
  /* Explicit subjects that must be compatible with the claim that follows.
     "出来高は安値を切り上げている" swaps the subject of a level claim. */
  var SUBJECT_TOKEN = /(出来高|売買高|流動性|支持線|支持帯|抵抗線|抵抗帯|サポート|レジスタンス|移動平均線|移動平均|トレンド|レンジ|直近安値|直近高値|安値|高値|価格帯|節目|押し目|戻り|指数|決算|需給|信用残|空売り比率)(は|が|も)/g;
  var PLACEHOLDERS = [
    "押し目で安値切り上げ出来高も増加",
    "直近安値を割ったら見立てを捨てる",
    "押し目で安値切り上げ直近安値を割ったら撤退"
  ];
  function normalizeText(t) {
    return String(t || "").replace(/[\s、。・,，.．:：;；/／|｜()（）「」『』!！?？-]/g, "");
  }
  function isPlaceholderCopy(t) {
    var n = normalizeText(t);
    return PLACEHOLDERS.some(function (ph) {
      return n === ph || (n.indexOf(ph) >= 0 && ph.length / Math.max(1, n.length) >= 0.7);
    });
  }
  function splitClauses(t) {
    return String(t || "")
      /* "のではないか" and "してから、" carry modality, so the
         conjunctions inside them must not split the clause. */
      .split(/[。；;\n]|、|，|,|／|\/|ため|ので(?!は)|一方で|ただし|しかし|だが|だけど|けれど|けど/)
      .map(function (c) { return c.trim(); })
      .filter(function (c) { return c.length > 0; });
  }
  function conceptHits(clause) {
    var hits = [];
    CONCEPTS.forEach(function (c) { if (c[1].test(clause)) hits.push(c[0]); });
    return hits;
  }
  function analyzeRationale(reason, direction) {
    var t = stripInternalPrefix(reason);
    var clauses = splitClauses(t);
    var waiting = WAITING.test(t);
    var seenClause = {}, categories = {}, claimClauses = 0;
    var bullish = 0, bearish = 0, uncertain = 0;
    var negatedBullish = 0, negatedBearish = 0, negatedNeutral = 0;
    var hypotheticalAligned = 0, hypotheticalClaims = 0;
    var subjectMismatches = 0, creditedClaims = 0;
    var numericRelation = false, enumeration = false;
    var genericClauses = 0, duplicateClauses = 0;
    var claimEvents = 0, claimSignatures = {};
    clauses.forEach(function (clause) {
      var key = normalizeText(clause);
      if (seenClause[key]) { duplicateClauses++; return; }
      seenClause[key] = 1;
      var hits = conceptHits(clause);
      var matched = [];
      CLAIMS.forEach(function (claim, idx) {
        var m = claim[2].exec(clause);
        if (m) {
          matched.push({
            cat: claim[0], dir: claim[1], idx: idx,
            start: m.index, end: m.index + m[0].length
          });
        }
      });
      /* Modality scope is per claim, with Japanese sentence-final scope:
         - local negation belongs to the nearest claim before it
           ("支持を割っておらず安値を切り上げ" negates only the first);
         - epistemic markers ("とは限らない", "のではないか",
           "かもしれない", "?") and future conditions ("てから",
           "たら") at the end of a coordinated proposition scope over
           the claims before them, unless a claim is explicitly stated
           as established ("切り上げており出来高が増えれば" keeps the
           first claim established);
         - clause-initial modality adverbs ("おそらく", "もし") scope
           over the whole clause.
         Only established affirmative claims earn rationale credit. */
      var negIdx = [], hypIdx = [], epiIdx = [], mm;
      var negRe = new RegExp(NEGATION.source, "g");
      while ((mm = negRe.exec(clause)) !== null) negIdx.push(mm.index);
      var hypRe = new RegExp(HYPOTHETICAL.source, "g");
      while ((mm = hypRe.exec(clause)) !== null) hypIdx.push(mm.index);
      var epiRe = new RegExp(EPISTEMIC.source, "g");
      while ((mm = epiRe.exec(clause)) !== null) epiIdx.push(mm.index);
      var byStart = matched.slice().sort(function (a, b) { return a.start - b.start; });
      var modalPrefix = MODAL_PREFIX.test(clause);
      byStart.forEach(function (m, i) {
        var nextStart = i + 1 < byStart.length ? byStart[i + 1].start : Infinity;
        var segment = clause.slice(m.end, nextStart === Infinity ? clause.length : nextStart);
        var established = /(ており|ている|ていた|確認でき|成立し|定着し)/.test(segment);
        m.negated = negIdx.some(function (ix) {
          return ix >= m.start && ix < nextStart;
        });
        /* Epistemic scope: any epistemic marker after this claim in the
           clause, unless the claim itself is marked established and a
           later claim intervenes before the marker. */
        var epistemic = epiIdx.some(function (ix) {
          if (ix < m.start) return modalPrefix;
          if (ix < nextStart) return true;
          return !established;
        });
        if (epistemic) m.negated = true;
        m.hypothetical = hypIdx.some(function (ix) {
          if (ix < m.start) return modalPrefix;
          if (ix < nextStart) return true;
          return !established;
        });
        if (modalPrefix) m.negated = true;
      });
      /* Subject compatibility: an explicit concept subject that is not
         part of any claim in the clause ("出来高は安値を切り上げている",
         "支持線は出来高が増えている") means the following claim has a
         swapped subject and earns no credit. A subject that forms its
         own claim ("トレンドは上向きで安値を切り上げ") is covered. */
      var subjects = [], sm;
      SUBJECT_TOKEN.lastIndex = 0;
      while ((sm = SUBJECT_TOKEN.exec(clause)) !== null) {
        subjects.push({ noun: sm[1], start: sm.index });
      }
      var uncoveredSubjects = subjects.filter(function (subj) {
        return !matched.some(function (m) {
          return subj.start >= m.start && subj.start < m.end;
        });
      });
      matched.forEach(function (m) {
        m.subjectMismatch = uncoveredSubjects.some(function (subj) {
          return subj.start < m.start;
        });
      });
      /* A clause stuffed with concept nouns but carrying at most one
         compatible claim is an enumeration, not an argument. */
      if (hits.length >= 4 && matched.length <= 1) enumeration = true;
      if (hits.length && GENERIC_ADJECTIVE.test(clause) && !matched.length &&
          clause.length <= 16) genericClauses++;
      if (!matched.length || clause.length < 5) return;
      var creditedHere = {};
      matched.forEach(function (m) {
        claimEvents++;
        claimSignatures[m.idx] = (claimSignatures[m.idx] || 0) + 1;
        if (m.subjectMismatch) { subjectMismatches++; return; }
        if (m.hypothetical && !m.negated) {
          /* A future condition is not established evidence for a trade
             taken now. For a skip it can describe what is being waited
             for, so it earns limited credit only with waiting language. */
          hypotheticalClaims++;
          if ((direction === "long" && m.dir === "bull") ||
              (direction === "short" && m.dir === "bear")) {
            hypotheticalAligned++;
          }
          if (direction === "skip" && waiting && !creditedHere[m.cat]) {
            categories[m.cat] = 1; creditedHere[m.cat] = 1; creditedClaims++;
            uncertain++;
          }
          return;
        }
        if (m.negated) {
          /* A negated claim never counts as the claim itself. For a skip,
             "the setup is not there" is a legitimate reason and earns
             category credit. For a trade, negating the aligned setup is
             evidence against the direction, while negating the opposed
             setup ("支持を割っていない" for a long) is weak support. */
          if (m.dir === "bull") negatedBullish++;
          else if (m.dir === "bear") negatedBearish++;
          else if (m.dir === "neutral") negatedNeutral++;
          if (direction === "skip") {
            if (!creditedHere[m.cat]) {
              categories[m.cat] = 1; creditedHere[m.cat] = 1; creditedClaims++;
            }
            uncertain++;
          } else if ((direction === "long" && m.dir === "bear") ||
                     (direction === "short" && m.dir === "bull")) {
            if (!creditedHere[m.cat]) {
              categories[m.cat] = 1; creditedHere[m.cat] = 1; creditedClaims++;
            }
            if (direction === "long") bullish++; else bearish++;
          }
          return;
        }
        if (!creditedHere[m.cat]) {
          categories[m.cat] = 1; creditedHere[m.cat] = 1; creditedClaims++;
        }
        if (m.dir === "bull") bullish++;
        else if (m.dir === "bear") bearish++;
        else if (m.dir === "uncertain") uncertain++;
      });
      if (Object.keys(creditedHere).length) claimClauses++;
      if (/[0-9０-９]/.test(clause) && /(円|%|％|倍|本|日|割|超え|上回|下回)/.test(clause)) {
        numericRelation = true;
      }
    });
    /* A comma/space separated noun list with no claims at all. */
    if (conceptHits(t).length >= 3 && claimClauses === 0) enumeration = true;
    var uniqueClaims = Object.keys(claimSignatures).length;
    var duplicateClaimRatio = claimEvents >= 4
      ? 1 - uniqueClaims / claimEvents : 0;
    var duplicateClauseRatio = clauses.length >= 3
      ? duplicateClauses / clauses.length : 0;
    return {
      text: t, categories: Object.keys(categories).length,
      claimClauses: claimClauses, bullish: bullish, bearish: bearish,
      uncertain: uncertain, negatedBullish: negatedBullish,
      negatedBearish: negatedBearish, negatedNeutral: negatedNeutral,
      hypotheticalAligned: hypotheticalAligned,
      hypotheticalClaims: hypotheticalClaims,
      subjectMismatches: subjectMismatches, creditedClaims: creditedClaims,
      waiting: waiting,
      numericRelation: numericRelation, enumeration: enumeration,
      genericClauses: genericClauses,
      duplicateRatio: Math.max(duplicateClaimRatio, duplicateClauseRatio),
      placeholder: isPlaceholderCopy(t),
      integration: INTEGRATION.test(t),
      direction: direction || null
    };
  }
  function rationaleScore(reason, direction) {
    var a = analyzeRationale(reason, direction);
    var t = a.text;
    if (t.length < 8) return 0;
    if (a.categories === 0) {
      /* No compatible claim at all: a keyword list, generic-adjective
         list, nonsensical pairing or fully negated rationale stays low. */
      return clamp(2 + Math.floor(t.length / 16), 0, 5);
    }
    var score = 4 + a.categories * 4; /* 1 cat=8, 2=12, 3=16, 4+=20 */
    if (a.numericRelation) score += 2;
    if (a.claimClauses >= 2 && t.length >= 24) score += 1;
    var aligned = direction === "long" ? a.bullish
      : direction === "short" ? a.bearish : 0;
    var opposed = direction === "long" ? a.bearish
      : direction === "short" ? a.bullish : 0;
    var negatedAligned = direction === "long" ? a.negatedBullish
      : direction === "short" ? a.negatedBearish : 0;
    if (direction === "long" || direction === "short") {
      if (aligned > 0 && opposed === 0 && negatedAligned === 0) score += 2;
      /* Direction-contradicting rationale. The word "反転" alone does not
         lift the cap: a reversal thesis needs its own aligned claims and
         an integration judgement (weighting, timeframe, condition).
         Negated or merely hypothetical aligned claims are not aligned
         evidence at all. */
      if (aligned === 0 &&
          (opposed > 0 || negatedAligned > 0 || a.hypotheticalAligned > 0)) {
        score = Math.min(score, 6);
      } else if (opposed >= aligned && opposed > 0 && !a.integration) {
        score = Math.min(score, 9);
      } else if (opposed > 0 && !a.integration) {
        score = Math.min(score, 11);
      }
      if (negatedAligned > aligned && aligned > 0) score = Math.min(score, 9);
      else if (negatedAligned > 0 && aligned > 0) score = Math.min(score, 11);
      if (a.hypotheticalClaims > a.creditedClaims) score = Math.min(score, 9);
      if (a.negatedNeutral >= 2) score = Math.min(score, 11);
    } else if (direction === "skip") {
      /* Skipping needs uncertainty / waiting logic, including negated
         setup claims ("切り上げは確認できず…なので待つ"). A clear
         one-sided setup described as-is does not justify the skip by
         itself, and negated/hypothetical claims without any waiting
         conclusion stay capped. */
      if (a.uncertain > 0 || a.negatedBullish > 0 || a.negatedBearish > 0 ||
          a.waiting) score += 2;
      else if ((a.bullish > 0) !== (a.bearish > 0)) score = Math.min(score, 8);
      if (!a.waiting &&
          (a.negatedBullish > 0 || a.negatedBearish > 0 ||
           a.hypotheticalClaims > 0) &&
          a.bullish === 0 && a.bearish === 0) {
        score = Math.min(score, 12);
      }
    }
    if (a.subjectMismatches >= 2) score = Math.min(score, 8);
    else if (a.subjectMismatches === 1) score = Math.min(score, 11);
    if (a.categories === 1) score = Math.min(score, 10);
    if (a.enumeration) score = Math.min(score, 8);
    if (a.genericClauses >= 2) score = Math.min(score, 8);
    else if (a.genericClauses === 1) score = Math.min(score, 12);
    if (a.duplicateRatio >= 0.5) score = Math.min(score, 8);
    else if (a.duplicateRatio >= 0.34) score = Math.min(score, 11);
    if (a.placeholder) score = Math.min(score, 8);
    return clamp(score, 0, 20);
  }
  function invalidationScore(text, hasStop, direction) {
    var t = stripInternalPrefix(text);
    var score = hasStop ? 8 : 0;
    if (t.length < 6) return score;
    var clauses = splitClauses(t);
    var nounList = (t.match(/(直近安値|直近高値|支持線|抵抗線|移動平均線|安値|高値)/g) || []).length >= 3;
    var condition = false, specific = false, action = false;
    var wrongDirection = false;
    clauses.forEach(function (clause) {
      var hasLevel = /(直近安値|直近高値|支持|抵抗|移動平均|安値|高値|[0-9０-９]+\s*(円|%|％))/.test(clause);
      var downside = /(割ったら|割れたら|下回ったら|下抜けたら|崩れたら)/.test(clause);
      var upside = /(上回ったら|超えたら|上抜けたら|抜けたら)/.test(clause);
      if ((downside || upside) && clause.length >= 5) {
        condition = true;
        if (hasLevel) specific = true;
        if (direction === "long" && upside && !downside) wrongDirection = true;
        if (direction === "short" && downside && !upside) wrongDirection = true;
      }
      if (/(撤退|損切り|捨てる|見直す|降りる|決済|やめる|待つ|入らない)/.test(clause)) action = true;
    });
    if (condition) score += specific ? 8 : 5;
    if (specific && action) score += 4;
    else if (action && condition) score += 2;
    if (nounList && !specific) score = Math.min(score, hasStop ? 10 : 4);
    if (wrongDirection) score = Math.min(score, hasStop ? 10 : 4);
    if (isPlaceholderCopy(t)) score = Math.min(score, 12);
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
    var rationale = rationaleScore(parts.reason, t.side);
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
      invalidation: invalidationScore(parts.invalidation || parts.reason, t.stopPct > 0, t.side),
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
    var rationale = hasReason ? rationaleScore(parts.reason, "skip")
      : (parts.reason ? 0 : 4);
    /* Fixed risk/sizing credit scales with the written rationale, so a
       keyword list cannot reach badge level on fixed points alone. */
    return {
      rationale: rationale,
      invalidation: hasInvalidation
        ? invalidationScore(parts.invalidation, false, "skip")
        : (parts.invalidation ? 2 : 6),
      riskDesign: rationale >= 12 ? 15 : rationale >= 8 ? 12 : hasReason ? 8 : 10,
      sizing: rationale >= 12 ? 16 : rationale >= 8 ? 13 : hasReason ? 10 : 12,
      discipline: clamp(base, 0, 20)
    };
  }
  function scoreReplay(input) {
    var trades = input.trades || [], skips = input.skips || [];
    var parts = [];
    trades.forEach(function (t) { parts.push({ cats: scoreTrade(t), weight: 2, trade: true }); });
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
    else if (cats.rationale < 12) score = Math.min(score, 74);
    var minTradeRationale = null;
    parts.forEach(function (p) {
      if (p.trade) {
        minTradeRationale = minTradeRationale == null
          ? p.cats.rationale : Math.min(minTradeRationale, p.cats.rationale);
      }
    });
    if (minTradeRationale != null && minTradeRationale < 6) score = Math.min(score, 64);
    else if (minTradeRationale != null && minTradeRationale < 10) score = Math.min(score, 74);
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
        ? Math.round(scored.reduce(function (a, e) { return a + effectiveScore(e); }, 0) / scored.length)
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
    sanitizeOfficialProgressStore: sanitizeOfficialProgressStore,
    effectiveScore: effectiveScore,
    balance: function () { return load().balance; },
    season: function () { return load().season; },
    isOfficialAvailable: isOfficialAvailable,
    recordOfficial: recordOfficial, recordReview: recordReview,
    scoreReplay: scoreReplay, scoreTrade: scoreTrade, scoreSkip: scoreSkip,
    rationaleScore: rationaleScore, invalidationScore: invalidationScore,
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
    try { lessons = Math.min(41, (JSON.parse(localStorage.getItem("ta_v14_done") || "[]") || []).length); } catch (e) {}
    try {
      var days = JSON.parse(localStorage.getItem("ta_v21_study_days") || "[]");
      studyDays = Math.min(3650, Array.isArray(days) ? days.length : Object.keys(days || {}).length);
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
      ? scored.reduce(function (a, e) { return a + effectiveScore(e); }, 0) / scored.length : 0;
    var goodSkip = s.entries.some(function (e) {
      return e.kind === "daily" && e.meta && e.meta.direction === "skip" &&
        (effectiveScore(e) || 0) >= 70;
    }) || s.reviews.some(function (r) {
      var score = r.score || 0;
      if (!r.categories) score = Math.min(score, 49);
      var rationale = r.categories ? r.categories.rationale : null;
      if (isInt(rationale)) {
        if (rationale < 6) score = Math.min(score, 49);
        else if (rationale < 10) score = Math.min(score, 64);
        else if (rationale < 12) score = Math.min(score, 74);
      }
      return (r.skips || 0) >= 1 && !(r.trades || 0) && score >= 75;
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
      /* Every badge is derived from current evidence (ledger, streak,
         lessons, study days), so a stored flag alone never displays a
         badge, and one earned under an older, looser calibration does
         not persist. The stored date is only a first-earned record. */
      return { id: d[0], name: d[1], desc: d[2], unlocked: !!d[3] };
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
