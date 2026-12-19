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


/* --- targeted re-audit: rationale avoidance examples --- */
const avoidanceCases = [
  ["noun + generic adjective list (long)",
    "トレンド強い、移動平均強い、出来高強い、支持強い、抵抗強い、レンジ不明瞭", "long"],
  ["noun + generic adjective list with particles (long)",
    "トレンドが強い、移動平均が強い、出来高が強い、支持が強い、抵抗が弱い、レンジが不明瞭", "long"],
  ["negated bullish claims (long)",
    "安値を切り上げていない、出来高も増えていない、移動平均を上回っていない、支持で止まっていない", "long"],
  ["negated bearish claims (short)",
    "高値を切り下げていない、出来高も増えていない、移動平均を下回っていない、抵抗で止まっていない", "short"],
  ["nonsensical concept-relation pairings",
    "トレンドが増えている、移動平均が反発している、出来高が支持している、抵抗が切り上げている", "long"],
  ["nonsensical pairings variant",
    "出来高が切り上げている、支持が増えている、レンジが反発している、移動平均が支持している", "long"],
  ["contradiction plus the word reversal",
    "下降トレンドで高値を切り下げ、抵抗線で反落して出来高も増えている。反転すると思う", "long"],
  ["contradiction plus reversal variant",
    "下落基調で安値を更新し支持を下抜けている。そろそろ反転しそう", "long"],
  ["both directions without integration",
    "安値を切り上げて出来高も増えている一方で、高値を切り下げて抵抗で反落している", "long"],
  ["both directions listed separately",
    "上昇トレンドで安値を切り上げている。下降トレンドで高値を切り下げている", "long"],
  ["same two claims repeated",
    "安値を切り上げている、出来高が増えている、安値を切り上げている、出来高が増えている、安値を切り上げている、出来高が増えている", "long"],
  ["same two claims repeated with variants",
    "安値を切り上げている、出来高が増えている、安値の切り上げが続いている、出来高の増加が続いている、安値を切り上げている、出来高が増えている", "long"],
];
for (const [name, reason, side] of avoidanceCases) {
  check(`avoidance capped: ${name}`, () => {
    const r = G.scoreReplay({
      trades: [{ ...goodTrade, reason, side, exitType: "tp" }],
      skips: [], realized: 20000,
    });
    assert.ok(r.categories.rationale <= 9, `rationale=${r.categories.rationale}`);
    assert.ok(r.score < 65, `score=${r.score} must stay below good-judgement/badge level`);
  });
}
for (const reason of [
  "トレンド不明瞭、移動平均不明瞭、出来高少ない、支持弱い、抵抗強い、レンジ不明瞭",
  "方向感が不明瞭、出来高が少ない、支持が弱い、抵抗が強い、レンジが不明瞭",
]) {
  check("avoidance capped: noun + generic adjective list (skip)", () => {
    const r = G.scoreReplay({
      trades: [],
      skips: [{
        reason, invalidation: "レンジ上限を上抜けたら入り直しを検討する",
        trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
      }],
      realized: 0,
    });
    assert.ok(r.categories.rationale <= 8, `rationale=${r.categories.rationale}`);
    assert.ok(r.score < 70, `score=${r.score} must not reach the good-skip badge`);
  });
}
check("legitimate contrarian / weighted / negated-skip rationales are not capped low", () => {
  assert.ok(G.rationaleScore(
    "下降トレンドだが支持で反発し安値を切り上げた。日足の支持を重く見る", "long") >= 12);
  assert.ok(G.rationaleScore(
    "安値の切り上げと出来高の増加を重く見る。高値の切り下げは短期の戻り売りと判断する", "long") >= 12);
  const skip = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "安値を切り上げておらず、出来高も増えていないので条件が揃うまで待つ",
      invalidation: "直近高値を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(skip.score >= 65, `negated-setup skip score=${skip.score}`);
});

