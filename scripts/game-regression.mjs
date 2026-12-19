// Regression tests for the game layer (judgement scoring, official ledger,
// official replay progress). Run: node scripts/game-regression.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const documentStub = {
  readyState: "loading",
  addEventListener() {},
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ style: {}, dataset: {}, addEventListener() {} }),
  body: { appendChild() {} },
};
const sandbox = {
  console, Intl, Date, Math, JSON, Number, String, Array, Object,
  localStorage, document: documentStub, navigator: {},
  location: { hash: "" }, setTimeout, clearTimeout,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.addEventListener = () => {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(new URL("../assets/js/game-plus.js", import.meta.url), "utf8"), sandbox);
const G = sandbox.TAGame;
assert.ok(G, "TAGame is exposed");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok -", name);
}
const goodTrade = {
  reason: "上昇トレンドの中で押し目から安値を切り上げ、出来高も増えている",
  invalidation: "直近安値を割ったら撤退する",
  stopPct: 3, tpPct: 6, riskPct: 1, positionPct: 33, side: "long",
  context: { trendPct: 2, lastMovePct: 1 }, exitType: "stop", holdingBars: 5,
  warningsIgnored: 0,
};
const keywordReason = "トレンド、移動平均、押し目、支持、抵抗、レンジ、出来高、直近安値";

check("keyword list cannot reach badge level (daily buy)", () => {
  const r = G.scoreReplay({
    trades: [{ ...goodTrade, reason: keywordReason, exitType: "tp" }],
    skips: [], realized: 20000,
  });
  assert.ok(r.categories.rationale <= 5, `rationale=${r.categories.rationale}`);
  assert.ok(r.score < 65, `score=${r.score}`);
});

check("keyword list cannot earn the good-skip badge (daily skip)", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: keywordReason, invalidation: "直近安値を割ったら撤退する",
      trendPct: 0, lastMovePct: 4, volumeRatio: 0.5,
    }],
    realized: 0,
  });
  assert.ok(r.score < 70, `score=${r.score}`);
});

check("copied placeholder is capped", () => {
  const r = G.scoreReplay({
    trades: [{
      ...goodTrade,
      reason: "押し目で安値切り上げ、出来高も増加",
      invalidation: "直近安値を割ったら見立てを捨てる",
      exitType: "tp",
    }],
    skips: [], realized: 20000,
  });
  assert.ok(r.categories.rationale <= 8, `rationale=${r.categories.rationale}`);
  assert.ok(r.score < 80, `score=${r.score}`);
});

check("repeated single claim is capped", () => {
  const score = G.rationaleScore(
    "安値を切り上げている、安値を切り上げている、安値を切り上げている", "long");
  assert.ok(score <= 8, `rationale=${score}`);
});

check("noun list with one generic predicate is capped", () => {
  const score = G.rationaleScore(keywordReason + "を確認した", "long");
  assert.ok(score <= 8, `rationale=${score}`);
});

check("direction-contradicting rationale is capped", () => {
  const score = G.rationaleScore(
    "下降トレンドで高値を切り下げ、抵抗線で反落して出来高も増えている", "long");
  assert.ok(score <= 6, `rationale=${score}`);
});

check("good process with a loss still scores high", () => {
  const r = G.scoreReplay({ trades: [goodTrade], skips: [], realized: -10000 });
  assert.ok(r.score >= 80, `score=${r.score}`);
  assert.match(r.quadrant, /良い判断・悪い結果/);
});

check("bad process with a win still scores low", () => {
  const r = G.scoreReplay({
    trades: [{
      reason: "上がりそうだから買う", invalidation: "", stopPct: 0, tpPct: 0,
      riskPct: 20, positionPct: 100, side: "long",
      context: { trendPct: 0, lastMovePct: 0 }, exitType: "manual",
      holdingBars: 1, warningsIgnored: 2,
    }],
    skips: [], realized: 50000,
  });
  assert.ok(r.score < 50, `score=${r.score}`);
  assert.match(r.quadrant, /悪い判断・良い結果/);
});

check("blank and short rationales score low", () => {
  assert.equal(G.rationaleScore("", "long"), 0);
  assert.equal(G.rationaleScore("買う", "long"), 0);
  const r = G.scoreReplay({
    trades: [], skips: [{ reason: "", invalidation: "", trendPct: 0, lastMovePct: 0, volumeRatio: 1 }],
    realized: 0,
  });
  assert.ok(r.score < 70, `score=${r.score}`);
});

check("well-reasoned skip scores high", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "方向感がなくレンジの上限と下限の間で推移し、出来高も減っているため条件が揃うまで待つ",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(r.score >= 70, `score=${r.score}`);
});

const today = sandbox.TAGameDaily.todayKey(0);
function dailyEntry(delta, score = 80) {
  return {
    id: `daily:${today}`, kind: "daily", challengeId: today, season: 1,
    at: new Date().toISOString(), delta, score, label: "daily",
    meta: { direction: "long" },
  };
}

check("ledger drops invented replay IDs, season 999 and +100M entries", () => {
  const s = G.sanitizeState({
    season: 999,
    entries: [
      { id: "replay:fake:s1", kind: "replay", challengeId: "fake", season: 1, delta: 1000, score: 80, at: new Date().toISOString() },
      { id: "replay:trend:s999", kind: "replay", challengeId: "trend", season: 999, delta: 1000, score: 80, at: new Date().toISOString() },
      { id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1, delta: 100000000, score: 80, at: new Date().toISOString() },
      dailyEntry(100000000),
    ],
    seasons: [], reviews: [], badges: {},
  });
  assert.equal(s.season, 1);
  assert.equal(s.entries.length, 0);
  assert.equal(s.balance, 1000000);
});

check("ledger keeps a realistic daily entry and dedupes on merge", () => {
  const restored = { season: 1, entries: [dailyEntry(30000)], seasons: [], reviews: [], badges: {} };
  const fresh = G.mergeLedgerState(null, restored);
  assert.equal(fresh.entries.length, 1);
  assert.equal(fresh.balance, 1030000);
  const merged = G.mergeLedgerState(fresh, restored);
  assert.equal(merged.entries.length, 1);
  assert.equal(merged.balance, 1030000);
  const rollback = G.mergeLedgerState(fresh, { season: 1, entries: [], seasons: [], reviews: [], badges: {} });
  assert.equal(rollback.entries.length, 1, "old backup must not roll back the ledger");
});

function activeProgress(overrides = {}) {
  return {
    status: "active", challengeId: "trend", season: 1,
    startCash: 1000000, ledgerBalanceAtStart: 1000000, ledgerEntriesAtStart: 0,
    runId: "replay-trend-test", index: 9, cash: 1000000, realized: 0,
    position: null, trades: [], skips: [], logs: [], equity: [1000000],
    pendingWarning: null, updatedAt: new Date().toISOString(),
    ...overrides,
  };
}
function progressStore(entry) {
  return { version: 1, challenges: { "1:trend": entry }, last: "1:trend" };
}

check("valid active progress is retained", () => {
  const s = G.sanitizeOfficialProgressStore(progressStore(activeProgress()));
  assert.equal(s.challenges["1:trend"].status, "active");
});

check("abnormal progress example 1 becomes stale without cash fields", () => {
  const bad = activeProgress({
    index: 20.5, startCash: 1, ledgerBalanceAtStart: 1, cash: 100000000,
    trades: [null], skips: [null],
    position: { side: "long", qty: 999999, entry: 1000, stop: "900", tp: 1100, reason: "test reason" },
    equity: [1],
  });
  const s = G.sanitizeOfficialProgressStore(progressStore(bad));
  const entry = s.challenges["1:trend"];
  assert.equal(entry.status, "stale");
  assert.equal(entry.cash, undefined);
  assert.equal(entry.position, undefined);
});

check("abnormal progress example 2 becomes stale", () => {
  const bad = activeProgress({
    index: 46, startCash: 1, ledgerBalanceAtStart: 1, cash: 100000000,
    realized: 99999999, equity: Array.from({ length: 38 }, () => 100000000),
    skips: [{ index: 45, reason: "方向感がなく待つ", holding: false, trendPct: 0, lastMovePct: 0, volumeRatio: 1 }],
  });
  const s = G.sanitizeOfficialProgressStore(progressStore(bad));
  assert.equal(s.challenges["1:trend"].status, "stale");
});