/* --- targeted re-audit: impossible ledger history --- */
check("review-less score-100 entries cannot earn score badges or full XP", () => {
  store.clear();
  const entries = [
    { id: `daily:${today}`, kind: "daily", challengeId: today, season: 1,
      at: new Date().toISOString(), delta: 0, score: 100, label: "daily",
      meta: { direction: "long" } },
    { id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1,
      at: new Date().toISOString(), delta: 0, score: 100, label: "replay",
      meta: { trades: 1, skips: 0 } },
  ];
  const s = G.sanitizeState({ season: 1, entries, seasons: [], reviews: [], badges: {} });
  assert.equal(s.entries.length, 2);
  assert.ok(s.entries.every((e) => e.score <= 49), JSON.stringify(s.entries.map((e) => e.score)));
  assert.ok(s.xp <= 20, `xp=${s.xp}`);
  localStorage.setItem(G.KEY, JSON.stringify({ season: 1, entries, seasons: [], reviews: [], badges: {} }));
  const badges = sandbox.TAGameRank.badges();
  assert.equal(badges.find((b) => b.id === "score-80").unlocked, false);

  const skipEntry = [{ ...entries[0], meta: { direction: "skip" } }];
  localStorage.setItem(G.KEY, JSON.stringify({ season: 1, entries: skipEntry, seasons: [], reviews: [], badges: {} }));
  assert.equal(sandbox.TAGameRank.badges().find((b) => b.id === "good-skip").unlocked, false);

  const partial = [{ ...entries[0], meta: { direction: "skip",
    review: { score: 100, categories: { rationale: 20 } } } }];
  const sp = G.sanitizeState({ season: 1, entries: partial, seasons: [], reviews: [], badges: {} });
  assert.ok(sp.entries[0].score <= 49, `partial-category score=${sp.entries[0].score}`);
});