check("terminal progress wins over active on merge (both directions)", () => {
  const abandoned = { status: "abandoned", challengeId: "trend", season: 1, runId: "r1", updatedAt: new Date().toISOString() };
  const a = G.mergeOfficialProgress(progressStore(abandoned), progressStore(activeProgress()));
  assert.equal(a.challenges["1:trend"].status, "abandoned");
  const b = G.mergeOfficialProgress(progressStore(activeProgress()), progressStore(abandoned));
  assert.equal(b.challenges["1:trend"].status, "abandoned");
});

check("recordOfficial refuses terminal or mismatched-run progress", () => {
  store.clear();
  localStorage.setItem(G.PROGRESS_KEY, JSON.stringify(progressStore({
    status: "abandoned", challengeId: "trend", season: 1, runId: "r1",
    updatedAt: new Date().toISOString(),
  })));
  let r = G.recordOfficial({
    kind: "replay", challengeId: "trend", delta: 10000, score: 80,
    expectedSeason: 1, expectedBalance: 1000000, expectedRunId: "r1",
  });
  assert.equal(r.recorded, false);
  assert.equal(G.balance(), 1000000);

  localStorage.setItem(G.PROGRESS_KEY, JSON.stringify(progressStore(activeProgress())));
  r = G.recordOfficial({
    kind: "replay", challengeId: "trend", delta: 10000, score: 80,
    expectedSeason: 1, expectedBalance: 1000000, expectedRunId: "other-run",
  });
  assert.equal(r.recorded, false);
  assert.equal(G.balance(), 1000000);

  r = G.recordOfficial({
    kind: "replay", challengeId: "trend", delta: 10000, score: 80,
    expectedSeason: 1, expectedBalance: 1000000, expectedRunId: "replay-trend-test",
    meta: { review: { score: 80, categories: { rationale: 16, invalidation: 16, riskDesign: 16, sizing: 16, discipline: 16 } } },
  });
  assert.equal(r.recorded, true);
  assert.equal(G.balance(), 1010000);
  const dup = G.recordOfficial({
    kind: "replay", challengeId: "trend", delta: 10000, score: 80,
    expectedSeason: 1, expectedBalance: 1010000, expectedRunId: "replay-trend-test",
  });
  assert.equal(dup.recorded, false);
  assert.equal(G.balance(), 1010000);
});

check("ledger drops future daily and season without restart history", () => {
  const tomorrow = sandbox.TAGameDaily.todayKey(1);
  const s = G.sanitizeState({
    season: 2,
    entries: [
      { id: `daily:${tomorrow}`, kind: "daily", challengeId: tomorrow, season: 1, delta: 1000, score: 80, at: new Date().toISOString() },
      { id: "replay:range:s2", kind: "replay", challengeId: "range", season: 2, delta: 1000, score: 80, at: new Date().toISOString() },
    ],
    seasons: [], reviews: [], badges: {},
  });
  assert.equal(s.season, 1);
  assert.equal(s.entries.length, 0);
});

check("keyword-level scores cannot average into the calm-judgement badge", () => {
  store.clear();
  const yesterday = sandbox.TAGameDaily.todayKey(-1);
  const mk = (date) => ({
    id: `daily:${date}`, kind: "daily", challengeId: date, season: 1,
    at: new Date().toISOString(), delta: 0, score: 49, label: "daily",
    meta: { direction: "skip", review: { score: 49, categories: { rationale: 4, invalidation: 12, riskDesign: 8, sizing: 10, discipline: 15 } } },
  });
  localStorage.setItem(G.KEY, JSON.stringify({
    season: 1, entries: [mk(yesterday), mk(today)], seasons: [], reviews: [], badges: {},
  }));
  const badges = sandbox.TAGameRank.badges();
  assert.equal(badges.find((b) => b.id === "score-80").unlocked, false);
  assert.equal(badges.find((b) => b.id === "good-skip").unlocked, false);
});

check("string-typed progress fields become stale", () => {
  const bad = activeProgress({ cash: "1000000", equity: ["1000000"] });
  const s = G.sanitizeOfficialProgressStore(progressStore(bad));
  assert.equal(s.challenges["1:trend"].status, "stale");
});

console.log(`\n${passed} game regression checks passed`);