check("pre-launch daily history (2020, +3% daily) is adopted as zero", () => {
  const entries = [];
  let bal = 1000000;
  const start = Date.UTC(2020, 0, 1);
  for (let i = 0; i < 2545; i++) {
    const d = new Date(start + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const delta = Math.round(bal * 0.03);
    bal += delta;
    entries.push({ id: `daily:${key}`, kind: "daily", challengeId: key, season: 1,
      at: d.toISOString(), delta, score: 100, label: "daily", meta: { direction: "long" } });
  }
  const s = G.sanitizeState({ season: 1, entries, seasons: [], reviews: [], badges: {} });
  assert.equal(s.entries.length, 0);
  assert.equal(s.balance, 1000000);
  assert.equal(s.xp, 0);
});

check("fabricated near-max daily win streak since launch cannot compound", () => {
  const entries = [];
  let bal = 1000000;
  const startMs = Date.UTC(2026, 11, 19);
  const todayMs = Date.parse(today + "T00:00:00Z");
  for (let ms = startMs; ms <= todayMs; ms += 86400000) {
    const key = new Date(ms).toISOString().slice(0, 10);
    const delta = Math.round(bal * 0.03);
    bal += delta;
    entries.push({ id: `daily:${key}`, kind: "daily", challengeId: key, season: 1,
      at: new Date(ms).toISOString(), delta, score: 100, label: "daily",
      meta: { direction: "long", r: 3,
        review: { score: 100, categories: { rationale: 20, invalidation: 20, riskDesign: 20, sizing: 20, discipline: 20 } } } });
  }
  const s = G.sanitizeState({ season: 1, entries, seasons: [], reviews: [], badges: {} });
  assert.ok(s.balance < 1300000, `balance=${s.balance} after ${entries.length} fabricated max wins`);
  assert.ok(s.xp <= 20 * entries.length, `xp=${s.xp}`);
});

check("daily entries with inconsistent recording timestamps are dropped", () => {
  const base = { id: `daily:${today}`, kind: "daily", challengeId: today, season: 1,
    delta: 0, score: 80, label: "daily", meta: { direction: "long" } };
  for (const at of ["2020-01-01T00:00:00.000Z",
                    new Date(Date.now() + 10 * 86400000).toISOString()]) {
    const s = G.sanitizeState({ season: 1, entries: [{ ...base, at }], seasons: [], reviews: [], badges: {} });
    assert.equal(s.entries.length, 0, `at=${at}`);
  }
});

check("fabricated season restart history does not unlock later seasons", () => {
  const s = G.sanitizeState({
    season: 2,
    entries: [{ id: "replay:trend:s2", kind: "replay", challengeId: "trend", season: 2,
      at: new Date().toISOString(), delta: 500000, score: 100, label: "replay", meta: {} }],
    seasons: [{ season: 1, finalBalance: 400000, entries: 1,
      reflection: "損切りを遠ざけて損失を広げた。次はリスクを資金の1%以内にする",
      endedAt: new Date().toISOString() }],
    reviews: [], badges: {},
  });
  assert.equal(s.season, 1);
  assert.equal(s.entries.length, 0);
  assert.equal(s.balance, 1000000);
});

check("genuine season restart history is retained", () => {
  const review = { score: 80, categories: { rationale: 16, invalidation: 16, riskDesign: 16, sizing: 16, discipline: 16 } };
  const s = G.sanitizeState({
    season: 2,
    entries: [
      { id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1,
        at: new Date().toISOString(), delta: -600000, score: 80, label: "replay",
        meta: { review } },
      { id: "replay:range:s2", kind: "replay", challengeId: "range", season: 2,
        at: new Date().toISOString(), delta: 10000, score: 80, label: "replay",
        meta: { review } },
    ],
    seasons: [{ season: 1, finalBalance: 400000, entries: 1,
      reflection: "損切りを遠ざけて損失を広げた。次はリスクを資金の1%以内にする",
      endedAt: new Date().toISOString() }],
    reviews: [], badges: {},
  });
  assert.equal(s.season, 2);
  assert.equal(s.entries.length, 2);
  assert.equal(s.balance, 1010000);
});

check("stored badge flags alone never display badges", () => {
  store.clear();
  const badges = {};
  for (const id of ["first-official", "official-3", "score-80", "good-skip",
                    "daily-3", "daily-7", "study-7", "lesson-10", "lesson-41"]) {
    badges[id] = new Date().toISOString();
  }
  localStorage.setItem(G.KEY, JSON.stringify(
    { season: 1, entries: [], seasons: [], reviews: [], badges }));
  assert.ok(sandbox.TAGameRank.badges().every((b) => !b.unlocked));
});

check("review without categories cannot earn the good-skip badge", () => {
  store.clear();
  localStorage.setItem(G.KEY, JSON.stringify({
    season: 1, entries: [], seasons: [], badges: {},
    reviews: [{ runId: "run-x", at: new Date().toISOString(), scenario: "trend",
      official: false, score: 100, categories: null, realized: 0, trades: 0, skips: 3 }],
  }));
  assert.equal(sandbox.TAGameRank.badges().find((b) => b.id === "good-skip").unlocked, false);
});

check("gigantic consistent start cash and future updatedAt become stale", () => {
  const big = activeProgress({ startCash: 90000000, ledgerBalanceAtStart: 90000000,
    cash: 90000000, equity: [90000000] });
  assert.equal(
    G.sanitizeOfficialProgressStore(progressStore(big)).challenges["1:trend"].status, "stale");
  const future = activeProgress({
    updatedAt: new Date(Date.now() + 10 * 86400000).toISOString() });
  assert.equal(
    G.sanitizeOfficialProgressStore(progressStore(future)).challenges["1:trend"].status, "stale");
});


/* --- targeted re-confirmation: transformed avoidance examples --- */
const avoidance2Cases = [
  ["negated paraphrase (long)",
    "安値を切り上げたとは言えない、出来高が増えたわけではない、移動平均を上回ったとは言い難い", "long"],
  ["negated paraphrase 2 (long)",
    "安値の切り上げは確認できない、出来高の増加は見られない、移動平均の上回りは未確認である", "long"],
  ["negated paraphrase (short)",
    "高値を切り下げたとは言えない、出来高が増えたわけではない、移動平均を下回ったとは言い難い", "short"],
  ["negated paraphrase 2 (short)",
    "高値の切り下げは確認できない、出来高の増加は見られない、移動平均の下回りは未確認である", "short"],
  ["subject swap (long)",
    "出来高は安値を切り上げている。支持線は出来高が増えている。抵抗線は移動平均を上回っている。レンジは価格が反発している", "long"],
  ["subject swap with ga (long)",
    "出来高が安値を切り上げている。支持線が出来高が増えている。抵抗線が移動平均を上回っている。レンジが価格が反発している", "long"],
  ["hypothetical reba (long)",
    "安値を切り上げれば、出来高が増えれば、移動平均を上回れば買いたい", "long"],
  ["hypothetical tara (long)",
    "安値を切り上げたら、出来高が増えたら、移動平均を上回ったら買いたい", "long"],
  ["hypothetical baai (long)",
    "安値を切り上げた場合、出来高が増えた場合、移動平均を上回った場合に買いたい", "long"],
  ["both directions plus timeframe word only",
    "日足。安値を切り上げて出来高も増えている一方で、高値を切り下げて抵抗で反落している", "long"],
  ["both directions plus sougou word only",
    "総合すると、安値を切り上げて出来高も増えている一方で、高値を切り下げて抵抗で反落している", "long"],
];
for (const [name, reason, side] of avoidance2Cases) {
  check(`avoidance capped: ${name}`, () => {
    const r = G.scoreReplay({
      trades: [{ ...goodTrade, reason, side, exitType: "tp" }],
      skips: [], realized: 20000,
    });
    assert.ok(r.categories.rationale <= 9, `rationale=${r.categories.rationale}`);
    assert.ok(r.score < 65, `score=${r.score} must stay below good-judgement/badge level`);
  });
}
/* Modality: uncertain / conjectured / future-condition claims are not
   established evidence, in any common paraphrase. */
const avoidance3Cases = [
  ["epistemic towa-kagiranai (long)",
    "安値を切り上げているとは限らない、出来高が増えているとは限らない、移動平均を上回っているとは限らない", "long"],
  ["epistemic nodewa-naika (long)",
    "安値を切り上げているのではないか、出来高が増えているのではないか、移動平均を上回っているのではないか", "long"],
  ["future shite-kara (long)",
    "安値を切り上げてから、出来高が増えてから、移動平均を上回ってから買う", "long"],
  ["epistemic towa-kagiranai (short)",
    "高値を切り下げているとは限らない、出来高が増えているとは限らない、移動平均を下回っているとは限らない", "short"],
  ["future shite-kara (short)",
    "高値を切り下げてから、出来高が増えてから、移動平均を下回ってから売る", "short"],
  ["epistemic kamoshirenai (long)",
    "安値を切り上げているかもしれない、出来高が増えているかもしれない、移動平均を上回っているかもしれない", "long"],
  ["epistemic darou / kadouka / question (long)",
    "安値を切り上げているだろう、出来高が増えているかどうか、移動平均を上回っている？", "long"],
  ["epistemic sentence-final scope (long)",
    "安値を切り上げ出来高も増え移動平均を上回っているかもしれない", "long"],
  ["future sentence-final scope (long)",
    "安値を切り上げ出来高も増えてから買う", "long"],
  ["epistemic prefix adverb (long)",
    "おそらく安値を切り上げ出来高も増え移動平均を上回っている", "long"],
  ["future ta-ato-de (long)",
    "安値を切り上げた後で、出来高が増えた後で、移動平均を上回った後で買う", "long"],
  ["both directions plus bare conclusion only",
    "結論は買い。安値を切り上げて出来高も増えている一方で、高値を切り下げて抵抗で反落している", "long"],
  ["both directions plus bare conclusion only (short)",
    "結論は売り。高値を切り下げて出来高も増えている一方で、安値を切り上げて支持で反発している", "short"],
];
for (const [name, reason, side] of avoidance3Cases) {
  check(`avoidance capped: ${name}`, () => {
    const r = G.scoreReplay({
      trades: [{ ...goodTrade, reason, side, exitType: "tp" }],
      skips: [], realized: 20000,
    });
    assert.ok(r.categories.rationale <= 9, `rationale=${r.categories.rationale}`);
    assert.ok(r.score <= 64, `score=${r.score} must stay at or below 64`);
  });
}
check("epistemic claims without a waiting conclusion cannot earn good-skip", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "安値を切り上げているとは限らない、出来高が増えているとは限らない、移動平均を上回っているとは限らない",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(r.score < 70, `score=${r.score}`);
});
check("uncertainty plus waiting is a legitimate skip rationale", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "安値を切り上げているとは限らない、出来高が増えているとは限らない、移動平均を上回っているとは限らないので待つ",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(r.score >= 70, `score=${r.score}`);
});
check("avoidance capped: subject swap (skip)", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "出来高は安値を切り上げている。支持線は出来高が増えている。抵抗線は移動平均を上回っている。レンジは価格が反発している",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(r.categories.rationale <= 8, `rationale=${r.categories.rationale}`);
  assert.ok(r.score < 70, `score=${r.score} must not reach the good-skip badge`);
});
check("negated claims without a waiting conclusion cannot earn good-skip", () => {
  const r = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "安値の切り上げは確認できず、出来高の増加も見られず、移動平均の上回りも未確認である",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(r.score < 70, `score=${r.score}`);
});
check("legitimate negated skip / weighting / conclusion are not capped low", () => {
  const skip = G.scoreReplay({
    trades: [],
    skips: [{
      reason: "安値の切り上げは確認できず、出来高の増加も見られず、移動平均の上回りも未確認なので待つ",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  });
  assert.ok(skip.categories.rationale >= 12, `rationale=${skip.categories.rationale}`);
  assert.ok(skip.score >= 70, `negated-setup skip score=${skip.score}`);
  assert.ok(G.rationaleScore(
    "日足を優先する。安値を切り上げて出来高も増えている一方で、高値を切り下げて抵抗で反落している",
    "long") >= 12);
  assert.ok(G.rationaleScore(
    "結論は買い。理由は安値の切り上げと出来高の増加を重く見るため。高値を切り下げて抵抗で反落している",
    "long") >= 12);
  assert.ok(G.rationaleScore(
    "上昇トレンドの中で押し目から安値を切り上げ、出来高も増えている",
    "long") >= 12);
  assert.ok(G.rationaleScore(
    "下降トレンドの中で戻りから高値を切り下げ、出来高も増えている",
    "short") >= 12);
  assert.ok(G.rationaleScore(
    "支持を割っておらず安値を切り上げ、出来高も増えている", "long") >= 12);
});
check("transformed avoidance scores cannot earn calm-judgement or good-skip badges", () => {
  store.clear();
  const reviewOf = (r) => ({
    score: r.score, categories: r.categories, quadrant: r.quadrant,
    weakest: r.weakest, weakestLabel: r.weakestLabel,
    trades: r.trades, skips: r.skips, realized: r.realized,
  });
  const tradeReview = reviewOf(G.scoreReplay({
    trades: [{ ...goodTrade, exitType: "tp",
      reason: "出来高は安値を切り上げている。支持線は出来高が増えている。抵抗線は移動平均を上回っている。レンジは価格が反発している" }],
    skips: [], realized: 20000,
  }));
  const entries = [
    { id: `daily:${today}`, kind: "daily", challengeId: today, season: 1,
      at: new Date().toISOString(), delta: 0, score: tradeReview.score,
      label: "daily", meta: { direction: "long", review: tradeReview } },
    { id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1,
      at: new Date().toISOString(), delta: 0, score: tradeReview.score,
      label: "replay", meta: { trades: 1, skips: 0, review: tradeReview } },
  ];
  localStorage.setItem(G.KEY, JSON.stringify(
    { season: 1, entries, seasons: [], reviews: [], badges: {} }));
  assert.equal(sandbox.TAGameRank.badges().find((b) => b.id === "score-80").unlocked, false);

  const skipReview = reviewOf(G.scoreReplay({
    trades: [],
    skips: [{
      reason: "出来高は安値を切り上げている。支持線は出来高が増えている。抵抗線は移動平均を上回っている。レンジは価格が反発している",
      invalidation: "レンジ上限を上抜けたら入り直しを検討する",
      trendPct: 0.5, lastMovePct: 1, volumeRatio: 0.6,
    }],
    realized: 0,
  }));
  const skipEntry = [{ ...entries[0], score: skipReview.score,
    meta: { direction: "skip", review: skipReview } }];
  localStorage.setItem(G.KEY, JSON.stringify(
    { season: 1, entries: skipEntry, seasons: [], reviews: [], badges: {} }));
  assert.equal(sandbox.TAGameRank.badges().find((b) => b.id === "good-skip").unlocked, false);
});

/* --- targeted re-confirmation: season chronology / future / start cash --- */
const seasonReview = { score: 80, categories: { rationale: 16, invalidation: 16, riskDesign: 16, sizing: 16, discipline: 16 } };
function seasonState(s1At, endedAt, s2At) {
  return G.sanitizeState({
    season: 2,
    entries: [
      { id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1,
        at: s1At, delta: -600000, score: 80, label: "replay", meta: { review: seasonReview } },
      { id: "replay:range:s2", kind: "replay", challengeId: "range", season: 2,
        at: s2At, delta: 10000, score: 80, label: "replay", meta: { review: seasonReview } },
    ],
    seasons: [{ season: 1, finalBalance: 400000, entries: 1,
      reflection: "損切りを遠ざけて損失を広げた。次はリスクを資金の1%以内にする",
      endedAt }],
    reviews: [], badges: {},
  });
}
check("season chronology contradictions are not adopted", () => {
  const t0 = "2026-12-19T00:00:00.000Z";
  const t1 = "2026-12-19T00:30:00.000Z";
  const t3 = "2026-12-19T03:00:00.000Z";
  const t4 = "2026-12-19T04:00:00.000Z";
  const s2BeforeEnd = seasonState(t0, t3, t1);
  assert.equal(s2BeforeEnd.season, 1);
  assert.equal(s2BeforeEnd.entries.length, 1);
  assert.equal(s2BeforeEnd.balance, 400000);
  const endBeforeS1 = seasonState(t3, t0, t4);
  assert.equal(endBeforeS1.season, 1);
  assert.equal(endBeforeS1.entries.length, 1);
  assert.equal(endBeforeS1.balance, 400000);
  const genuine = seasonState(t0, t3, t4);
  assert.equal(genuine.season, 2);
  assert.equal(genuine.entries.length, 2);
  assert.equal(genuine.balance, 1010000);
});
check("far-future timestamps are dropped, small clock skew is tolerated", () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const skew = new Date(Date.now() + 30 * 60000).toISOString();
  const daily = (at) => ({ season: 1, seasons: [], reviews: [], badges: {},
    entries: [{ id: `daily:${today}`, kind: "daily", challengeId: today, season: 1,
      at, delta: 0, score: 80, label: "daily", meta: { direction: "skip" } }] });
  assert.equal(G.sanitizeState(daily(future)).entries.length, 0);
  assert.equal(G.sanitizeState(daily(skew)).entries.length, 1);
  const replayFuture = G.sanitizeState({ season: 1, seasons: [], reviews: [], badges: {},
    entries: [{ id: "replay:trend:s1", kind: "replay", challengeId: "trend", season: 1,
      at: future, delta: 0, score: 80, label: "replay", meta: {} }] });
  assert.equal(replayFuture.entries.length, 0);
  const reviewFuture = G.sanitizeState({ season: 1, entries: [], seasons: [], badges: {},
    reviews: [{ runId: "run-future", at: future, scenario: "trend", official: false,
      score: 80, categories: seasonReview.categories, realized: 0, trades: 1, skips: 0 }] });
  assert.equal(reviewFuture.reviews.length, 0);
  const progressFuture = activeProgress({ updatedAt: future });
  assert.equal(
    G.sanitizeOfficialProgressStore(progressStore(progressFuture)).challenges["1:trend"].status,
    "stale");
  const progressSkew = activeProgress({ updatedAt: skew });
  assert.equal(
    G.sanitizeOfficialProgressStore(progressStore(progressSkew)).challenges["1:trend"].status,
    "active");
});
check("official start cash is bounded by prior entries and season", () => {
  const withCash = (cash, entriesAtStart) => activeProgress({
    startCash: cash, ledgerBalanceAtStart: cash,
    ledgerEntriesAtStart: entriesAtStart, cash, equity: [cash],
  });
  const status = (p, key = "1:trend") =>
    G.sanitizeOfficialProgressStore(progressStore(p)).challenges[key].status;
  assert.equal(status(withCash(1000001, 0)), "stale");
  assert.equal(status(withCash(1000000, 0)), "active");
  assert.equal(status(withCash(2100000, 1)), "stale");
  assert.equal(status(withCash(2000000, 1)), "active");
  assert.equal(status(withCash(5000000, 3)), "stale");
  assert.equal(status(withCash(4100000, 3)), "active");
  const season2 = { ...withCash(2000000, 1), season: 2 };
  assert.equal(
    G.sanitizeOfficialProgressStore(
      { version: 1, challenges: { "2:trend": season2 }, last: "2:trend" })
      .challenges["2:trend"].status,
    "stale");
});

console.log(`\n${passed} game regression checks passed`);
