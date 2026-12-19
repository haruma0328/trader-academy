/* TRADER ACADEMY interactive-plus (2026-12-19)
   1) Route guard: keep hash history and visible screen in sync so browser
      back/forward and in-app back buttons never leave a blank screen.
   2) Discovery: home quick actions + today's question.
   3) Lesson mini-quiz + glossary chips at the end of every lesson.
   4) Glossary index (gojuon / alphabet rows + category filter).
   5) Simulator extras: fictional scenarios, position-size helper,
   6) CSV import replay (user-supplied OHLCV, parsed locally),
   7) Cross-search + bookmarks + recent screens.
      buy-and-hold benchmark comparison, journal CSV export.
   No external dependencies; works from file:// . All data is fictional. */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function allViews() { return Array.prototype.slice.call(document.querySelectorAll(".view")); }
  function isView(id) { var el = $(id); return !!(el && el.classList.contains("view")); }
  function advancedLabIds() {
    var cat = window.TA_ANALYSIS_LAB_CATALOG || [];
    var ids = [];
    cat.forEach(function (m) { (m.labs || []).forEach(function (l) { ids.push(l[0]); }); });
    return ids;
  }

  /* ---------- back bar (same look as home-menu-builder) ---------- */
  function ensureBackbar(view) {
    if (!view || view.id === "course") return;
    if (view.querySelector(":scope > .ta-v8-backbar")) return;
    var bar = document.createElement("div");
    bar.className = "ta-v8-backbar";
    var back = document.createElement("button");
    back.type = "button";
    back.textContent = "← メインメニューへ戻る";
    back.addEventListener("click", function () {
      if (window.TANavigation) window.TANavigation.restoreHome();
      else location.hash = "#home";
    });
    var note = document.createElement("span");
    note.textContent = "ブラウザの「戻る」でも前の画面に戻れます。";
    bar.appendChild(back);
    bar.appendChild(note);
    view.insertBefore(bar, view.firstChild);
  }

  /* ---------- screen states ---------- */
  function showHomeState() {
    document.body.classList.remove("ta-route-mode", "ta-module-mode", "ta-v9-area-page");
    allViews().forEach(function (v) { v.classList.add("hidden"); });
    var landing = $("taStageLanding"); if (landing) landing.style.display = "none";
    var header = $("taRouteHeader"); if (header) header.style.display = "none";
    var catalog = $("taHomeCatalog");
    if (catalog) { catalog.style.display = "block"; catalog.removeAttribute("hidden"); }
    var hub = $("taAreaHubV9"), detail = $("taAreaDetailV9");
    if (hub) hub.hidden = false;
    if (detail) detail.hidden = true;
    if (catalog) {
      var grid = catalog.querySelector(".ta-area-grid");
      if (grid) grid.classList.remove("ta-v9-detail");
    }
    document.querySelectorAll(".ta-lab-route-header,.ta-lab-route-footer,.ta-route-footer")
      .forEach(function (el) { el.remove(); });
  }

  function showViewState(id) {
    var view = $(id);
    if (!view) { showHomeState(); return; }
    document.body.classList.remove("ta-route-mode", "ta-v9-area-page");
    document.body.classList.add("ta-module-mode");
    allViews().forEach(function (v) { v.classList.toggle("hidden", v.id !== id); });
    ensureBackbar(view);
  }

  function showCourseState() {
    document.body.classList.remove("ta-module-mode", "ta-v9-area-page");
    document.body.classList.add("ta-route-mode");
    allViews().forEach(function (v) { v.classList.toggle("hidden", v.id !== "course"); });
  }

  function showAreaState(route) {
    /* Hub area page (#area/curriculum|lab|support): home chrome with the
       chosen area expanded. home-hierarchical owns the DOM toggling. */
    document.querySelectorAll(".view").forEach(function (v) { v.classList.add("hidden"); });
    var landing = $("taStageLanding"); if (landing) landing.style.display = "none";
    var header = $("taRouteHeader"); if (header) header.style.display = "none";
    var catalog = $("taHomeCatalog");
    if (catalog) { catalog.style.display = "block"; catalog.removeAttribute("hidden"); }
    document.body.classList.remove("ta-route-mode", "ta-module-mode");
    document.querySelectorAll(".ta-lab-route-header,.ta-lab-route-footer,.ta-route-footer")
      .forEach(function (el) { el.remove(); });
    if (typeof window.taShowArea === "function") window.taShowArea(route);
  }
  function goHomeFallback() {
    try { history.replaceState(null, "", "#home"); } catch (e) {}
    showHomeState();
  }
  function isValidStage(n) {
    var num = Number(n);
    if (num >= 1 && num <= 10) {
      var items = window.TA_CURRICULUM_LESSON_CATALOG || [];
      return items.some(function (x) { return x.stage === n; });
    }
    if (num >= 11 && num <= 15) {
      var mods = window.TA_ANALYSIS_LAB_CATALOG || [];
      return mods.some(function (x) { return x.id === n; });
    }
    return false;
  }
  function isValidLesson(stage, num) {
    var items = window.TA_CURRICULUM_LESSON_CATALOG || [];
    var item = items.find(function (x) { return x.stage === stage && x.num === num; });
    return !!(item && $(item.target));
  }

  /* ---------- reconcile hash -> screen (runs after other routers) ---------- */
  function reconcile() {
    var hash = location.hash || "";
    var m;
    if (hash === "" || hash === "#home") {
      if (hash === "") { try { history.replaceState(null, "", "#home"); } catch (e) {} }
      showHomeState();
      return;
    }
    m = hash.match(/^#area\/(curriculum|lab|support)$/);
    if (m) { showAreaState(m[1]); return; }
    if (/^#area\//.test(hash)) { goHomeFallback(); return; }
    m = hash.match(/^#view\/([A-Za-z0-9_-]+)$/);
    if (m) {
      if (isView(m[1]) && m[1] !== "course") {
        showViewState(m[1]);
        recordRecent("view:" + m[1], viewTitle(m[1]), hash);
        return;
      }
      try { history.replaceState(null, "", "#home"); } catch (e) {}
      showHomeState();
      return;
    }
    m = hash.match(/^#lab\/([A-Za-z0-9_-]+)$/);
    if (m) {
      if (advancedLabIds().indexOf(m[1]) >= 0 && isView(m[1])) {
        document.body.classList.remove("ta-module-mode", "ta-v9-area-page");
        document.body.classList.add("ta-route-mode");
        allViews().forEach(function (v) { v.classList.toggle("hidden", v.id !== m[1] && v.id !== "course"); });
        var landingEl = $("taStageLanding");
        if (landingEl) landingEl.style.display = "none";
        document.querySelectorAll("#course article.lesson").forEach(function (a) {
          a.classList.remove("active");
          a.style.display = "none";
        });
        recordRecent("view:" + m[1], viewTitle(m[1]), hash);
        return;
      }
      if (isView(m[1]) && m[1] !== "course") {
        try { history.replaceState(null, "", "#view/" + m[1]); } catch (e) {}
        showViewState(m[1]);
        return;
      }
      try { history.replaceState(null, "", "#home"); } catch (e) {}
      showHomeState();
      return;
    }
    m = hash.match(/^#stage\/(\d{2})$/);
    if (m) {
      if (isValidStage(m[1])) {
        showCourseState();
        injectStageTestCta(hash);
        recordRecent("stage:" + m[1], "STAGE " + m[1] + " レッスン一覧", hash);
        return;
      }
      goHomeFallback();
      return;
    }
    m = hash.match(/^#lesson\/(\d{2})-(\d{2})$/);
    if (m) {
      if (isValidLesson(m[1], m[2])) {
        showCourseState();
        var items = window.TA_CURRICULUM_LESSON_CATALOG || [];
        var item = items.find(function (x) { return x.stage === m[1] && x.num === m[2]; });
        recordRecent("lesson:" + m[1] + "-" + m[2],
          item ? item.label : "Lesson " + m[2], hash);
        return;
      }
      goHomeFallback();
      return;
    }
    if (hash === "#catalog/foundation" || hash === "#catalog/advanced") {
      showCourseState();
      return;
    }
    if (/^#(stage|lesson|catalog)\//.test(hash)) {
      /* Malformed or unknown course route: never strand the learner on a
         blank screen or a screen that disagrees with the hash. */
      goHomeFallback();
      return;
    }
    /* Unknown hash: never leave the previous screen hidden behind it. */
    try { history.replaceState(null, "", "#home"); } catch (e) {}
    showHomeState();
  }

  /* ---------- wrap switchView so every screen owns a hash route ---------- */
  var origSwitchView = window.switchView;
  if (typeof origSwitchView === "function" && !origSwitchView.__taPlus) {
    var wrapped = function (v) {
      if (!isView(v)) {
        /* Deleted / unknown screen: fall back home instead of blank. */
        if (window.console) console.warn("[ta-plus] unknown view, going home:", v);
        if (location.hash !== "#home") location.hash = "#home";
        showHomeState();
        return;
      }
      if (v === "course") {
        if (!/^#(stage|lesson|catalog)\//.test(location.hash)) {
          location.hash = "#catalog/foundation";
          return;
        }
        origSwitchView(v);
        return;
      }
      if (location.hash === "#lab/" + v) { /* advanced lab route owns display */
        origSwitchView(v);
        return;
      }
      document.body.classList.remove("ta-route-mode", "ta-v9-area-page");
      document.body.classList.add("ta-module-mode");
      origSwitchView(v);
      allViews().forEach(function (x) { x.classList.toggle("hidden", x.id !== v); });
      ensureBackbar($(v));
      if (location.hash !== "#view/" + v) location.hash = "#view/" + v;
      window.scrollTo(0, 0);
    };
    wrapped.__taPlus = true;
    window.switchView = wrapped;
  }

  window.addEventListener("hashchange", reconcile);
  window.addEventListener("popstate", function () { setTimeout(reconcile, 0); });

  /* ---------- public helpers ---------- */
  function openView(id) { if (typeof window.switchView === "function") window.switchView(id); }
  function openStageTest(stage) {
    openView("practice");
    if (typeof window.selectStageTest === "function") window.selectStageTest(stage);
    window.scrollTo(0, 0);
  }
  function openGlossary(term) {
    var input = $("searchTerm");
    if (input) input.value = term || "";
    glossaryState.row = "all";
    glossaryState.cat = "all";
    openView("glossary");
    renderTermsPlus();
    if (term) {
      var row = document.querySelector('[data-ta-term="' + CSS.escape(term) + '"]');
      if (row) {
        row.classList.add("ta-term-highlight");
        setTimeout(function () { row.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60);
      }
    }
  }
  window.taPlusOpenView = openView;
  window.taPlusOpenStageTest = openStageTest;
  window.taPlusOpenGlossary = openGlossary;

  /* ---------- stage landing: direct link to that stage's test ---------- */
  function injectStageTestCta(hash) {
    var m = hash.match(/^#stage\/(0[1-9]|10)$/);
    if (!m) return;
    var landing = $("taStageLanding");
    if (!landing || landing.querySelector(".ta-stage-test-cta")) return;
    var bank = (typeof stageTestBank !== "undefined") ? stageTestBank[m[1]] : null;
    if (!bank || !bank.length) return;
    var box = document.createElement("div");
    box.className = "ta-stage-test-cta";
    box.innerHTML = "<b>読んだら、その場で確認</b><span>STAGE " + m[1] +
      " の理解度テスト（全" + bank.length + "問）で、理由まで説明できるか試そう。</span>";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "STAGE " + m[1] + " テストに挑戦 →";
    btn.addEventListener("click", function () { openStageTest(m[1]); });
    box.appendChild(btn);
    var lessons = landing.querySelector(".ta-stage-lessons");
    if (lessons && lessons.parentNode) lessons.parentNode.insertBefore(box, lessons.nextSibling);
    else landing.appendChild(box);
  }

  /* ---------- home quick actions + today's question ---------- */
  function shuffled(q) {
    if (typeof window.taShuffledChoices === "function") return window.taShuffledChoices(q);
    return { a: q.a.slice(), c: q.c };
  }
  function renderQuestionInto(host, q, opts) {
    opts = opts || {};
    var choices = shuffled(q);
    host.innerHTML = "";
    var head = document.createElement("div");
    head.className = "ta-mini-quiz-head";
    head.textContent = opts.head || "その場で1問チェック";
    var qt = document.createElement("p");
    qt.className = "ta-mini-quiz-q";
    qt.textContent = q.q;
    host.appendChild(head);
    host.appendChild(qt);
    var fb = document.createElement("div");
    fb.className = "ta-mini-quiz-feedback";
    fb.setAttribute("aria-live", "polite");
    choices.a.forEach(function (text, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "quiz-option ta-mini-quiz-option";
      b.textContent = ["A", "B", "C", "D"][i] + ". " + text;
      b.addEventListener("click", function () {
        var ok = i === choices.c;
        host.querySelectorAll(".ta-mini-quiz-option").forEach(function (x, n) {
          x.disabled = true;
          if (n === choices.c) x.classList.add("correct");
          if (n === i && !ok) x.classList.add("wrong");
        });
        fb.className = "ta-mini-quiz-feedback show " + (ok ? "ok" : "ng");
        fb.innerHTML = "<b>" + (ok ? "正解！その調子。" : "解説を一緒に見よう。") + "</b><br>" + esc(q.e);
        if (!ok && q.t && typeof misses !== "undefined") {
          try {
            misses[q.t] = (misses[q.t] || 0) + 1;
            localStorage.setItem("ta_v14_review", JSON.stringify(misses));
          } catch (e) {}
        }
        if (typeof recordStudyActivity === "function") { try { recordStudyActivity(); } catch (e) {} }
        if (!opts.skipSrs && typeof srsRecord === "function") srsRecord(q, ok, opts.head || "ミニクイズ");
        if (typeof opts.onAnswer === "function") opts.onAnswer(ok);
      });
      host.appendChild(b);
    });
    host.appendChild(fb);
    return fb;
  }

  /* ---------- today's learning menu (home) ---------- */
  /* Canonical study-days key lives in app-main.js (ta_v21_study_days);
     the legacy ta_v1_study_days is merged into it by getStudyDays(). */
  function studyDayKey(offsetDays) {
    var d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }
  function studyStreak() {
    /* Read-only: a study day is a day with an actual learning action,
       recorded by recordStudyActivity() in app-main.js. Merely opening
       the app must not count, so this never writes. Streak counts back
       from today, or from yesterday if today has no activity yet (the
       streak is still alive until the day ends), matching the account
       page's calculateStreak(). */
    var days = [];
    try {
      days = (typeof getStudyDays === "function") ? getStudyDays() : [];
      if (!Array.isArray(days)) days = [];
    } catch (e) { days = []; }
    var set = {};
    days.forEach(function (d) { set[d] = true; });
    var start = set[studyDayKey(0)] ? 0 : 1;
    var streak = 0;
    while (set[studyDayKey(-(start + streak))]) streak++;
    return { streak: streak, total: days.length, studiedToday: !!set[studyDayKey(0)] };
  }
  function injectHomeQuick() {
    var cont = $("taContinue");
    if (!cont || $("taQuickActions")) return;
    var wrap = document.createElement("section");
    wrap.id = "taQuickActions";
    wrap.className = "ta-quick-actions ta-today-menu";
    wrap.setAttribute("aria-label", "今日の学習メニュー");
    var now = new Date();
    var dateLabel = (now.getMonth() + 1) + "月" + now.getDate() + "日（" +
      "日月火水木金土"[now.getDay()] + "）";
    wrap.innerHTML =
      '<div class="ta-today-head">' +
      '<span class="ta-today-mascot" aria-hidden="true"></span>' +
      '<div class="ta-today-title"><span class="ta-today-eyebrow">TODAY\'S MENU · ' + dateLabel + '</span>' +
      '<strong>今日の学習メニュー</strong>' +
      '<span class="ta-today-sub">開いて10秒で、今日やることが分かる。読むだけじゃなく、手を動かそう。</span></div>' +
      '<span class="ta-today-streak" id="taTodayStreak"></span>' +
      '</div>' +
      '<div class="ta-today-grid">' +
      '<div class="ta-today-item ta-today-continue">' +
      '<span class="ta-today-item-label">1 · 続きから学ぶ</span>' +
      '<strong class="ta-today-item-main" id="taTodayNext"></strong>' +
      '<span class="ta-today-item-sub" id="taTodayProgress"></span>' +
      '<span class="ta-today-bar" aria-hidden="true"><i id="taTodayBarFill"></i></span>' +
      '<button type="button" class="ta-quick-button ta-today-go" id="taTodayContinueBtn"></button>' +
      '</div>' +
      '<div class="ta-today-item">' +
      '<span class="ta-today-item-label">2 · 今日の1問</span>' +
      '<strong class="ta-today-item-main">その場で1問チェック</strong>' +
      '<span class="ta-today-item-sub">総合理解度チェックから日替わりで出題。間違えたら間違いノートに入ります。</span>' +
      '<button type="button" class="ta-quick-button ta-today-go" id="taTodayQuizBtn">今日の1問に挑戦 →</button>' +
      '</div>' +
      '<div class="ta-today-item">' +
      '<span class="ta-today-item-label">3 · 今日の復習</span>' +
      '<strong class="ta-today-item-main" id="taTodayReviewMain"></strong>' +
      '<span class="ta-today-item-sub" id="taTodayReviewSub"></span>' +
      '<button type="button" class="ta-quick-button ta-today-go" id="taSrsBadge"></button>' +
      '</div>' +
      '</div>' +
      '<div class="ta-today-links"><span class="ta-today-links-label">手を動かす・探す</span></div>';
    var mascotHost = wrap.querySelector(".ta-today-mascot");
    if (mascotHost && window.taMascotSvg) mascotHost.innerHTML = window.taMascotSvg.yousen();
    var panel = document.createElement("div");
    panel.id = "taTodayQuiz";
    panel.className = "ta-today-quiz";
    panel.hidden = true;
    wrap.appendChild(panel);
    var links = wrap.querySelector(".ta-today-links");
    function addLink(text, fn) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ta-quick-button ta-today-link";
      b.textContent = text;
      b.addEventListener("click", fn);
      links.appendChild(b);
      return b;
    }
    addLink("仮想運用シミュレーター", function () { openView("simulator"); });
    addLink("ケーススタディ16件", function () { openView("casestudy"); });
    addLink("計算ツール集", function () { openView("calculators"); });
    addLink("用語索引", function () { openGlossary(""); });
    addLink("横断検索", function () { openSearch(); });
    addLink("ブックマーク", function () { openSearch("bookmarks"); });
    function renderTodayMenu() {
      var catalog = window.TA_CURRICULUM_LESSON_CATALOG || [];
      var total = catalog.length || 41;
      var done = [];
      try {
        done = JSON.parse(localStorage.getItem("ta_v14_done") || "[]");
        if (!Array.isArray(done)) done = [];
      } catch (e) { done = []; }
      var doneCount = catalog.filter(function (x) { return done.indexOf(x.target) >= 0; }).length;
      var next = catalog.find(function (x) { return done.indexOf(x.target) < 0; });
      var nextEl = $("taTodayNext"), progEl = $("taTodayProgress"),
        fillEl = $("taTodayBarFill"), goBtn = $("taTodayContinueBtn");
      if (progEl) progEl.textContent = "進捗 " + doneCount + " / " + total + " レッスン";
      if (fillEl) fillEl.style.width = (total ? Math.round(doneCount / total * 100) : 0) + "%";
      if (!next) {
        if (nextEl) nextEl.textContent = "全" + total + "レッスン完了！";
        if (goBtn) goBtn.textContent = "復習・卒業課題へ →";
      } else {
        if (nextEl) nextEl.textContent = "レッスン" + next.num + "「" +
          next.label.replace(/^\d{2}\s+/, "") + "」";
        if (goBtn) goBtn.textContent = doneCount === 0 ? "レッスン01から始める →" : "続きから学ぶ →";
      }
      var due = [];
      try { due = srsDueList(); } catch (e) { due = []; }
      var reviewMain = $("taTodayReviewMain"), reviewSub = $("taTodayReviewSub"),
        srsBtn = $("taSrsBadge");
      if (due.length) {
        if (reviewMain) reviewMain.textContent = "復習が" + due.length + "問あります";
        if (reviewSub) reviewSub.textContent = "間違えた問題を、忘れる前に思い出すのが定着のコツです。";
        if (srsBtn) srsBtn.textContent = "今日の復習（" + due.length + "問）→";
      } else {
        if (reviewMain) reviewMain.textContent = "今日の復習はありません";
        if (reviewSub) reviewSub.textContent = "クイズで間違えると、翌日からここに復習が届きます。";
        if (srsBtn) srsBtn.textContent = "復習リストを見る →";
      }
      var st = studyStreak();
      var streakEl = $("taTodayStreak");
      if (streakEl) {
        streakEl.textContent = st.streak > 1
          ? "連続" + st.streak + "日 · 学習日数" + st.total + "日"
          : "学習日数" + st.total + "日";
      }
    }
    wrap.querySelector("#taTodayContinueBtn").addEventListener("click", function () {
      var main = $("taContinueButton");
      if (main) main.click();
    });
    wrap.querySelector("#taSrsBadge").addEventListener("click", function () { openView("review"); });
    wrap.querySelector("#taTodayQuizBtn").addEventListener("click", function () {
      if (typeof questions === "undefined" || !questions.length) return;
      var d = new Date();
      var day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
      panel.hidden = false;
      renderQuestionInto(panel, questions[day % questions.length], {
        head: "今日の1問（総合理解度チェック全" + questions.length + "問から）",
        onAnswer: function () {
          var more = document.createElement("button");
          more.type = "button";
          more.className = "ta-quick-button";
          more.textContent = "ステージ別テストへ →";
          more.addEventListener("click", function () { openView("practice"); });
          panel.appendChild(more);
          renderTodayMenu();
        }
      });
      panel.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    var heroMain = cont.closest ? cont.closest(".ta-home-hero-main") : null;
    if (heroMain && heroMain.parentNode) heroMain.parentNode.insertBefore(wrap, heroMain.nextSibling);
    else cont.parentNode.insertBefore(wrap, cont.nextSibling);
    renderTodayMenu();
    window.addEventListener("hashchange", renderTodayMenu);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) renderTodayMenu();
    });
  }

  /* ---------- lesson mini-quiz + term chips ---------- */
  function lessonTerms(article) {
    if (typeof terms === "undefined") return [];
    var text = article.textContent || "";
    var seen = {}, found = [];
    terms.forEach(function (t) {
      var name = t[0];
      if (!name || name.length < 2 || seen[name]) return;
      var base = name.replace(/（[^）]*）/g, "");
      var idx = text.indexOf(base);
      if (idx >= 0) { seen[name] = true; found.push({ name: name, idx: idx }); }
    });
    found.sort(function (a, b) { return a.idx - b.idx; });
    return found.slice(0, 6).map(function (x) { return x.name; });
  }

  function injectLessonQuizzes() {
    var catalog = window.TA_CURRICULUM_LESSON_CATALOG || [];
    if (!catalog.length || typeof stageTestBank === "undefined") return;
    var perStageCount = {};
    catalog.forEach(function (item) {
      var article = $(item.target);
      if (!article) return;
      var idxInStage = perStageCount[item.stage] || 0;
      perStageCount[item.stage] = idxInStage + 1;
      if (article.querySelector(".ta-lesson-plus")) return;
      var workshop = article.querySelector(".lesson-workshop") || article;
      var bank = stageTestBank[item.stage] || [];
      var box = document.createElement("div");
      box.className = "ta-lesson-plus";
      var quizHost = document.createElement("div");
      quizHost.className = "ta-mini-quiz";
      box.appendChild(quizHost);
      var qIndex = bank.length ? idxInStage % bank.length : 0;
      function showQ() {
        if (!bank.length) { quizHost.innerHTML = ""; return; }
        renderQuestionInto(quizHost, bank[qIndex], {
          head: "その場で1問チェック（STAGE " + item.stage + " テストから）",
          onAnswer: function () {
            var next = document.createElement("button");
            next.type = "button";
            next.className = "ta-quick-button";
            next.textContent = "もう1問 →";
            next.addEventListener("click", function () {
              qIndex = (qIndex + 1) % bank.length;
              showQ();
            });
            quizHost.appendChild(next);
          }
        });
      }
      showQ();
      var actions = document.createElement("div");
      actions.className = "ta-lesson-plus-actions";
      function act(text, fn) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "ta-quick-button";
        b.textContent = text;
        b.addEventListener("click", fn);
        actions.appendChild(b);
      }
      act("STAGE " + item.stage + " テスト全" + bank.length + "問へ", function () { openStageTest(item.stage); });
      actions.appendChild(makeBookmarkButton({
        key: "lesson:" + item.stage + "-" + item.num, kind: "lesson",
        stage: item.stage, num: item.num, title: item.label
      }));
      if (["01", "02", "07", "08", "10"].indexOf(item.stage) >= 0) {
        act("シミュレーターで試す", function () { openView("simulator"); });
      }
      if (["03", "04"].indexOf(item.stage) >= 0) {
        act("ケーススタディで判断練習", function () { openView("casestudy"); });
      }
      if (item.stage === "08") {
        act("計算ツール集で試す", function () { openView("calculators"); });
      }
      if (["05", "06", "09"].indexOf(item.stage) >= 0) {
        act("企業比較ラボへ", function () { openView("companylab"); });
      }
      box.appendChild(actions);
      var chips = lessonTerms(article);
      if (chips.length) {
        var chipWrap = document.createElement("div");
        chipWrap.className = "ta-term-chips";
        var lab = document.createElement("span");
        lab.textContent = "このレッスンの用語：";
        chipWrap.appendChild(lab);
        chips.forEach(function (name) {
          var c = document.createElement("button");
          c.type = "button";
          c.className = "ta-term-chip";
          c.textContent = name;
          c.title = "用語索引で「" + name + "」を見る";
          c.addEventListener("click", function () { openGlossary(name); });
          chipWrap.appendChild(c);
        });
        box.appendChild(chipWrap);
      }
      workshop.appendChild(box);
    });
  }

  /* ---------- glossary index ---------- */
  var READINGS = {
    "需給": "じゅきゅう", "出来高": "できだか", "流動性": "りゅうどうせい", "板情報": "いたじょうほう",
    "約定": "やくじょう", "始値": "はじめね", "高値": "たかね", "安値": "やすね", "終値": "おわりね",
    "十字線（ドージー）": "じゅうじせん", "支持線（サポート）": "しじせん", "抵抗線（レジスタンス）": "ていこうせん",
    "移動平均線": "いどうへいきんせん", "三角持ち合い": "さんかくもちあい", "標準偏差": "ひょうじゅんへんさ",
    "気配値": "けはいね", "織り込み": "おりこみ", "売上高": "うりあげだか", "営業利益": "えいぎょうりえき",
    "純利益": "じゅんりえき", "営業利益率": "えいぎょうりえきりつ", "損益計算書（P/L）": "そんえきけいさんしょ",
    "貸借対照表（B/S）": "たいしゃくたいしょうひょう", "営業キャッシュフロー": "えいぎょうきゃっしゅふろー",
    "自己資本比率": "じこしほんひりつ", "希薄化": "きはくか", "株価指数": "かぶかしすう",
    "日経平均株価": "にっけいへいきんかぶか", "政策金利": "せいさくきんり", "為替感応度": "かわせかんのうど",
    "景気敏感株": "けいきびんかんかぶ", "相対強度": "そうたいきょうど", "高値更新銘柄数": "たかねこうしんめいがらすう",
    "出口条件": "でぐちじょうけん", "無効化条件": "むこうかじょうけん", "複数時間軸分析": "ふくすうじかんじくぶんせき",
    "過剰最適化": "かじょうさいてきか", "期待値": "きたいち", "分散": "ぶんさん",
    "集中リスク": "しゅうちゅうりすく", "資金管理": "しきんかんり", "成長株": "せいちょうかぶ",
    "割安株": "わりやすかぶ", "高配当株": "こうはいとうかぶ", "配当利回り": "はいとうりまわり",
    "市場予想": "しじょうよそう", "決算短信": "けっさんたんしん", "為替リスク": "かわせりすく",
    "投資仮説": "とうしかせつ", "反証材料": "はんしょうざいりょう", "反証条件": "はんしょうじょうけん",
    "事実と解釈": "じじつとかいしゃく", "分析レポート": "ぶんせきれぽーと", "感応度分析": "かんのうどぶんせき",
    "RSI": "あーるえすあい", "MACD": "まっくでぃー", "EPS": "いーぴーえす",
    "PER": "ぴーいーあーる", "PBR": "ぴーびーあーる", "ROE": "あーるおーいー",
    "ROA": "あーるおーえー", "TOPIX": "とぴっくす", "S&P 500": "えすあんどぴーごひゃく",
    "NASDAQ総合指数": "なすだっくそうごうしすう",
    "Form 10-K": "ふぉーむてんけー", "Form 10-Q": "ふぉーむてんきゅー"
  };
  /* Colloquial / alternate readings, matched by search only. */
  var READING_ALIASES = {
    "PER": "ぺる", "PBR": "ぴーびーあーる", "MACD": "まくでぃー",
    "S&P 500": "えすぴーごひゃく", "NASDAQ総合指数": "なすだっく"
  };
  function kanaToHira(str) {
    return String(str).replace(/[ァ-ヶ]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x60);
    });
  }
  var ROWS = [
    ["all", "すべて"], ["あ", "あ行"], ["か", "か行"], ["さ", "さ行"], ["た", "た行"],
    ["な", "な行"], ["は", "は行"], ["ま", "ま行"], ["や", "や行"], ["ら", "ら行"],
    ["わ", "わ行"], ["英字", "英字"]
  ];
  var ROW_OF = {};
  "あいうえおぁぃぅぇぉ".split("").forEach(function (c) { ROW_OF[c] = "あ"; });
  "かきくけこがぎぐげご".split("").forEach(function (c) { ROW_OF[c] = "か"; });
  "さしすせそざじずぜぞ".split("").forEach(function (c) { ROW_OF[c] = "さ"; });
  "たちつてとだぢづでどっ".split("").forEach(function (c) { ROW_OF[c] = "た"; });
  "なにぬねの".split("").forEach(function (c) { ROW_OF[c] = "な"; });
  "はひふへほばびぶべぼぱぴぷぺぽ".split("").forEach(function (c) { ROW_OF[c] = "は"; });
  "まみむめも".split("").forEach(function (c) { ROW_OF[c] = "ま"; });
  "やゆよゃゅょ".split("").forEach(function (c) { ROW_OF[c] = "や"; });
  "らりるれろ".split("").forEach(function (c) { ROW_OF[c] = "ら"; });
  "わをん".split("").forEach(function (c) { ROW_OF[c] = "わ"; });

  function readingOf(name) {
    if (READINGS[name]) return READINGS[name];
    return kanaToHira(name).toLowerCase();
  }
  function searchTextOf(t) {
    return (t.join(" ") + " " + readingOf(t[0]) + " " +
      (READING_ALIASES[t[0]] || "")).toLowerCase();
  }
  function rowOf(name) {
    /* Alphabet terms stay in the 英字 row even though they now have a
       kana reading for search. */
    if (/^[A-Za-z]/.test(name)) return "英字";
    var first = readingOf(name).charAt(0);
    return ROW_OF[first] || "わ";
  }
  function uniqueTerms() {
    if (typeof terms === "undefined") return [];
    var seen = {}, out = [];
    terms.forEach(function (t) {
      if (seen[t[0]]) return;
      seen[t[0]] = true;
      out.push(t);
    });
    out.sort(function (a, b) { return readingOf(a[0]).localeCompare(readingOf(b[0]), "ja"); });
    return out;
  }
  var glossaryState = { row: "all", cat: "all" };

  function renderTermsPlus() {
    var input = $("searchTerm"), host = $("terms");
    if (!host) return;
    injectGlossaryIndex();
    var q = input ? kanaToHira((input.value || "").trim()).toLowerCase() : "";
    var all = uniqueTerms();
    var list = all.filter(function (t) {
      if (glossaryState.row !== "all" && rowOf(t[0]) !== glossaryState.row) return false;
      if (glossaryState.cat !== "all" && t[2] !== glossaryState.cat) return false;
      if (q && searchTextOf(t).indexOf(q) < 0) return false;
      return true;
    });
    var count = $("taGlossaryCount");
    if (count) count.textContent = "全" + all.length + "語中 " + list.length + "語を表示（五十音順）";
    document.querySelectorAll("[data-ta-row]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.taRow === glossaryState.row);
    });
    document.querySelectorAll("[data-ta-cat]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.taCat === glossaryState.cat);
    });
    host.innerHTML = list.length ? list.map(function (t) {
      return '<div class="termrow ta-term-row" data-ta-term="' + esc(t[0]) + '"><b>' + esc(t[0]) +
        '</b> <span class="pill">' + esc(t[2]) + '</span> <span class="small muted">' +
        esc(readingOf(t[0])) + '</span><div class="muted">' + esc(t[1]) + "</div></div>";
    }).join("") : '<p class="muted">該当する用語がありません。索引やカテゴリを「すべて」に戻してみてください。</p>';
  }

  function injectGlossaryIndex() {
    var host = $("terms"), input = $("searchTerm");
    if (!host || $("taGlossaryIndex")) return;
    var wrap = document.createElement("div");
    wrap.id = "taGlossaryIndex";
    wrap.className = "ta-glossary-index";
    var rowBar = document.createElement("div");
    rowBar.className = "ta-index-bar";
    rowBar.setAttribute("aria-label", "五十音・英字インデックス");
    ROWS.forEach(function (r) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ta-index-button";
      b.dataset.taRow = r[0];
      b.textContent = r[1];
      b.addEventListener("click", function () { glossaryState.row = r[0]; renderTermsPlus(); });
      rowBar.appendChild(b);
    });
    var catBar = document.createElement("div");
    catBar.className = "ta-index-bar";
    catBar.setAttribute("aria-label", "カテゴリ絞り込み");
    [["all", "全カテゴリ"], ["基礎", "基礎"], ["実践", "実践"], ["応用", "応用"]].forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ta-index-button ta-cat-button";
      b.dataset.taCat = c[0];
      b.textContent = c[1];
      b.addEventListener("click", function () { glossaryState.cat = c[0]; renderTermsPlus(); });
      catBar.appendChild(b);
    });
    var clear = document.createElement("button");
    clear.type = "button";
    clear.className = "ta-index-button";
    clear.textContent = "検索をクリア";
    clear.addEventListener("click", function () {
      if (input) input.value = "";
      glossaryState.row = "all";
      glossaryState.cat = "all";
      renderTermsPlus();
    });
    catBar.appendChild(clear);
    var count = document.createElement("p");
    count.id = "taGlossaryCount";
    count.className = "small muted";
    wrap.appendChild(rowBar);
    wrap.appendChild(catBar);
    wrap.appendChild(count);
    host.parentNode.insertBefore(wrap, host);
    if (input && !input.dataset.taPlusBound) {
      input.dataset.taPlusBound = "1";
      input.addEventListener("input", renderTermsPlus);
    }
  }
  window.renderTerms = renderTermsPlus;

  /* ---------- simulator extras ---------- */
  var SIM_SCENARIOS = {
    standard: {
      label: "標準シナリオ",
      desc: "上昇・下落・横ばいが混在する固定の架空シナリオです。",
      prices: null /* filled from simAssets at load */
    },
    crash: {
      label: "急落シナリオ",
      desc: "上昇が続いた後に急落し、戻りが鈍い架空シナリオです。反証条件と数量の決め方を振り返る練習に。",
      prices: {
        ALP: [1000, 1050, 1100, 1160, 1210, 1180, 1240, 980, 920, 960, 940, 990],
        BRV: [800, 815, 830, 845, 860, 850, 870, 760, 730, 750, 745, 770],
        CRN: [1200, 1210, 1190, 1220, 1240, 1230, 1250, 1080, 1020, 1050, 1030, 1060]
      }
    },
    range: {
      label: "レンジシナリオ",
      desc: "横ばいが長く続き、最後に放れる／だましになる架空シナリオです。待つ判断と終値の定着確認の練習に。",
      prices: {
        ALP: [1000, 1020, 990, 1010, 985, 1005, 1030, 1000, 1025, 995, 1080, 1040],
        BRV: [800, 790, 810, 795, 805, 785, 800, 815, 790, 805, 820, 815],
        CRN: [1200, 1180, 1210, 1190, 1170, 1200, 1185, 1160, 1195, 1175, 1120, 1145]
      }
    }
  };

  function simReady() {
    return typeof simAssets !== "undefined" && typeof simState !== "undefined" && $("simulator");
  }
  function applyScenario(id, reset) {
    if (!simReady() || !SIM_SCENARIOS[id]) return;
    Object.keys(simAssets).forEach(function (k) {
      simAssets[k].prices = SIM_SCENARIOS[id].prices[k].slice();
    });
    if (reset) {
      simState = { cash: 1000000, positions: {}, realized: 0, period: 0, peak: 1000000, logs: [], scenario: id };
      if (typeof simSave === "function") simSave();
    } else {
      simState.scenario = id;
    }
    var sel = $("taSimScenario");
    if (sel) sel.value = id;
    var desc = $("taSimScenarioDesc");
    if (desc) desc.textContent = SIM_SCENARIOS[id].desc + "（架空データです）";
    if (typeof window.renderSimulator === "function") window.renderSimulator();
  }

  function simBenchmark() {
    var ids = Object.keys(simAssets);
    var sum = 0;
    ids.forEach(function (k) {
      sum += simAssets[k].prices[simState.period] / simAssets[k].prices[0];
    });
    return 1000000 * sum / ids.length;
  }

  function updateSimPlus() {
    if (!simReady()) return;
    var host = $("taSimPlusInfo");
    if (!host) return;
    var total = (typeof simTotal === "function") ? simTotal() : simState.cash;
    var bench = simBenchmark();
    var diff = total - bench;
    var assetSel = $("simAsset"), qtyInput = $("simQty");
    var preview = "";
    if (assetSel && qtyInput && typeof simPrice === "function") {
      var qty = Number(qtyInput.value) || 0;
      var amount = qty * simPrice(assetSel.value);
      var pct = total > 0 ? (amount / total * 100) : 0;
      preview = "注文予定額：" + simYen(amount) + "（仮想資産合計の約" + pct.toFixed(1) +
        "%）。買う場合の残り現金：" + simYen(simState.cash - amount) + "。";
      if (pct >= 50) preview += " 1つの資産に半分以上を寄せる形です。反証条件と最大損失の想定を理由欄に書いておきましょう。";
    }
    var finalNote = "";
    if (simState.period >= 11) {
      finalNote = "<br><b>最終期間の振り返り：</b>結果の良し悪しだけでなく、事前に決めた仮説・反証条件・数量の根拠が守れたか、ジャーナルで確認しましょう。別のシナリオでもう一度試すと、同じ判断が違う結果になることも体験できます。";
    }
    host.innerHTML = "<b>比較の目安（架空）：</b>3資産を最初に均等に買って持ち続けた場合の評価額は約" +
      simYen(bench) + "、あなたの仮想資産合計との差は" + (diff >= 0 ? "+" : "") + simYen(diff) +
      "です。これは優劣の判定ではなく、売買判断の影響を分けて考えるための目安です。<br>" + esc(preview) + finalNote;
  }

  function injectSimPlus() {
    if (!simReady() || $("taSimPlus")) return;
    if (!SIM_SCENARIOS.standard.prices) {
      SIM_SCENARIOS.standard.prices = {};
      Object.keys(simAssets).forEach(function (k) {
        SIM_SCENARIOS.standard.prices[k] = simAssets[k].prices.slice();
      });
    }
    var current = simState.scenario && SIM_SCENARIOS[simState.scenario] ? simState.scenario : "standard";
    if (current !== "standard") {
      Object.keys(simAssets).forEach(function (k) {
        simAssets[k].prices = SIM_SCENARIOS[current].prices[k].slice();
      });
    }
    var card = document.querySelector("#simulator .card");
    if (!card) return;
    var box = document.createElement("div");
    box.id = "taSimPlus";
    box.className = "mini ta-sim-plus";
    box.innerHTML =
      "<h3>シナリオと数量の練習</h3>" +
      '<p class="small"><b>自由練習モード：</b>この仮想運用の損益はプロフィールの公式資金には反映されません。公式資金が動くのは、下のチャートリプレイ内蔵シナリオ初回完了とデイリー判断だけです。</p>' +
      '<div class="lab-top"><label for="taSimScenario"><b>架空シナリオ</b></label>' +
      '<select id="taSimScenario">' +
      Object.keys(SIM_SCENARIOS).map(function (id) {
        return '<option value="' + id + '">' + esc(SIM_SCENARIOS[id].label) + "</option>";
      }).join("") + "</select></div>" +
      '<p class="small muted" id="taSimScenarioDesc"></p>' +
      '<div class="ta-sim-size"><span><b>数量の目安</b>（仮想現金に対する割合で数量欄に入れます）</span>' +
      [10, 25, 50].map(function (p) {
        return '<button type="button" class="ta-quick-button" data-ta-size="' + p + '">現金の' + p + "%分</button>";
      }).join("") + "</div>" +
      '<p class="small" id="taSimPlusInfo" aria-live="polite"></p>' +
      '<button type="button" class="ta-quick-button" id="taSimCsv">取引ジャーナルをCSVで保存</button>';
    var grid = card.querySelector(".grid");
    if (grid && grid.parentNode === card) card.insertBefore(box, grid);
    else card.appendChild(box);

    $("taSimScenario").value = current;
    $("taSimScenarioDesc").textContent = SIM_SCENARIOS[current].desc + "（架空データです）";
    $("taSimScenario").addEventListener("change", function (e) {
      var id = e.target.value;
      var hasActivity = simState.logs.length || Object.keys(simState.positions).length || simState.period > 0;
      if (hasActivity && !confirm("シナリオを変えると、仮想資金・保有・ジャーナルを初期化します。よろしいですか？")) {
        e.target.value = simState.scenario || "standard";
        return;
      }
      applyScenario(id, true);
      var msg = $("simMessage");
      if (msg) msg.textContent = SIM_SCENARIOS[id].label + "に切り替え、初期状態から始めます。";
    });
    box.querySelectorAll("[data-ta-size]").forEach(function (b) {
      b.addEventListener("click", function () {
        var assetSel = $("simAsset"), qtyInput = $("simQty");
        if (!assetSel || !qtyInput || typeof simPrice !== "function") return;
        var price = simPrice(assetSel.value);
        var qty = Math.max(1, Math.floor(simState.cash * Number(b.dataset.taSize) / 100 / price));
        qtyInput.value = qty;
        updateSimPlus();
      });
    });
    var qtyInput = $("simQty");
    if (qtyInput) qtyInput.addEventListener("input", updateSimPlus);
    $("taSimCsv").addEventListener("click", function () {
      var rows = [["period", "asset", "side", "qty", "price", "reason", "total_after"]];
      simState.logs.slice().reverse().forEach(function (l) {
        rows.push([l.period, simAssets[l.id].name, l.side, l.qty, l.price, l.reason, Math.round(l.total)]);
      });
      var csv = rows.map(function (r) {
        return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\r\n");
      var blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "trader-academy-simulator-journal.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    var origRender = window.renderSimulator;
    if (typeof origRender === "function" && !origRender.__taPlus) {
      var wrappedRender = function () { origRender(); updateSimPlus(); };
      wrappedRender.__taPlus = true;
      window.renderSimulator = wrappedRender;
    }
    updateSimPlus();
  }


  /* ---------- spaced repetition (間違いノート) ---------- */
  var SRS_KEY = "ta_v1_srs";
  var SRS_INTERVALS = [1, 3, 7, 14, 30];
  function srsToday(offsetDays) {
    var d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }
  function srsLoad() {
    try {
      var data = JSON.parse(localStorage.getItem(SRS_KEY) || "{}");
      return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (e) { return {}; }
  }
  function srsSave(data) {
    try { localStorage.setItem(SRS_KEY, JSON.stringify(data)); } catch (e) {}
  }
  function srsFindQuestion(theme) {
    var pools = [];
    if (typeof questions !== "undefined") pools.push(questions);
    if (typeof stageTestBank !== "undefined") {
      Object.keys(stageTestBank).forEach(function (k) { pools.push(stageTestBank[k]); });
    }
    for (var i = 0; i < pools.length; i++) {
      var hit = pools[i].find(function (q) { return q.t === theme; });
      if (hit) return hit;
    }
    return null;
  }
  function srsSyncLegacy(theme, ok, source) {
    /* Keep the old review list (ta_v14_review) in step with the SRS
       notebook: a correct answer works one miss off, a miss inside the
       SRS session itself adds one (other quizzes already counted it). */
    if (typeof misses === "undefined") return;
    try {
      if (ok) {
        if (misses[theme]) {
          misses[theme] -= 1;
          if (misses[theme] <= 0) delete misses[theme];
          localStorage.setItem("ta_v14_review", JSON.stringify(misses));
        }
      } else if (source === "今日の復習") {
        misses[theme] = (misses[theme] || 0) + 1;
        localStorage.setItem("ta_v14_review", JSON.stringify(misses));
      }
    } catch (e) {}
  }
  function srsRecord(q, ok, source) {
    if (!q || !q.t) return;
    srsSyncLegacy(q.t, ok, source);
    var data = srsLoad();
    var entry = data[q.t];
    if (!ok) {
      entry = entry || { theme: q.t, level: 0, wrong: 0, correct: 0 };
      entry.level = 0;
      entry.wrong = (entry.wrong || 0) + 1;
      entry.due = srsToday(SRS_INTERVALS[0]);
      entry.q = { q: q.q, a: q.a, c: q.c, e: q.e, t: q.t };
      entry.source = source || entry.source || "";
      entry.last = srsToday(0);
      data[q.t] = entry;
      srsSave(data);
    } else if (entry && entry.q) {
      entry.level = Math.min((entry.level || 0) + 1, SRS_INTERVALS.length - 1);
      entry.correct = (entry.correct || 0) + 1;
      entry.due = srsToday(SRS_INTERVALS[entry.level]);
      entry.last = srsToday(0);
      data[q.t] = entry;
      srsSave(data);
    }
    if (typeof window.renderReview === "function") window.renderReview();
    else renderSrsPanel();
  }
  function srsMigrateLegacy() {
    /* Existing review list (ta_v14_review: theme -> miss count) keeps working;
       themes without an SRS entry become due today with a matched question. */
    if (typeof misses === "undefined") return;
    var data = srsLoad();
    var changed = false;
    /* Drop (or repair) entries that have no question to ask: they would
       otherwise sit in the "登録中" count forever without ever being due. */
    Object.keys(data).forEach(function (theme) {
      var entry = data[theme];
      if (entry && !entry.q) {
        var found = srsFindQuestion(theme);
        if (found) {
          entry.q = { q: found.q, a: found.a, c: found.c, e: found.e, t: found.t };
        } else {
          delete data[theme];
        }
        changed = true;
      }
    });
    Object.keys(misses).forEach(function (theme) {
      if (data[theme]) return;
      var q = srsFindQuestion(theme);
      if (!q) return; /* no matching question: stays in the old list only */
      data[theme] = {
        theme: theme, level: 0, wrong: misses[theme] || 1, correct: 0,
        due: srsToday(0), last: "", source: "復習リストから移行",
        q: { q: q.q, a: q.a, c: q.c, e: q.e, t: q.t }
      };
      changed = true;
    });
    if (changed) srsSave(data);
  }
  function srsDueList() {
    var data = srsLoad();
    var today = srsToday(0);
    return Object.keys(data).map(function (k) { return data[k]; })
      .filter(function (e) { return e && e.q && e.due <= today; })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; });
  }
  var srsSession = null;
  function renderSrsPanel() {
    var panel = $("taSrsPanel");
    if (!panel) return;
    var data = srsLoad();
    var entries = Object.keys(data).map(function (k) { return data[k]; })
      .filter(function (e) { return e && e.q; })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    var due = srsDueList();
    var head = panel.querySelector(".ta-srs-head");
    if (head) {
      head.innerHTML = "<b>間違いノート＋間隔反復</b><span>今日の復習：" + due.length +
        "問／登録中：" + entries.length + "テーマ。正解すると次回は3日後→7日後→14日後→30日後へ延び、" +
        "間違えると翌日に戻ります。データはバックアップ書き出しにも含まれます。</span>";
    }
    var list = panel.querySelector(".ta-srs-list");
    if (list) {
      list.innerHTML = entries.length ? entries.slice(0, 12).map(function (e) {
        return '<div class="termrow"><b>' + esc(e.theme) + '</b> <span class="pill">次回 ' +
          esc(e.due) + '</span> <span class="small muted">間隔レベル ' + (e.level || 0) +
          "（" + SRS_INTERVALS[e.level || 0] + "日）・誤答" + (e.wrong || 0) + "回</span></div>";
      }).join("") : '<p class="muted">まだ登録がありません。クイズで間違えると自動でここに入ります。</p>';
    }
    var startBtn = panel.querySelector(".ta-srs-start");
    if (startBtn) {
      startBtn.disabled = !due.length;
      startBtn.textContent = due.length ? "今日の復習を始める（" + due.length + "問）" : "今日の復習はありません";
    }
    var badge = $("taSrsBadge");
    if (badge) badge.textContent = due.length ? "今日の復習（" + due.length + "問）→" : "復習リストを見る →";
  }
  function startSrsSession() {
    var due = srsDueList();
    var host = $("taSrsQuiz");
    if (!host || !due.length) return;
    srsSession = { queue: due.slice(), index: 0, correct: 0 };
    function showNext() {
      if (srsSession.index >= srsSession.queue.length) {
        host.innerHTML = '<div class="callout"><b>今日の復習おわり。</b> ' +
          srsSession.correct + " / " + srsSession.queue.length +
          "問正解でした。次回の出題日は間隔に合わせて自動で設定されています。</div>";
        srsSession = null;
        renderSrsPanel();
        return;
      }
      var entry = srsSession.queue[srsSession.index];
      renderQuestionInto(host, entry.q, {
        skipSrs: true,
        head: "今日の復習 " + (srsSession.index + 1) + " / " + srsSession.queue.length +
          "（テーマ：" + entry.theme + "）",
        onAnswer: function (ok) {
          if (ok) srsSession.correct++;
          srsRecord(entry.q, ok, "今日の復習");
          var next = document.createElement("button");
          next.type = "button";
          next.className = "ta-quick-button";
          next.textContent = srsSession.index + 1 >= srsSession.queue.length ? "結果を見る" : "次の復習へ →";
          next.addEventListener("click", function () { srsSession.index++; showNext(); });
          host.appendChild(next);
        }
      });
    }
    showNext();
  }
  function injectSrs() {
    srsMigrateLegacy();
    var review = $("review");
    if (review && !$("taSrsPanel")) {
      var card = review.querySelector(".card") || review;
      var panel = document.createElement("div");
      panel.id = "taSrsPanel";
      panel.className = "mini ta-srs-panel";
      panel.innerHTML = '<div class="ta-srs-head"></div>' +
        '<button type="button" class="ta-quick-button ta-srs-start"></button>' +
        '<div id="taSrsQuiz" class="ta-mini-quiz"></div>' +
        '<div class="ta-srs-list"></div>';
      card.insertBefore(panel, card.children[2] || null);
      panel.querySelector(".ta-srs-start").addEventListener("click", startSrsSession);
    }
    /* Capture wrong answers from the existing quizzes into the SRS notebook. */
    function wrapAnswer(name, getQuestion, getChoices) {
      var orig = window[name];
      if (typeof orig !== "function" || orig.__taSrs) return;
      var wrapped = function (i) {
        var q = null, ok = null;
        try {
          q = getQuestion();
          var choices = getChoices();
          if (q && choices) ok = i === choices.c;
        } catch (e) {}
        var result = orig(i);
        if (q && ok !== null) srsRecord(q, ok, name);
        return result;
      };
      wrapped.__taSrs = true;
      window[name] = wrapped;
    }
    wrapAnswer("answer",
      function () { return typeof questions !== "undefined" ? questions[current] : null; },
      function () { return typeof taQuizChoices !== "undefined" ? taQuizChoices : null; });
    wrapAnswer("answerStageTest",
      function () { return typeof stageTestCurrent !== "undefined" ? stageTestCurrent[stageTestIndex] : null; },
      function () { return typeof taStageChoices !== "undefined" ? taStageChoices : null; });
    wrapAnswer("answerAdaptive",
      function () { return typeof adaptiveQuestions !== "undefined" ? adaptiveQuestions[adaptiveIndex] : null; },
      function () { return typeof taAdaptiveChoices !== "undefined" ? taAdaptiveChoices : null; });
    var origReviewed = window.reviewed;
    if (typeof origReviewed === "function" && !origReviewed.__taSrs) {
      var wrappedReviewed = function (k) {
        var data = srsLoad();
        if (data[k]) { delete data[k]; srsSave(data); }
        var r = origReviewed(k);
        renderSrsPanel();
        return r;
      };
      wrappedReviewed.__taSrs = true;
      window.reviewed = wrappedReviewed;
    }
    var origRenderReview = window.renderReview;
    if (typeof origRenderReview === "function" && !origRenderReview.__taSrs) {
      var wrappedRenderReview = function () {
        srsMigrateLegacy();
        var r = origRenderReview();
        renderSrsPanel();
        return r;
      };
      wrappedRenderReview.__taSrs = true;
      window.renderReview = wrappedRenderReview;
    }
    renderSrsPanel();
  }

  /* ---------- prediction before reveal (case studies) ---------- */
  var PRED_KEY = "ta_v1_case_predictions";
  function predLoad() {
    try {
      var d = JSON.parse(localStorage.getItem(PRED_KEY) || "{}");
      return d && typeof d === "object" ? d : {};
    } catch (e) { return {}; }
  }
  function predSave(d) { try { localStorage.setItem(PRED_KEY, JSON.stringify(d)); } catch (e) {} }
  function caseActualDirection(c) {
    if (typeof caseAfter === "undefined" || !caseAfter[c.title]) return null;
    var before = c.bars[c.bars.length - 1][3];
    var afterBars = caseAfter[c.title].bars;
    var after = afterBars[afterBars.length - 1][3];
    var pct = (after - before) / before * 100;
    return { pct: pct, dir: pct > 3 ? "up" : pct < -3 ? "down" : "flat" };
  }
  var PRED_LABEL = { up: "上がる", flat: "横ばい", down: "下がる" };
  function renderPredictionPanel() {
    var host = $("taCasePrediction");
    if (!host || typeof caseStudies === "undefined") return;
    var i = Number(($("caseSelect") || {}).value || 0);
    var c = caseStudies[i];
    if (!c) return;
    var saved = predLoad()[i];
    var graded = typeof caseSubmitted !== "undefined" && !!caseSubmitted[i];
    host.innerHTML = "<b>予想してから答えを見る</b><span>採点後に開示される「その後6本」の終値は、" +
      "今の終値と比べてどうなると思う？ 先に予想を置くと、結果とのズレから判断のクセが見えます。</span>";
    var row = document.createElement("div");
    row.className = "ta-pred-row";
    ["up", "flat", "down"].forEach(function (dir) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ta-index-button" + (saved && saved.dir === dir ? " active" : "");
      b.textContent = PRED_LABEL[dir];
      b.disabled = graded;
      b.addEventListener("click", function () {
        if (typeof caseSubmitted !== "undefined" && caseSubmitted[i]) return;
        var d = predLoad();
        d[i] = { dir: dir, at: new Date().toISOString(), title: c.title };
        predSave(d);
        renderPredictionPanel();
        var status = $("caseStatus");
        if (status) status.textContent = "予想「" + PRED_LABEL[dir] + "」を記録しました。Q1・Q2に答えて採点すると結果と比べられます。";
      });
      row.appendChild(b);
    });
    host.appendChild(row);
    if (graded) {
      var lock = document.createElement("p");
      lock.className = "small muted";
      lock.textContent = "採点済みのため予想は固定されています（結果を見てから予想を書き換えると、判断の校正にならないためです）。" +
        "もう一度予想からやり直す場合は、下のボタンでこのケースの回答と予想をリセットしてください。";
      host.appendChild(lock);
      var reset = document.createElement("button");
      reset.type = "button";
      reset.className = "ta-index-button";
      reset.textContent = "予想をリセットしてこのケースをやり直す";
      reset.addEventListener("click", function () {
        var d = predLoad();
        delete d[i];
        predSave(d);
        if (typeof caseSubmitted !== "undefined" && caseSubmitted[i]) {
          delete caseSubmitted[i];
          try { localStorage.setItem("ta_v33_case_study", JSON.stringify(caseSubmitted)); } catch (e) {}
        }
        if (typeof window.renderCaseStudy === "function") window.renderCaseStudy();
        else renderPredictionPanel();
      });
      host.appendChild(reset);
    }
  }
  function injectPrediction() {
    var view = $("casestudy");
    if (!view || $("taCasePrediction")) return;
    var panel = document.createElement("div");
    panel.id = "taCasePrediction";
    panel.className = "mini ta-prediction-panel";
    var feedback = $("caseFeedback");
    if (feedback && feedback.parentNode) feedback.parentNode.insertBefore(panel, feedback);
    else view.appendChild(panel);
    var origRender = window.renderCaseStudy;
    if (typeof origRender === "function" && !origRender.__taPred) {
      var wrappedRender = function () {
        var r = origRender();
        renderPredictionPanel();
        return r;
      };
      wrappedRender.__taPred = true;
      window.renderCaseStudy = wrappedRender;
    }
    var origSubmit = window.submitCaseStudy;
    if (typeof origSubmit === "function" && !origSubmit.__taPred) {
      var wrappedSubmit = function () {
        var i = Number(($("caseSelect") || {}).value || 0);
        var pred = predLoad()[i];
        var before = ($("caseFeedback") || {}).innerHTML || "";
        var r = origSubmit();
        var fb = $("caseFeedback");
        if (fb && fb.innerHTML !== before && typeof caseStudies !== "undefined") {
          var actual = caseActualDirection(caseStudies[i]);
          if (actual) {
            var note = document.createElement("div");
            note.className = "mini ta-pred-result";
            if (pred) {
              var hit = pred.dir === actual.dir;
              note.innerHTML = "<b>予想の振り返り：</b>あなたの予想は「" + PRED_LABEL[pred.dir] +
                "」、実際のその後は「" + PRED_LABEL[actual.dir] + "」（終値 " +
                (actual.pct >= 0 ? "+" : "") + actual.pct.toFixed(1) + "%）でした。" +
                (hit ? "方向は合っていました。根拠が再現できるか、反証条件と合わせて確認しましょう。"
                     : "外れたこと自体は失敗ではありません。どの材料を重く見すぎた／軽く見たかをメモすると、次の判断が校正されます。");
            } else {
              note.innerHTML = "<b>予想の振り返り：</b>今回は予想なしでした。次回は採点前に「上がる／横ばい／下がる」を置いてから結果を見ると、判断の校正がしやすくなります（実際のその後は「" +
                PRED_LABEL[actual.dir] + "」、終値 " + (actual.pct >= 0 ? "+" : "") + actual.pct.toFixed(1) + "%）。";
            }
            fb.appendChild(note);
          }
        }
        renderPredictionPanel(); /* lock the prediction once graded */
        return r;
      };
      wrappedSubmit.__taPred = true;
      window.submitCaseStudy = wrappedSubmit;
    }
    renderPredictionPanel();
  }

  /* ---------- chart replay simulator ---------- */
  function seededSeries(seed, drift, vol, shocks, gaps) {
    var s = seed;
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    var bars = [], price = 1000;
    for (var i = 0; i < 48; i++) {
      var shock = shocks && shocks[i] ? shocks[i] : 0;
      var change = drift + (rnd() - 0.5) * 2 * vol + shock;
      /* Overnight gap: some bars open away from the previous close, so a
         stop/take-profit line can be jumped over (see replayAdvance). */
      var open = price * (1 + ((gaps && gaps[i]) || 0));
      var close = Math.max(100, open * (1 + change));
      var high = Math.max(open, close) * (1 + rnd() * vol * 0.7);
      var low = Math.min(open, close) * (1 - rnd() * vol * 0.7);
      bars.push({
        o: Math.round(open), h: Math.round(high), l: Math.round(low), c: Math.round(close),
        v: Math.round(40 + rnd() * 60 + Math.abs(change) * 900)
      });
      price = close;
    }
    return bars;
  }
  /* Fictional series only. Swap `bars` with real delayed data later if the
     user chooses a data source; the engine below only reads OHLCV arrays. */
  var REPLAY_SCENARIOS = {
    trend: {
      label: "トレンド型（架空）",
      desc: "上昇基調の中で押し目が入る架空系列。トレンドフォローと押し目の見分けの練習に。",
      bars: seededSeries(12345, 0.006, 0.012, { 18: -0.035, 19: -0.02, 34: -0.03 }, { 18: -0.02, 34: -0.015 })
    },
    range: {
      label: "レンジ型（架空）",
      desc: "横ばいが続き、終盤に放れる架空系列。待つ判断と終値の定着確認の練習に。",
      bars: seededSeries(777, 0.0005, 0.010, { 40: 0.045, 41: 0.03, 42: -0.02 }, { 40: 0.03 })
    },
    crash: {
      label: "急変型（架空）",
      desc: "上昇後に寄り付きギャップを伴って急落し、戻りが鈍い架空系列。損切りラインと数量管理の練習に。",
      bars: seededSeries(2026, 0.005, 0.013, { 26: -0.07, 27: -0.05, 28: 0.02, 36: -0.04 }, { 26: -0.045, 36: -0.02 })
    }
  };
  var replay = null;
  var OFFICIAL_PROGRESS_KEY = "ta_v1_official_replay_progress";
  var TERMINAL_PROGRESS = { abandoned: 1, "no-decision": 1, completed: 1, stale: 1 };
  function loadOfficialProgressStore() {
    var rawText = null, raw = null;
    try {
      rawText = localStorage.getItem(OFFICIAL_PROGRESS_KEY);
      raw = JSON.parse(rawText || "null");
    } catch (e) {}
    var clean = window.TAGame && window.TAGame.sanitizeOfficialProgressStore
      ? window.TAGame.sanitizeOfficialProgressStore(raw)
      : { version: 1, challenges: {}, last: null };
    /* Persist the cleaned store so malformed active progress is converted
       to a minimal stale record once, instead of being re-read (and
       potentially crashing the simulator) on every load. */
    try {
      var cleanText = JSON.stringify(clean);
      if (rawText !== null && rawText !== cleanText) {
        localStorage.setItem(OFFICIAL_PROGRESS_KEY, cleanText);
      }
    } catch (e) {}
    return clean;
  }
  function saveOfficialProgressStore(store) {
    var clean = window.TAGame && window.TAGame.sanitizeOfficialProgressStore
      ? window.TAGame.sanitizeOfficialProgressStore(store) : store;
    try { localStorage.setItem(OFFICIAL_PROGRESS_KEY, JSON.stringify(clean)); } catch (e) {}
    return clean;
  }
  function officialProgressKey(season, id) { return season + ":" + id; }
  function getOfficialProgress(season, id) {
    return loadOfficialProgressStore().challenges[officialProgressKey(season, id)] || null;
  }
  function adoptStoredTerminal(progress) {
    if (!replay || !progress) return;
    replay.official = false;
    replay.officialStarted = false;
    replay.officialStatus = progress.status;
  }
  function snapshotOfficialProgress(status) {
    if (!replay || replay.scenario === "csv") return false;
    var store = loadOfficialProgressStore();
    var key = officialProgressKey(replay.season, replay.challengeId);
    var existing = store.challenges[key];
    /* Multi-tab guard: a terminal state written by another tab (abandoned /
       completed / no-decision / stale) is never overwritten by this tab's
       older in-memory run, and a different active run is left alone. */
    if (existing && TERMINAL_PROGRESS[existing.status]) {
      adoptStoredTerminal(existing);
      return false;
    }
    if (existing && existing.status === "active" && existing.runId !== replay.runId) {
      replay.official = false;
      replay.officialStarted = false;
      replay.officialStatus = "stale";
      return false;
    }
    if (!existing && status === "active" && replay.officialSnapshotSaved) {
      /* The saved progress disappeared after this run started (another tab
         cleared/voided it): do not resurrect it as official. */
      replay.official = false;
      replay.officialStarted = false;
      replay.officialStatus = "stale";
      return false;
    }
    store.challenges[key] = TERMINAL_PROGRESS[status]
      ? {
          status: status, challengeId: replay.challengeId, season: replay.season,
          runId: replay.runId, updatedAt: new Date().toISOString()
        }
      : {
          status: status, challengeId: replay.challengeId, season: replay.season,
          startCash: replay.startCash, ledgerBalanceAtStart: replay.ledgerBalanceAtStart,
          ledgerEntriesAtStart: replay.ledgerEntriesAtStart, runId: replay.runId,
          index: replay.index, cash: replay.cash, realized: replay.realized,
          position: replay.position, trades: replay.trades, skips: replay.skips,
          logs: replay.logs.slice(0, 30), equity: replay.equity,
          pendingWarning: replay.pendingWarning,
          updatedAt: new Date().toISOString()
        };
    store.last = key;
    var saved = saveOfficialProgressStore(store);
    var savedEntry = saved.challenges[key];
    if (status === "active") {
      if (!savedEntry || savedEntry.status !== "active" || savedEntry.runId !== replay.runId) {
        replay.official = false;
        replay.officialStarted = false;
        replay.officialStatus = "stale";
        return false;
      }
      replay.officialSnapshotSaved = true;
    }
    return true;
  }
  function markOfficialProgress(status, season, id, extra) {
    var store = loadOfficialProgressStore();
    var key = officialProgressKey(season, id);
    var existing = store.challenges[key];
    if (existing && TERMINAL_PROGRESS[existing.status]) return existing;
    store.challenges[key] = {
      status: status, challengeId: id, season: season,
      runId: extra && extra.runId ? extra.runId
        : existing && existing.runId ? existing.runId : "invalid-progress",
      updatedAt: new Date().toISOString()
    };
    store.last = key;
    return saveOfficialProgressStore(store).challenges[key];
  }
  function contextAt(bars, i) {
    var from = Math.max(0, i - 9);
    var first = bars[from].c, last = bars[i].c;
    var prev = i > 0 ? bars[i - 1].c : last;
    var vols = bars.slice(from, i + 1).map(function (b) { return b.v || 0; });
    var avgVol = vols.length ? vols.reduce(function (a, b) { return a + b; }, 0) / vols.length : 0;
    return {
      trendPct: first ? (last / first - 1) * 100 : 0,
      lastMovePct: prev ? (last / prev - 1) * 100 : 0,
      volumeRatio: avgVol > 0 ? (bars[i].v || 0) / avgVol : null
    };
  }
  function contextMatches(actual, expected) {
    if (!actual || !expected) return false;
    if (Math.abs(actual.trendPct - expected.trendPct) > 0.01) return false;
    if (Math.abs(actual.lastMovePct - expected.lastMovePct) > 0.01) return false;
    if (actual.volumeRatio == null || expected.volumeRatio == null) {
      return actual.volumeRatio == null && expected.volumeRatio == null;
    }
    return Math.abs(actual.volumeRatio - expected.volumeRatio) <= 0.01;
  }
  /* Exact restore validation against the known fictional scenario. The
     game layer has already sanitized types/ranges/consistency; here the
     entry/exit prices, decision contexts and equity tail must also match
     the actual bars, otherwise the challenge falls back to practice. */
  function validRestoredProgress(p, id, season) {
    if (!p || p.status !== "active" || p.challengeId !== id || p.season !== season) return false;
    var bars = REPLAY_SCENARIOS[id] ? REPLAY_SCENARIOS[id].bars : [];
    if (!bars.length || p.index < 9 || p.index >= bars.length) return false;
    if (p.startCash !== p.ledgerBalanceAtStart) return false;
    if (p.equity.length !== p.index - 8) return false;
    var lastTradeEntry = -1;
    for (var ti = 0; ti < p.trades.length; ti++) {
      var t = p.trades[ti];
      if (t.entryIndex < lastTradeEntry) return false;
      lastTradeEntry = t.entryIndex;
      if (t.entry !== bars[t.entryIndex].c) return false;
      var exitIndex = t.entryIndex + t.holdingBars;
      if (exitIndex > p.index) return false;
      if (t.exitPrice < bars[exitIndex].l - 1 || t.exitPrice > bars[exitIndex].h + 1) return false;
      if (!contextMatches(t.context, contextAt(bars, t.entryIndex))) return false;
    }
    var lastSkip = -1;
    for (var si = 0; si < p.skips.length; si++) {
      var sk = p.skips[si];
      if (sk.index <= lastSkip && !(sk.index === p.index && lastSkip === p.index)) return false;
      lastSkip = sk.index;
      if (!contextMatches(sk, contextAt(bars, sk.index))) return false;
    }
    if (p.position) {
      var pos = p.position;
      if (pos.entry !== bars[pos.decision.entryIndex].c) return false;
      if (!contextMatches(pos.decision.context, contextAt(bars, pos.decision.entryIndex))) return false;
    }
    if (p.pendingWarning != null) {
      var parts = String(p.pendingWarning).split("|");
      if ((parts[0] !== "long" && parts[0] !== "short") ||
          Number(parts[parts.length - 1]) !== p.index) return false;
    }
    var price = bars[p.index].c;
    var equityNow = p.cash + (p.position
      ? (p.position.side === "long" ? price - p.position.entry
                                    : p.position.entry - price) * p.position.qty
      : 0);
    if (Math.abs(p.equity[p.equity.length - 1] - equityNow) > 2) return false;
    return true;
  }
  function replayDefault(scenarioId, custom) {
    var id = scenarioId || "trend";
    var game = window.TAGame;
    var season = game ? game.season() : 1;
    var balance = game ? game.balance() : 1000000;
    var available = id !== "csv" && game && game.isOfficialAvailable("replay", id);
    var progress = id !== "csv" ? getOfficialProgress(season, id) : null;
    var base = {
      scenario: id, index: 9, cash: 1000000, startCash: 1000000,
      realized: 0, position: null, logs: [], equity: [1000000],
      finished: false, custom: custom || null,
      official: false, officialStarted: false, officialSnapshotSaved: false,
      officialStatus: "practice",
      challengeId: id, season: season,
      ledgerBalanceAtStart: null, ledgerEntriesAtStart: null,
      trades: [], skips: [], pendingWarning: null, recorded: false,
      runId: "replay-" + id + "-" + Date.now() + "-" + Math.floor(Math.random() * 1e6)
    };
    if (id === "csv" || !game) return base;
    if (progress && progress.status !== "active") {
      /* Abandoned / no-decision / completed / stale: practice only, forever
         for this season. Seeing the future can never re-arm the challenge. */
      base.officialStatus = progress.status;
      return base;
    }
    if (progress && progress.status === "active") {
      var ledgerNow = game.load();
      var fingerprintOk = progress.ledgerBalanceAtStart === balance &&
        progress.startCash === balance &&
        progress.ledgerEntriesAtStart === ledgerNow.entries.length;
      if (!available || !validRestoredProgress(progress, id, season) || !fingerprintOk) {
        markOfficialProgress("stale", season, id, { runId: progress.runId || base.runId });
        base.officialStatus = "stale";
        return base;
      }
      base.index = progress.index;
      base.cash = progress.cash;
      base.startCash = progress.startCash;
      base.realized = progress.realized;
      base.position = progress.position || null;
      base.logs = progress.logs;
      base.equity = progress.equity;
      base.trades = progress.trades;
      base.skips = progress.skips;
      base.pendingWarning = progress.pendingWarning || null;
      base.runId = progress.runId;
      base.official = true;
      base.officialStarted = true;
      base.officialSnapshotSaved = true;
      base.officialStatus = "active";
      base.ledgerBalanceAtStart = progress.ledgerBalanceAtStart;
      base.ledgerEntriesAtStart = progress.ledgerEntriesAtStart;
      return base;
    }
    if (available) {
      base.official = true;
      base.officialStatus = "ready";
      base.startCash = balance;
      base.cash = balance;
      base.equity = [balance];
    }
    return base;
  }
  function replayDecisionCount() {
    if (!replay) return 0;
    return replay.trades.length + replay.skips.length + (replay.position ? 1 : 0);
  }
  function invalidateOfficialReplay(status, message) {
    if (!replay || !replay.official) return;
    var saved = snapshotOfficialProgress(status);
    if (saved || replay.official) {
      replay.official = false;
      replay.officialStarted = false;
      replay.officialStatus = status;
    }
    var msg = $("taReplayMessage");
    if (msg && message) msg.textContent = message;
  }
  /* Re-validate season/balance and the stored progress immediately before
     display and every official operation. A not-yet-started candidate
     always picks up the current balance; an active challenge whose ledger
     changed underneath it (daily result, season restart), or whose stored
     progress was terminated by another tab, is voided to practice instead
     of recording against stale funds. A practice run that has already
     seen future bars can never be upgraded to official. */
  function refreshReplayOfficialContext() {
    if (!replay || replay.scenario === "csv" || replay.finished || !window.TAGame) return;
    var game = window.TAGame;
    var season = game.season(), balance = game.balance();
    if (replay.officialStarted) {
      var stored = getOfficialProgress(replay.season, replay.challengeId);
      if (!stored || stored.status !== "active" || stored.runId !== replay.runId) {
        var status = stored && TERMINAL_PROGRESS[stored.status] ? stored.status : "stale";
        replay.official = false;
        replay.officialStarted = false;
        replay.officialStatus = status;
        var msg = $("taReplayMessage");
        if (msg) {
          msg.textContent = "別のタブで公式挑戦の状態が変わったため、このタブの挑戦は練習モードに切り替わりました。" +
            "古いタブから公式記録を作ることはできません。";
        }
        return;
      }
      var entriesNow = game.load().entries.length;
      if (season !== replay.season || balance !== replay.ledgerBalanceAtStart ||
          entriesNow !== replay.ledgerEntriesAtStart) {
        invalidateOfficialReplay("stale",
          "公式挑戦中に公式資金・シーズンが変わったため、この挑戦は練習モードに切り替わりました。" +
          "古い開始資金のまま公式記録を作ることはできません。");
      }
      return;
    }
    var untouched = replay.index === 9 && !replay.position &&
      replay.trades.length === 0 && replay.skips.length === 0 && replay.logs.length === 0;
    if (!untouched) return;
    var fresh = replayDefault(replay.scenario, replay.custom);
    if (fresh.officialStarted || TERMINAL_PROGRESS[fresh.officialStatus]) {
      replay = fresh;
      return;
    }
    replay.official = fresh.official;
    replay.officialStatus = fresh.officialStatus;
    replay.season = fresh.season;
    replay.startCash = fresh.startCash;
    replay.cash = fresh.cash;
    replay.equity = fresh.equity;
  }
  function startOfficialReplayIfNeeded() {
    if (!replay || replay.scenario === "csv" || replay.finished) return false;
    refreshReplayOfficialContext();
    if (!replay.official) return false;
    if (replay.officialStarted) return true;
    var game = window.TAGame;
    var stored = getOfficialProgress(game.season(), replay.challengeId);
    if (stored && TERMINAL_PROGRESS[stored.status]) {
      adoptStoredTerminal(stored);
      return false;
    }
    if (stored && stored.status === "active" && stored.runId !== replay.runId) {
      replay = replayDefault(replay.scenario, replay.custom);
      return !!replay.officialStarted;
    }
    replay.season = game.season();
    replay.startCash = game.balance();
    replay.cash = replay.startCash;
    replay.equity = [replay.startCash];
    replay.ledgerBalanceAtStart = replay.startCash;
    replay.ledgerEntriesAtStart = game.load().entries.length;
    replay.officialStarted = true;
    replay.officialStatus = "active";
    if (!snapshotOfficialProgress("active")) return false;
    return true;
  }
  function saveReplayProgressIfOfficial() {
    if (replay && replay.official && replay.officialStarted && !replay.finished) {
      return snapshotOfficialProgress("active");
    }
    return false;
  }
  function replayContext() {
    return contextAt(replayBars(), replay.index);
  }
  function replayBars() {
    if (replay.scenario === "csv" && replay.custom) return replay.custom.bars;
    return REPLAY_SCENARIOS[replay.scenario].bars;
  }
  function replayIsCsv() { return replay && replay.scenario === "csv" && replay.custom; }
  /* Fictional series are priced in yen; imported CSV values are shown as-is
     (the unit is whatever the file uses), so no currency suffix is added. */
  function fmtPrice(v) {
    var n = Number(v);
    var txt = n.toLocaleString("ja-JP", { maximumFractionDigits: 2 });
    return replayIsCsv() ? txt : txt + "円";
  }
  function replayPrice() { return replayBars()[replay.index].c; }
  function replayEquity() {
    var p = replay.position;
    if (!p) return replay.cash;
    var diff = p.side === "long" ? replayPrice() - p.entry : p.entry - replayPrice();
    return replay.cash + diff * p.qty;
  }
  function replayLog(text) { replay.logs.unshift(text); }
  function replayClose(price, reason) {
    var p = replay.position;
    if (!p) return;
    var diff = p.side === "long" ? price - p.entry : p.entry - price;
    var pl = diff * p.qty;
    replay.cash += pl;
    replay.realized += pl;
    if (p.decision) {
      p.decision.pl = Math.round(pl);
      p.decision.exitPrice = price;
      p.decision.exitReason = reason;
      p.decision.holdingBars = Math.max(0, replay.index - p.decision.entryIndex);
      p.decision.exitType = reason.indexOf("ギャップ") >= 0
        ? (reason.indexOf("損切り") >= 0 ? "gap-stop" : "gap-tp")
        : reason.indexOf("損切り") >= 0 ? "stop"
        : reason.indexOf("利確") >= 0 ? "tp"
        : reason.indexOf("最終足") >= 0 ? "final" : "manual";
      replay.trades.push(p.decision);
    }
    replayLog((replay.index + 1) + "本目：" + (p.side === "long" ? "買い" : "売り") + "ポジションを" +
      reason + "で決済（" + p.qty + "株、" + fmtPrice(p.entry) + "→" + fmtPrice(price) + "、損益 " +
      (pl >= 0 ? "+" : "") + Math.round(pl).toLocaleString("ja-JP") + "円）");
    replay.position = null;
    saveReplayProgressIfOfficial();
    var msgEl = $("taReplayMessage");
    if (msgEl) {
      msgEl.textContent = "決済しました（損益 " + (pl >= 0 ? "+" : "") +
        Math.round(pl).toLocaleString("ja-JP") + "円）。根拠どおりに動いたか、反証条件を守れたかを振り返ってから、次の判断に進みましょう。";
    }
  }
  function replayAdvance() {
    if (!replay || replay.finished) return;
    startOfficialReplayIfNeeded();
    var bars = replayBars();
    if (replay.index >= bars.length - 1) { replayFinish(); return; }
    replay.index++;
    var bar = bars[replay.index];
    var p = replay.position;
    if (p) {
      /* Gap-through fills at the bar open, not the line price: a stop does
         not guarantee the line price when price jumps over it overnight.
         If both lines are touched in one bar, the stop wins (conservative). */
      if (p.side === "long") {
        if (p.stop && bar.o <= p.stop) replayClose(bar.o, "損切りラインを飛び越えるギャップ（始値で約定）");
        else if (p.stop && bar.l <= p.stop) replayClose(p.stop, "損切りライン到達");
        else if (p.tp && bar.o >= p.tp) replayClose(bar.o, "利確ラインを飛び越えるギャップ（始値で約定）");
        else if (p.tp && bar.h >= p.tp) replayClose(p.tp, "利確ライン到達");
      } else {
        if (p.stop && bar.o >= p.stop) replayClose(bar.o, "損切りラインを飛び越えるギャップ（始値で約定）");
        else if (p.stop && bar.h >= p.stop) replayClose(p.stop, "損切りライン到達");
        else if (p.tp && bar.o <= p.tp) replayClose(bar.o, "利確ラインを飛び越えるギャップ（始値で約定）");
        else if (p.tp && bar.l <= p.tp) replayClose(p.tp, "利確ライン到達");
      }
    }
    replay.equity.push(replayEquity());
    if (replay.index >= bars.length - 1) replayFinish();
    else saveReplayProgressIfOfficial();
    renderReplay();
  }
  function replayFinish() {
    if (replay.finished && replay.summary) return;
    refreshReplayOfficialContext();
    if (replay.position) replayClose(replayPrice(), "最終足");
    replay.finished = true;
    var peak = replay.startCash || 1000000, maxDd = 0;
    replay.equity.forEach(function (v) {
      peak = Math.max(peak, v);
      maxDd = Math.max(maxDd, (peak - v) / peak * 100);
    });
    var trades = replay.trades.length;
    var decisions = trades + replay.skips.length;
    var noDecision = decisions === 0;
    var review = window.TAGame ? window.TAGame.scoreReplay({
      trades: replay.trades, skips: replay.skips, realized: replay.realized
    }) : null;
    var officialAttempted = !!replay.official;
    var officialResult = null;
    if (window.TAGame && !replay.recorded) {
      replay.recorded = true;
      if (replay.official && noDecision) {
        /* Advancing to the end without trading or explicitly skipping is not
           an official judgement: no ledger entry, no XP, no badge, and the
           challenge is consumed so the revealed future cannot be reused. */
        snapshotOfficialProgress("no-decision");
        replay.officialStatus = "no-decision";
      } else if (replay.official) {
        officialResult = window.TAGame.recordOfficial({
          kind: "replay", challengeId: replay.challengeId,
          label: "リプレイ公式：" + REPLAY_SCENARIOS[replay.scenario].label,
          delta: Math.round(replay.cash - replay.startCash),
          score: review ? review.score : null,
          expectedSeason: replay.season,
          expectedBalance: replay.ledgerBalanceAtStart,
          expectedRunId: replay.runId,
          meta: {
            trades: trades, skips: replay.skips.length,
            quadrant: review ? review.quadrant : null, review: review
          }
        });
        if (officialResult && officialResult.recorded) {
          snapshotOfficialProgress("completed");
          replay.officialStatus = "completed";
        } else {
          snapshotOfficialProgress("stale");
          replay.officialStatus = "stale";
        }
      }
      window.TAGame.recordReview({
        runId: replay.runId, at: new Date().toISOString(),
        scenario: replay.scenario,
        official: !!(officialResult && officialResult.recorded),
        score: review ? review.score : null,
        categories: review ? review.categories : null,
        realized: Math.round(replay.realized),
        trades: trades, skips: replay.skips.length, noDecision: noDecision
      });
    }
    var record = {
      at: new Date().toISOString(),
      scenario: replayIsCsv() ? "csv:" + replay.custom.meta.name : replay.scenario,
      finalEquity: Math.round(replay.cash), realized: Math.round(replay.realized),
      trades: trades, skips: replay.skips.length, noDecision: noDecision,
      maxDrawdownPct: Math.round(maxDd * 10) / 10,
      startCash: replay.startCash,
      official: !!(officialResult && officialResult.recorded),
      officialAttempted: officialAttempted,
      officialStatus: replay.officialStatus,
      officialRecorded: !!(officialResult && officialResult.recorded),
      review: review
    };
    try {
      var hist = JSON.parse(localStorage.getItem("ta_v1_replay_history") || "[]");
      if (!Array.isArray(hist)) hist = [];
      hist.unshift(record);
      localStorage.setItem("ta_v1_replay_history", JSON.stringify(hist.slice(0, 20)));
    } catch (e) {}
    replay.summary = record;
  }
  function drawReplayChart() {
    var svg = $("taReplayChart");
    if (!svg || !replay) return;
    var all = replayBars();
    var start = Math.max(0, replay.index + 1 - 60);
    var bars = all.slice(start, replay.index + 1);
    var W = 760, H = 300, L = 48, R = 16, T = 14, B = 26;
    var vals = [];
    bars.forEach(function (b) { vals.push(b.h, b.l); });
    if (replay.position) {
      vals.push(replay.position.entry);
      if (replay.position.stop) vals.push(replay.position.stop);
      if (replay.position.tp) vals.push(replay.position.tp);
    }
    var mn = Math.min.apply(null, vals) * 0.99, mx = Math.max.apply(null, vals) * 1.01;
    var y = function (v) { return T + (mx - v) / (mx - mn) * (H - T - B); };
    var step = (W - L - R) / Math.max(48, bars.length);
    var out = "";
    for (var g = 0; g < 5; g++) {
      var yy = T + g * (H - T - B) / 4;
      out += '<line x1="' + L + '" y1="' + yy + '" x2="' + (W - R) + '" y2="' + yy +
        '" stroke="#E7D8C3"/><text x="4" y="' + (yy + 4) + '" fill="#4E6076" font-size="10">' +
        (mx >= 100 ? Math.round(mx - (mx - mn) * g / 4)
                   : (mx - (mx - mn) * g / 4).toFixed(2)) + "</text>";
    }
    bars.forEach(function (b, i) {
      var x = L + step * (i + 0.5);
      var up = b.c >= b.o, col = up ? "#17A589" : "#E05B4B";
      var top = Math.min(y(b.o), y(b.c));
      var h = Math.max(2, Math.abs(y(b.o) - y(b.c)));
      out += '<line x1="' + x + '" y1="' + y(b.h) + '" x2="' + x + '" y2="' + y(b.l) +
        '" stroke="' + col + '" stroke-width="1.6"/><rect x="' + (x - step * 0.32) + '" y="' + top +
        '" width="' + (step * 0.64) + '" height="' + h + '" fill="' + col + '" rx="1"/>';
    });
    function priceLine(v, color, label) {
      if (!v) return "";
      return '<line x1="' + L + '" y1="' + y(v) + '" x2="' + (W - R) + '" y2="' + y(v) +
        '" stroke="' + color + '" stroke-width="1.6" stroke-dasharray="6 4"/><text x="' + (W - R - 64) +
        '" y="' + (y(v) - 4) + '" font-size="11" font-weight="bold" fill="' + color + '">' + label + " " + fmtPrice(v) + "</text>";
    }
    if (replay.position) {
      out += priceLine(replay.position.entry, "#2563A8", "建値");
      out += priceLine(replay.position.stop, "#C0392B", "損切り");
      out += priceLine(replay.position.tp, "#177A4C", "利確");
    }
    svg.innerHTML = out;
  }
  function renderReplay() {
    if (!replay || !$("taReplayPanel")) return;
    refreshReplayOfficialContext();
    drawReplayChart();
    var bars = replayBars();
    var price = replayPrice();
    var p = replay.position;
    var unreal = p ? ((p.side === "long" ? price - p.entry : p.entry - price) * p.qty) : 0;
    $("taReplayStatus").innerHTML =
      "<b>" + (replay.index + 1) + " / " + bars.length + "本目</b>" +
      (replayIsCsv() && bars[replay.index].d ? "（" + esc(bars[replay.index].d) + "）" : "") +
      "　現在価格" + (replayIsCsv() ? "（CSV）" : "（架空）") + "：" +
      fmtPrice(price) + "　仮想資産合計：" +
      Math.round(replayEquity()).toLocaleString("ja-JP") + "円　確定損益：" +
      (replay.realized >= 0 ? "+" : "") + Math.round(replay.realized).toLocaleString("ja-JP") + "円" +
      (p ? "<br>保有：" + (p.side === "long" ? "買い" : "売り") + " " + p.qty + "株 @ " + fmtPrice(p.entry) +
        "　評価損益：" + (unreal >= 0 ? "+" : "") + Math.round(unreal).toLocaleString("ja-JP") + "円" +
        (p.stop ? "　損切り：" + fmtPrice(p.stop) : "") + (p.tp ? "　利確：" + fmtPrice(p.tp) : "")
        : (replay.finished ? "<br>終了しました。下の振り返りを確認しましょう。"
                           : "<br>保有なし。買い／売り／見送りを選んでください。"));
    $("taReplayLog").innerHTML = replay.logs.length
      ? replay.logs.slice(0, 10).map(function (l) { return '<div class="termrow">' + esc(l) + "</div>"; }).join("")
      : '<p class="muted">まだ判断の記録はありません。</p>';
    var done = 0;
    try { done = (JSON.parse(localStorage.getItem("ta_v14_done") || "[]") || []).length; } catch (e) {}
    var officialEl = $("taReplayOfficial");
    if (officialEl) {
      officialEl.innerHTML = replay.finished && replay.officialStatus === "completed"
        ? "<b>公式挑戦完了：</b>このシナリオの公式記録はプロフィールの台帳へ反映済みです。" +
          "同じシナリオの再挑戦は練習モードになり、公式資金には二重計上されません。"
        : replay.finished && replay.officialStatus === "no-decision"
          ? "<b>公式挑戦終了（無判断完走）：</b>取引も明示的な見送りもなかったため、" +
            "公式記録・XP・バッジの対象外です。今シーズンのこのシナリオは練習モードになります。"
          : replay.finished && replay.officialStatus === "stale"
            ? "<b>公式判定は無効：</b>挑戦中に公式資金・シーズンが変わったため、" +
              "この結果は公式資金に反映されていません。再挑戦は練習モードです。"
            : replay.official
        ? "<b>公式挑戦モード：</b>開始資金はプロフィール残高 " +
          Math.round(replay.startCash).toLocaleString("ja-JP") +
          "円（シーズン" + replay.season + "）です。このシナリオの初回完了だけ、損益が公式資金に反映されます。" +
          (replay.officialStarted
            ? "進行状態は保存されており、リロードや画面遷移後も同じ場所から再開します。" +
              "途中で「最初から」を選ぶと公式挑戦の放棄として確定します。" +
              "挑戦中にデイリー判断やシーズン再開始で公式資金が変わると、公式判定は無効になります。"
            : "最初の判断（買う／売る／見送る／次の足へ）で公式挑戦が開始し、進行状態が保存されます。" +
              "取引も見送りも選ばずに最後まで進めた場合は、公式記録・XP・バッジの対象になりません。")
        : "<b>練習モード：</b>" + (replayIsCsv()
            ? "CSV取り込みは、結果を知っている可能性があるため公式資金には反映されません。"
            : replay.officialStatus === "abandoned"
              ? "このシナリオの公式挑戦は放棄済みのため、今シーズンは練習として扱い、公式資金には反映されません。"
              : replay.officialStatus === "no-decision"
                ? "このシナリオは無判断完走で公式挑戦を消費済みのため、今シーズンは練習として扱います。"
                : replay.officialStatus === "stale"
                  ? "公式挑戦中に公式資金・シーズンが変わったため、この挑戦は練習に切り替わりました。"
                  : "このシナリオは公式記録済みのため、再挑戦は練習として扱い、公式資金には反映されません。") +
          "開始資金は練習用100万円です。";
    }
    $("taReplayMode").textContent = done >= 41
      ? "実践モード開放中（全41レッスン完了）。卒業後の判断練習として使ってください。"
      : "練習版として試せます（レッスン進捗 " + done + " / 41）。全レッスン完了後は「実践モード」として推奨表示になります。";
    var summary = $("taReplaySummary");
    if (replay.finished && replay.summary) {
      summary.innerHTML = "<b>終了後の振り返り</b><br>最終仮想資産：" +
        replay.summary.finalEquity.toLocaleString("ja-JP") + "円（確定損益 " +
        (replay.summary.realized >= 0 ? "+" : "") + replay.summary.realized.toLocaleString("ja-JP") +
        "円、決済" + replay.summary.trades + "回、最大ドローダウン約" + replay.summary.maxDrawdownPct + "%）。" +
        (replay.summary.officialRecorded
          ? "<br><b>公式資金へ反映済み：</b>プロフィールの台帳に記録しました（同じシナリオの再挑戦では二重計上されません）。"
          : replay.summary.noDecision && replay.summary.officialAttempted
            ? "<br><b>無判断完走：</b>取引も明示的な見送りもなかったため、公式記録・XP・バッジの対象外です。" +
              "未来を見た後で公式挑戦をやり直すことはできないため、今シーズンのこのシナリオは練習モードになります。"
            : replay.summary.officialAttempted
              ? "<br><b>公式判定は無効：</b>挑戦中に公式資金・シーズンが変わったため、公式資金には反映されていません。"
              : "<br><b>練習モード：</b>この結果は公式資金に反映されていません。") +
        (replay.summary.review && window.TAGame
          ? window.TAGame.reviewHtml(replay.summary.review, { csv: replayIsCsv() })
          : "<br>損益の数字より、根拠・反証条件・数量をジャーナルで確認しましょう。") +
        "<p class=\"small muted\">成績と台帳はこのブラウザに保存され、バックアップにも含まれます。</p>";
      summary.hidden = false;
      summary.querySelectorAll("[data-game-mascot]").forEach(function (el) {
        if (window.taMascotSvg) el.innerHTML = window.taMascotSvg[el.dataset.gameMascot]();
      });
    } else {
      summary.hidden = true;
    }
    ["taReplayBuy", "taReplaySell", "taReplaySkip", "taReplayNext", "taReplayClose"].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = replay.finished;
    });
  }
  function replayEnter(side) {
    if (!replay || replay.finished) return;
    refreshReplayOfficialContext();
    var msg = $("taReplayMessage");
    if (replay.position) {
      msg.textContent = "すでにポジションがあります。決済してから次の判断に進みましょう。";
      return;
    }
    var qty = Math.floor(Number(($("taReplayQty") || {}).value) || 0);
    var reason = (($("taReplayReason") || {}).value || "").trim();
    if (qty < 1) { msg.textContent = "株数は1以上の整数で入力してください。"; return; }
    if (reason.length < 8) { msg.textContent = "エントリー根拠を8文字以上で具体的に書いてから入りましょう（後で振り返るためです）。"; return; }
    var price = replayPrice();
    /* cash already includes realized P/L (settled on close), so the cap is
       plain cash. Shorts are capped the same way: in real margin trading
       you must post collateral, so this practice limits the position value
       to the virtual cash acting as margin. */
    if (qty * price > replay.cash) {
      msg.textContent = side === "long"
        ? "仮想現金（" + Math.round(replay.cash).toLocaleString("ja-JP") + "円）に対して数量が大きすぎます。ポジションサイズを下げましょう。"
        : "空売りは借りた株を売る取引で、実際の信用取引では証拠金を預ける必要があります。この練習では、建玉金額が仮想現金（証拠金として扱う " +
          Math.round(replay.cash).toLocaleString("ja-JP") + "円）を超える空売りはできません。数量を下げましょう。";
      return;
    }
    var stopRaw = (($("taReplayStopPct") || {}).value || "").trim();
    var tpRaw = (($("taReplayTpPct") || {}).value || "").trim();
    var stopPct = stopRaw === "" ? 0 : Number(stopRaw);
    var tpPct = tpRaw === "" ? 0 : Number(tpRaw);
    if (!(stopPct >= 0 && stopPct <= 50) || !(tpPct >= 0 && tpPct <= 50)) {
      msg.textContent = "損切り・利確ラインは建値から0%（未設定）〜50%以下で設定してください。" +
        "50%を超える損切り幅は、1回の取引で資産の半分近くを失う設計になり、ライン価格も現実的でなくなります。";
      return;
    }
    var roundPrice = function (v) { return price >= 100 ? Math.round(v) : Math.round(v * 100) / 100; };
    var stop = stopPct > 0 ? roundPrice(side === "long" ? price * (1 - stopPct / 100) : price * (1 + stopPct / 100)) : null;
    var tp = tpPct > 0 ? roundPrice(side === "long" ? price * (1 + tpPct / 100) : price * (1 - tpPct / 100)) : null;
    var equityNow = replayEquity();
    var riskYen = stop ? Math.abs(price - stop) * qty : qty * price;
    var riskPct = equityNow > 0 ? riskYen / equityNow * 100 : 999;
    var positionPct = equityNow > 0 ? qty * price / equityNow * 100 : 999;
    var ctx = replayContext();
    var warnings = [];
    if (!stop) warnings.push("損切りラインが未設定です。反証条件（どこで見立てを捨てるか）が決まっていません");
    if (!tp) warnings.push("利確ラインが未設定です。出口の目安がないと、利益を伸ばす判断が感情に寄ります");
    if (stopPct > 0 && tpPct > 0 && tpPct / stopPct < 1) warnings.push("リスクリワード比が1未満です。勝率が高くないと期待値が苦しくなります");
    if (riskPct > 5) warnings.push("想定最大損失が資産の約" + riskPct.toFixed(1) + "%あります。1回の失敗で大きく減るサイズです");
    else if (riskPct > 2) warnings.push("想定最大損失が資産の約" + riskPct.toFixed(1) + "%あります。通常は1〜2%以内から検討します");
    if (positionPct > 80) warnings.push("建玉金額が資産の約" + positionPct.toFixed(0) + "%を占めています。集中しすぎていないか確認しましょう");
    if (side === "long" && ctx.lastMovePct > 4) warnings.push("直近の足で急騰しています。飛び乗りになっていないか、押し目を待つ選択肢も考えましょう");
    if (side === "short" && ctx.lastMovePct < -4) warnings.push("直近の足で急落しています。底値圏への空売りになっていないか確認しましょう");
    if (side === "long" && ctx.trendPct < -5) warnings.push("直近10本は下落基調です。逆張りなら反証条件を特に明確にしましょう");
    if (side === "short" && ctx.trendPct > 5) warnings.push("直近10本は上昇基調です。逆張りなら反証条件を特に明確にしましょう");
    var signature = [side, qty, reason, stopPct, tpPct, replay.index].join("|");
    if (warnings.length && replay.pendingWarning !== signature) {
      startOfficialReplayIfNeeded();
      replay.pendingWarning = signature;
      saveReplayProgressIfOfficial();
      msg.innerHTML = "<b>陰線ちゃんの確認：</b>" + warnings.map(esc).join("。") +
        "。それでも入る場合は、同じ内容でもう一度ボタンを押してください（警告を無視した記録は判断レビューに反映されます）。";
      return;
    }
    var warningsIgnored = warnings.length && replay.pendingWarning === signature ? warnings.length : 0;
    replay.pendingWarning = null;
    startOfficialReplayIfNeeded();
    replay.position = {
      side: side, qty: qty, entry: price, stop: stop, tp: tp, reason: reason,
      decision: {
        side: side, qty: qty, entry: price, entryIndex: replay.index,
        reason: reason, stopPct: stopPct, tpPct: tpPct,
        riskYen: Math.round(riskYen), riskPct: riskPct, positionPct: positionPct,
        warningsIgnored: warningsIgnored, context: ctx
      }
    };
    replayLog((replay.index + 1) + "本目：" + (side === "long" ? "買い" : "売り") + " " + qty + "株 @ " +
      fmtPrice(price) + "（想定最大損失 約" + riskYen.toLocaleString("ja-JP") + "円＝資産の約" +
      (riskYen / replayEquity() * 100).toFixed(1) + "%）根拠：" + reason);
    msg.textContent = "ポジションを持ちました。" + (stop || tp
      ? "損切り・利確ラインに触れるか、次の足で確認しましょう。"
      : "ライン未設定のため、反証条件に触れたら自分で決済する規律が必要です。");
    saveReplayProgressIfOfficial();
    renderReplay();
  }
  /* ---------- CSV import for chart replay ----------
     Parses a user-supplied OHLCV file entirely in the browser (nothing is
     uploaded). Accepts header/no-header, Japanese or English headers in any
     column order, comma/tab/semicolon delimiters, quoted thousands
     separators, and common date spellings. Rows are sorted by date;
     duplicate dates keep the last row. */
  var CSV_MIN_BARS = 20, CSV_MAX_BARS = 750;
  var CSV_HEADER_MAP = {
    date: ["date", "datetime", "time", "日付", "年月日", "日時", "日"],
    open: ["open", "始値", "始"],
    high: ["high", "高値", "高"],
    low: ["low", "安値", "安"],
    close: ["close", "終値", "終", "現在値"],
    adjclose: ["adjclose", "adjustedclose", "調整後終値", "修正後終値"],
    volume: ["volume", "vol", "出来高", "売買高", "出来高株数"]
  };
  function csvNormHeader(cell) {
    return String(cell == null ? "" : cell).trim().toLowerCase()
      .replace(/[\s_()（）\[\]]/g, "");
  }
  function csvSplitRow(line, delim) {
    var out = [], cur = "", inQ = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (inQ) {
        if (ch === '"') {
          if (line.charAt(i + 1) === '"') { cur += '"'; i++; }
          else inQ = false;
        } else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(function (c) { return c.trim(); });
  }
  function csvDetectDelim(line) {
    var counts = { ",": 0, "\t": 0, ";": 0 }, inQ = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (ch === '"') inQ = !inQ;
      else if (!inQ && counts.hasOwnProperty(ch)) counts[ch]++;
    }
    var best = ",", bestN = -1;
    Object.keys(counts).forEach(function (d) {
      if (counts[d] > bestN) { bestN = counts[d]; best = d; }
    });
    return best;
  }
  function csvParseDate(raw) {
    var t = String(raw == null ? "" : raw).trim();
    if (!t) return null;
    var m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/) ||
            t.match(/^(\d{4})(\d{2})(\d{2})$/);
    var y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else {
      m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
      if (!m) return null;
      mo = +m[1]; d = +m[2]; y = +m[3];
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return y + "-" + pad(mo) + "-" + pad(d);
  }
  function csvParseNumber(raw) {
    var t = String(raw == null ? "" : raw).trim();
    if (!t || t === "-" || t === "--") return NaN;
    var neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    t = t.replace(/[¥$€,\s_]/g, "").replace(/%$/, "");
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
    var n = Number(t);
    return neg ? -n : n;
  }
  function parseReplayCsv(text, filename) {
    var clean = String(text == null ? "" : text).replace(/^﻿/, "");
    var lines = clean.split(/\r\n|\r|\n/).filter(function (l) { return l.trim() !== ""; });
    if (!lines.length) throw new Error("ファイルが空です。日付・始値・高値・安値・終値を含むCSVを選んでください。");
    var delim = csvDetectDelim(lines[0]);
    var rows = lines.map(function (l) { return csvSplitRow(l, delim); });
    /* header detection */
    var col = {}, headerRow = false;
    rows[0].forEach(function (cell, i) {
      var h = csvNormHeader(cell);
      Object.keys(CSV_HEADER_MAP).forEach(function (field) {
        if (CSV_HEADER_MAP[field].indexOf(h) >= 0 && col[field] === undefined) {
          col[field] = i; headerRow = true;
        }
      });
    });
    var dataRows;
    if (headerRow) {
      if (col.close === undefined && col.adjclose !== undefined) col.close = col.adjclose;
      var missing = ["open", "high", "low", "close"].filter(function (f) { return col[f] === undefined; });
      if (missing.length) {
        var jp = { open: "始値", high: "高値", low: "安値", close: "終値" };
        throw new Error("ヘッダーに必要な列が見つかりません（不足：" +
          missing.map(function (f) { return jp[f]; }).join("・") +
          "）。列名は Date/Open/High/Low/Close/Volume または 日付/始値/高値/安値/終値/出来高 に対応しています。");
      }
      dataRows = rows.slice(1);
    } else {
      /* no header: [date,]open,high,low,close[,volume] */
      var first = rows[0];
      if (csvParseDate(first[0])) {
        col = { date: 0, open: 1, high: 2, low: 3, close: 4, volume: 5 };
      } else if (first.length >= 5) {
        col = { open: 0, high: 1, low: 2, close: 3, volume: 4 };
      } else {
        col = { open: 0, high: 1, low: 2, close: 3 };
      }
      dataRows = rows;
    }
    var bars = [], invalid = 0;
    dataRows.forEach(function (r) {
      var o = csvParseNumber(r[col.open]), h = csvParseNumber(r[col.high]),
          l = csvParseNumber(r[col.low]), c = csvParseNumber(r[col.close]);
      var v = col.volume !== undefined ? csvParseNumber(r[col.volume]) : NaN;
      var d = col.date !== undefined ? csvParseDate(r[col.date]) : null;
      if (col.date !== undefined && !d) { invalid++; return; }
      if (![o, h, l, c].every(function (n) { return isFinite(n) && n > 0; })) { invalid++; return; }
      var eps = Math.max(o, h, l, c) * 0.0001;
      if (h < l || h < Math.max(o, c) - eps || l > Math.min(o, c) + eps) { invalid++; return; }
      bars.push({ d: d, o: o, h: h, l: l, c: c, v: isFinite(v) && v > 0 ? v : 0 });
    });
    if (bars.length < CSV_MIN_BARS) {
      throw new Error("読み込める足が" + bars.length + "本しかありません（最低" + CSV_MIN_BARS +
        "本必要です）。" + (invalid ? "数値でない・日付が読めない等の不正行が" + invalid + "行ありました。" : "") +
        "列の順序（日付,始値,高値,安値,終値,出来高）や区切り文字を確認してください。");
    }
    var duplicates = 0, reordered = false, truncated = 0;
    if (bars[0].d) {
      for (var i = 1; i < bars.length; i++) {
        if (bars[i].d < bars[i - 1].d) { reordered = true; break; }
      }
      var byDate = {}, order = [];
      bars.forEach(function (b) {
        if (byDate[b.d]) duplicates++;
        else order.push(b.d);
        byDate[b.d] = b; /* duplicate date: last row wins */
      });
      order.sort();
      bars = order.map(function (d) { return byDate[d]; });
    }
    if (bars.length > CSV_MAX_BARS) {
      truncated = bars.length - CSV_MAX_BARS;
      bars = bars.slice(bars.length - CSV_MAX_BARS);
    }
    if (bars.length < CSV_MIN_BARS) {
      throw new Error("重複日付を整理すると" + bars.length + "本になり、最低" + CSV_MIN_BARS + "本に足りません。");
    }
    return {
      bars: bars,
      meta: {
        name: filename || "CSVデータ",
        count: bars.length,
        from: bars[0].d || null,
        to: bars[bars.length - 1].d || null,
        duplicates: duplicates, invalid: invalid,
        reordered: reordered, truncated: truncated
      }
    };
  }
  window.taPlusParseReplayCsv = parseReplayCsv;

  function replaySampleCsv() {
    var bars = seededSeries(4242, 0.004, 0.011, { 30: -0.04, 31: -0.02 }, { 30: -0.02 });
    var lines = ["日付,始値,高値,安値,終値,出来高"];
    var dt = new Date(Date.UTC(2024, 0, 4));
    bars.forEach(function (b) {
      while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) dt.setUTCDate(dt.getUTCDate() + 1);
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      lines.push(dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate()) +
        "," + b.o + "," + b.h + "," + b.l + "," + b.c + "," + (b.v * 1000));
      dt.setUTCDate(dt.getUTCDate() + 1);
    });
    return lines.join("\r\n") + "\r\n";
  }
  function downloadTextFile(filename, text) {
    var blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function readCsvFile(file, done) {
    if (file.size > 5 * 1024 * 1024) {
      done(new Error("ファイルが大きすぎます（上限5MB）。期間を絞ったCSVで試してください。"));
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () { done(new Error("ファイルを読み込めませんでした。")); };
    reader.onload = function () {
      var buf = reader.result;
      var text = new TextDecoder("utf-8").decode(buf);
      /* Japanese Excel exports are often Shift_JIS; retry if UTF-8 garbled. */
      if (text.indexOf("�") >= 0) {
        try { text = new TextDecoder("shift-jis").decode(buf); } catch (e) {}
      }
      done(null, text);
    };
    reader.readAsArrayBuffer(file);
  }
  function loadReplayCsv(file) {
    var status = $("taReplayCsvStatus");
    readCsvFile(file, function (err, text) {
      if (err) { status.textContent = err.message; status.className = "small ta-csv-error"; return; }
      try {
        var parsed = parseReplayCsv(text, file.name);
        var custom = {
          bars: parsed.bars, meta: parsed.meta,
          label: "取り込んだCSV：" + parsed.meta.name,
          desc: "自分で用意した価格データでの練習です。特定銘柄の売買を推奨するものではありません。"
        };
        saveReplayProgressIfOfficial();
        replay = replayDefault("csv", custom);
        var sel = $("taReplayScenario");
        var opt = sel.querySelector('option[value="csv"]');
        if (opt) { opt.disabled = false; opt.textContent = custom.label; }
        sel.value = "csv";
        $("taReplayDesc").textContent = custom.desc;
        var m = parsed.meta, notes = [];
        if (m.duplicates) notes.push("重複日付" + m.duplicates + "件は最後の行を採用");
        if (m.invalid) notes.push("不正行" + m.invalid + "行を除外");
        if (m.reordered) notes.push("日付順に並べ替え済み");
        if (m.truncated) notes.push("直近" + CSV_MAX_BARS + "本のみ使用（古い" + m.truncated + "本を省略）");
        status.textContent = "読み込み完了：" + m.name + "（" +
          (m.from ? m.from + " 〜 " + m.to + "、" : "日付なし、") + m.count + "本）" +
          (notes.length ? "　※" + notes.join("／") : "") +
          "　未来の足は表示されません。最初の10本を見て判断しましょう。";
        status.className = "small ta-csv-ok";
        /* sensible default quantity for the imported price level */
        var price = replayPrice();
        var qtyEl = $("taReplayQty");
        if (qtyEl && price > 0) qtyEl.value = Math.max(1, Math.floor(100000 / price));
        renderReplay();
      } catch (e) {
        status.textContent = e.message;
        status.className = "small ta-csv-error";
      }
    });
  }

  function injectReplay() {
    var view = $("simulator");
    if (!view || $("taReplayPanel")) return;
    var initialScenario = "trend";
    var store = loadOfficialProgressStore();
    if (store.last && store.challenges[store.last] &&
        store.challenges[store.last].status === "active" &&
        REPLAY_SCENARIOS[store.challenges[store.last].challengeId]) {
      initialScenario = store.challenges[store.last].challengeId;
    }
    replay = replayDefault(initialScenario);
    var panel = document.createElement("div");
    panel.id = "taReplayPanel";
    panel.className = "card ta-replay-panel";
    panel.innerHTML =
      '<div class="eyebrow">CHART REPLAY · 判断の練習</div>' +
      "<h2>チャートリプレイ実践モード</h2>" +
      '<p class="muted">ローソク足が1本ずつ進む系列で、その場で買い／売り／見送り／決済を判断します。' +
      "架空シナリオのほか、自分で用意したCSV（実データ）も取り込めます。実際のお金は使わず、リアルタイム相場でもありません。" +
      "手数料・税金・スプレッド・配当・分割調整は簡略化（未反映）しています。" +
      "買い・空売りとも建玉金額は仮想現金（空売りでは証拠金として扱う）以内に制限します。" +
      "損切り・利確ラインを飛び越えて寄り付いた足では、ライン価格ではなく始値で約定します（ギャップ時は損切りでも想定より不利な価格になる、という現実の再現です）。</p>" +
      '<p class="small" id="taReplayMode"></p>' +
      '<p class="small ta-game-official" id="taReplayOfficial" aria-live="polite"></p>' +
      '<div class="lab-top"><label for="taReplayScenario"><b>シナリオ／データ</b></label>' +
      '<select id="taReplayScenario">' +
      Object.keys(REPLAY_SCENARIOS).map(function (id) {
        return '<option value="' + id + '">' + esc(REPLAY_SCENARIOS[id].label) + "</option>";
      }).join("") + '<option value="csv" disabled>取り込んだCSV（未読み込み）</option>' +
      '</select><span class="small muted" id="taReplayDesc"></span></div>' +
      '<div class="ta-csv-import">' +
      '<label for="taReplayCsvFile"><b>自分のCSVで練習する</b></label>' +
      '<input type="file" id="taReplayCsvFile" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values">' +
      '<button type="button" class="secondary" id="taReplayCsvSample">サンプルCSVをダウンロード</button>' +
      '<p class="small muted" id="taReplayCsvStatus" aria-live="polite">証券会社やデータサイトから取得した日足CSVなどを読み込めます。ファイルはこのブラウザ内だけで処理され、外部へ送信されません。</p>' +
      '<details class="small"><summary>対応CSV形式と注意点</summary>' +
      '<p>列は「日付,始値,高値,安値,終値,出来高」（出来高は省略可）。ヘッダーは日本語／英語（Date,Open,High,Low,Close,Volume）どちらでも、列の順序が違っても読み取ります。' +
      'ヘッダーなしの場合は上記の順序として扱います。区切りはカンマ／タブ／セミコロン、日付は 2024-01-04・2024/01/04・20240104 形式、数値のカンマ区切りや引用符にも対応します。' +
      '最低' + CSV_MIN_BARS + '本必要です。日付順に並べ替え、重複日付は最後の行を採用します。文字コードはUTF-8／Shift_JISに対応します。</p>' +
      '<p>データの入手元の利用規約（再配布や商用利用の可否など）は、利用者自身で確認してください。' +
      '取り込んだデータでの練習は過去の値動きの振り返りであり、特定銘柄の売買推奨ではありません。未来の足は表示されませんが、知っている銘柄・期間では結果を覚えている場合がある点にも注意しましょう。</p>' +
      "</details></div>" +
      '<svg id="taReplayChart" viewBox="0 0 760 300" role="img" aria-label="架空ローソク足リプレイ" style="width:100%;height:auto"></svg>' +
      '<p id="taReplayStatus" aria-live="polite"></p>' +
      '<div class="two">' +
      '<div><label for="taReplayQty"><b>株数（ポジションサイズ）</b></label><input id="taReplayQty" type="number" min="1" step="1" value="100"></div>' +
      '<div><label for="taReplayReason"><b>エントリー根拠・反証条件</b></label><input id="taReplayReason" maxlength="180" placeholder="例：押し目で安値切り上げ。直近安値を割ったら撤退"></div>' +
      '<div><label for="taReplayStopPct"><b>損切りライン（建値から%、0=未設定・50%まで）</b></label><input id="taReplayStopPct" type="number" min="0" max="50" step="0.5" value="3"></div>' +
      '<div><label for="taReplayTpPct"><b>利確ライン（建値から%、0=未設定・50%まで）</b></label><input id="taReplayTpPct" type="number" min="0" max="50" step="0.5" value="6"></div>' +
      "</div>" +
      '<div class="ta-replay-actions">' +
      '<button type="button" id="taReplayBuy">買う</button>' +
      '<button type="button" id="taReplaySell">売る（空売り）</button>' +
      '<button type="button" id="taReplaySkip">見送って次の足へ</button>' +
      '<button type="button" id="taReplayNext">次の足へ →</button>' +
      '<button type="button" id="taReplayClose">決済する</button>' +
      '<button type="button" class="secondary" id="taReplayReset">最初から</button>' +
      "</div>" +
      '<p class="small muted" id="taReplayMessage" aria-live="polite">最初の10本を見て、判断の根拠を書いてから入りましょう。見送りも立派な判断です。</p>' +
      '<div id="taReplaySummary" class="callout" hidden></div>' +
      "<h3>判断ジャーナル</h3><div id=\"taReplayLog\"></div>";
    view.appendChild(panel);
    function setDesc() {
      $("taReplayDesc").textContent = replayIsCsv()
        ? replay.custom.desc : REPLAY_SCENARIOS[replay.scenario].desc;
    }
    if (replay.scenario !== "csv") $("taReplayScenario").value = replay.scenario;
    setDesc();
    $("taReplayScenario").addEventListener("change", function (e) {
      /* Switching scenarios preserves each official challenge in place;
         returning restores the exact bar/position instead of restarting. */
      saveReplayProgressIfOfficial();
      replay = replayDefault(e.target.value, replay.custom);
      setDesc();
      renderReplay();
    });
    $("taReplayCsvFile").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (file) loadReplayCsv(file);
    });
    $("taReplayCsvSample").addEventListener("click", function () {
      downloadTextFile("trader-academy-replay-sample.csv", replaySampleCsv());
    });
    $("taReplayBuy").addEventListener("click", function () { replayEnter("long"); });
    $("taReplaySell").addEventListener("click", function () { replayEnter("short"); });
    $("taReplaySkip").addEventListener("click", function () {
      if (!replay || replay.finished) return;
      startOfficialReplayIfNeeded();
      var reason = (($("taReplayReason") || {}).value || "").trim();
      var ctx = replayContext();
      replay.skips.push({
        index: replay.index, reason: reason, holding: !!replay.position,
        trendPct: ctx.trendPct, lastMovePct: ctx.lastMovePct, volumeRatio: ctx.volumeRatio
      });
      replayLog((replay.index + 1) + "本目：" + (replay.position ? "保有継続（見送り）" : "見送り") +
        (reason ? " 根拠：" + reason : ""));
      if ($("taReplayReason")) $("taReplayReason").value = "";
      replayAdvance();
    });
    $("taReplayNext").addEventListener("click", replayAdvance);
    $("taReplayClose").addEventListener("click", function () {
      refreshReplayOfficialContext();
      if (!replay.position) { $("taReplayMessage").textContent = "決済するポジションがありません。"; return; }
      replayClose(replayPrice(), "手動");
      renderReplay();
    });
    $("taReplayReset").addEventListener("click", function () {
      refreshReplayOfficialContext();
      if (replay && replay.official && replay.officialStarted && !replay.finished) {
        var ok = window.confirm(
          "公式挑戦の途中です。「最初から」を選ぶと公式挑戦の放棄として確定し、" +
          "今シーズンのこのシナリオは練習モードになります。放棄して最初から練習しますか？");
        if (!ok) return;
        snapshotOfficialProgress("abandoned");
      }
      replay = replayDefault($("taReplayScenario").value, replay.custom);
      setDesc();
      renderReplay();
    });
    window.addEventListener("hashchange", function () {
      if ($("taReplayPanel")) renderReplay();
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && $("taReplayPanel")) renderReplay();
    });
    window.addEventListener("storage", function (e) {
      if ((e.key === "ta_v1_game_ledger" || e.key === OFFICIAL_PROGRESS_KEY) &&
          $("taReplayPanel")) renderReplay();
    });
    renderReplay();
  }

  /* ---------- bookmarks + recent screens ---------- */
  var BOOKMARK_KEY = "ta_v1_bookmarks", RECENT_KEY = "ta_v1_recent";
  function loadJsonList(key) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function saveJsonList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {}
  }
  function bookmarkList() { return loadJsonList(BOOKMARK_KEY); }
  function isBookmarked(key) {
    return bookmarkList().some(function (b) { return b.key === key; });
  }
  function toggleBookmark(entry) {
    var list = bookmarkList();
    if (list.some(function (b) { return b.key === entry.key; })) {
      list = list.filter(function (b) { return b.key !== entry.key; });
    } else {
      entry.at = new Date().toISOString();
      list.unshift(entry);
    }
    saveJsonList(BOOKMARK_KEY, list.slice(0, 100));
    updateBookmarkButtons();
    renderBookmarkList();
  }
  function updateBookmarkButtons() {
    document.querySelectorAll("[data-ta-bookmark-key]").forEach(function (b) {
      var on = isBookmarked(b.dataset.taBookmarkKey);
      b.textContent = on ? "★ ブックマーク済み" : "☆ ブックマーク";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("ta-bookmark-on", on);
    });
  }
  function makeBookmarkButton(entry) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ta-quick-button ta-bookmark-button";
    b.dataset.taBookmarkKey = entry.key;
    b.addEventListener("click", function () { toggleBookmark(entry); });
    return b;
  }
  function viewTitle(id) {
    var view = $(id);
    var h = view ? view.querySelector("h2") : null;
    var t = h ? (h.textContent || "").trim().replace(/\s+/g, " ") : "";
    return t || id;
  }
  function navigateBookmark(b) {
    if (b.kind === "lesson") location.hash = "#lesson/" + b.stage + "-" + b.num;
    else if (advancedLabIds().indexOf(b.id) >= 0) location.hash = "#lab/" + b.id;
    else openView(b.id);
  }
  function renderBookmarkList() {
    var host = $("taBookmarkList");
    if (!host) return;
    var list = bookmarkList();
    host.innerHTML = "";
    if (!list.length) {
      host.innerHTML = '<p class="muted">まだブックマークがありません。レッスン末尾や各画面上部の「☆ ブックマーク」から追加できます。</p>';
      return;
    }
    list.forEach(function (b) {
      var row = document.createElement("div");
      row.className = "ta-bookmark-row";
      var go = document.createElement("button");
      go.type = "button";
      go.className = "ta-bookmark-go";
      go.textContent = (b.kind === "lesson" ? "レッスン：" : "") + b.title;
      go.addEventListener("click", function () { navigateBookmark(b); });
      var del = document.createElement("button");
      del.type = "button";
      del.className = "ta-bookmark-del";
      del.textContent = "解除";
      del.setAttribute("aria-label", b.title + "のブックマークを解除");
      del.addEventListener("click", function () { toggleBookmark(b); });
      row.appendChild(go);
      row.appendChild(del);
      host.appendChild(row);
    });
  }
  function injectViewBookmarks() {
    allViews().forEach(function (view) {
      if (view.id === "course" || view.id === "taSearch") return;
      if (view.querySelector("[data-ta-bookmark-key]")) return;
      ensureBackbar(view);
      var bar = view.querySelector(":scope > .ta-v8-backbar");
      var btn = makeBookmarkButton({
        key: "view:" + view.id, kind: "view", id: view.id, title: viewTitle(view.id)
      });
      if (bar) bar.appendChild(btn);
      else view.insertBefore(btn, view.firstChild);
    });
    updateBookmarkButtons();
  }
  function recordRecent(key, title, hash) {
    if (!key || !hash || hash === "#home" || hash === "#view/taSearch") return;
    var list = loadJsonList(RECENT_KEY).filter(function (r) { return r.key !== key; });
    list.unshift({ key: key, title: title, hash: hash, at: new Date().toISOString() });
    saveJsonList(RECENT_KEY, list.slice(0, 12));
    renderRecentList();
  }
  function renderRecentList() {
    var host = $("taRecentList");
    if (!host) return;
    var list = loadJsonList(RECENT_KEY);
    host.innerHTML = "";
    if (!list.length) {
      host.innerHTML = '<p class="muted">レッスンやラボを開くと、ここに最近見た画面が並びます。</p>';
      return;
    }
    list.forEach(function (r) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ta-term-chip";
      b.textContent = r.title;
      b.addEventListener("click", function () {
        if (location.hash === r.hash) reconcile();
        else location.hash = r.hash;
      });
      host.appendChild(b);
    });
  }

  /* ---------- cross search (lessons / terms / atlas / cases / screens) ---------- */
  var searchIndex = null;
  function normText(s) {
    return kanaToHira(String(s == null ? "" : s)).toLowerCase().replace(/\s+/g, " ");
  }
  function cleanBody(s, max) {
    return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max || 6000);
  }
  function buildSearchIndex() {
    if (searchIndex) return searchIndex;
    var entries = [];
    function add(cat, title, body, action) {
      entries.push({
        cat: cat, title: title, body: cleanBody(body),
        nTitle: normText(title), nBody: normText(cleanBody(body)), action: action
      });
    }
    (window.TA_CURRICULUM_LESSON_CATALOG || []).forEach(function (item) {
      var article = $(item.target);
      add("レッスン", "Lesson " + item.num + " " + item.label.replace(/^\d+\s*/, ""),
        article ? article.textContent : item.label,
        { kind: "lesson", stage: item.stage, num: item.num });
    });
    uniqueTerms().forEach(function (t) {
      add("用語", t[0], t[1] + "（" + t[2] + "・読み：" + readingOf(t[0]) + " " +
        (READING_ALIASES[t[0]] || "") + "）", { kind: "term", term: t[0] });
    });
    if (typeof atlasItems !== "undefined") {
      atlasItems.forEach(function (x) {
        add("チャート大全", x.t, x.d + " " + x.u + " " + x.f, { kind: "atlas", title: x.t });
      });
    }
    if (typeof caseStudies !== "undefined") {
      caseStudies.forEach(function (c, i) {
        add("ケーススタディ", c.title, c.ctx + " " + c.explain, { kind: "case", index: i });
      });
    }
    var supportIds = ["account", "dashboard", "practice", "review", "coach",
      "mastery", "capstone", "graduation", "aiadvisor", "calculators"];
    var skipViews = { course: 1, taSearch: 1, glossary: 1, chartatlas: 1, casestudy: 1 };
    allViews().forEach(function (view) {
      if (skipViews[view.id]) return;
      add(supportIds.indexOf(view.id) >= 0 ? "学習サポート" : "ラボ・画面",
        viewTitle(view.id), view.textContent, { kind: "view", id: view.id });
    });
    searchIndex = entries;
    return entries;
  }
  function highlightText(text, tokens) {
    var out = esc(text);
    tokens.forEach(function (tok) {
      if (!tok) return;
      var pattern = esc(tok).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp("(" + pattern + ")", "gi"), "<mark>$1</mark>");
    });
    return out;
  }
  function searchExcerpt(entry, tokens) {
    var idx = -1;
    tokens.forEach(function (tok) {
      var i = entry.nBody.indexOf(tok);
      if (i >= 0 && (idx < 0 || i < idx)) idx = i;
    });
    if (idx < 0) return entry.body.slice(0, 110);
    var start = Math.max(0, idx - 40);
    return (start > 0 ? "…" : "") + entry.body.slice(start, idx + 90) + "…";
  }
  function runSearchAction(action) {
    if (action.kind === "lesson") location.hash = "#lesson/" + action.stage + "-" + action.num;
    else if (action.kind === "term") openGlossary(action.term);
    else if (action.kind === "atlas") {
      openView("chartatlas");
      var input = $("atlasSearch");
      if (input) input.value = action.title;
      if (typeof renderChartAtlas === "function") renderChartAtlas();
    } else if (action.kind === "case") {
      openView("casestudy");
      var sel = $("caseSelect");
      if (sel) sel.value = String(action.index);
      if (typeof renderCaseStudy === "function") renderCaseStudy();
    } else if (advancedLabIds().indexOf(action.id) >= 0) location.hash = "#lab/" + action.id;
    else openView(action.id);
  }
  var SEARCH_CAT_ORDER = ["レッスン", "用語", "チャート大全", "ケーススタディ", "ラボ・画面", "学習サポート"];
  function renderSearchResults(query) {
    var host = $("taSearchResults");
    if (!host) return;
    var q = normText(query).trim();
    host.innerHTML = "";
    if (!q) {
      host.innerHTML = '<p class="muted">キーワードを入力すると、レッスン・用語・チャート大全・ケーススタディ・ラボ画面を横断して探します。ひらがな／カタカナ／英字（例：ぺる、PER、損切り）でも検索できます。スペース区切りで絞り込みもできます。</p>';
      return;
    }
    var tokens = q.split(" ").filter(Boolean);
    var hits = buildSearchIndex().map(function (e) {
      var score = 0;
      for (var i = 0; i < tokens.length; i++) {
        var tok = tokens[i];
        if (e.nTitle === tok) score += 100;
        else if (e.nTitle.indexOf(tok) >= 0) score += 50;
        else if (e.nBody.indexOf(tok) >= 0) score += 10;
        else return null;
      }
      return { entry: e, score: score };
    }).filter(Boolean);
    hits.sort(function (a, b) {
      return b.score - a.score ||
        SEARCH_CAT_ORDER.indexOf(a.entry.cat) - SEARCH_CAT_ORDER.indexOf(b.entry.cat);
    });
    if (!hits.length) {
      host.innerHTML = '<p class="muted">「' + esc(query) + '」に一致する内容が見つかりませんでした。' +
        '言葉を短くする（例：「信用残」→「信用」）、ひらがなで書く、英字の略称で試す、といった方法をお試しください。</p>';
      return;
    }
    var summary = document.createElement("p");
    summary.className = "small muted";
    summary.textContent = hits.length + "件ヒット（カテゴリごとに最大8件を表示）";
    host.appendChild(summary);
    SEARCH_CAT_ORDER.forEach(function (cat) {
      var group = hits.filter(function (h) { return h.entry.cat === cat; }).slice(0, 8);
      if (!group.length) return;
      var head = document.createElement("h3");
      head.textContent = cat;
      host.appendChild(head);
      group.forEach(function (h) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "ta-search-hit";
        b.innerHTML = "<b>" + highlightText(h.entry.title, tokens) + "</b>" +
          '<span class="ta-search-excerpt">' +
          highlightText(searchExcerpt(h.entry, tokens), tokens) + "</span>";
        b.addEventListener("click", function () { runSearchAction(h.entry.action); });
        host.appendChild(b);
      });
    });
  }
  function openSearch(section) {
    injectSearchView();
    openView("taSearch");
    renderBookmarkList();
    renderRecentList();
    if (section === "bookmarks") {
      var el = $("taBookmarkSection");
      if (el) setTimeout(function () { el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    } else {
      var input = $("taSearchInput");
      if (input) setTimeout(function () { input.focus(); }, 60);
    }
  }
  window.taPlusOpenSearch = openSearch;
  /* ---------- risk calculators (計算ツール集) ---------- */
  var taCalc = {
    positionSize: function (capital, riskPct, entry, stop, lot) {
      var riskAmount = capital * riskPct / 100;
      var perShare = Math.abs(entry - stop);
      var raw = perShare > 0 ? riskAmount / perShare : 0;
      var shares = lot > 1 ? Math.floor(raw / lot) * lot : Math.floor(raw);
      return {
        riskAmount: riskAmount, perShare: perShare, rawShares: raw,
        shares: shares, amount: shares * entry,
        plannedLoss: shares * perShare,
        capitalRatio: capital > 0 ? shares * entry / capital * 100 : 0
      };
    },
    riskReward: function (entry, stop, target) {
      var risk = Math.abs(entry - stop);
      var reward = Math.abs(target - entry);
      var rr = risk > 0 ? reward / risk : 0;
      return {
        risk: risk, reward: reward, rr: rr,
        breakevenWinRate: (risk + reward) > 0 ? risk / (risk + reward) * 100 : 0
      };
    },
    reversePrices: function (entry, stopPct, targetPct, direction) {
      var sign = direction === "short" ? -1 : 1;
      return {
        stop: entry * (1 - sign * stopPct / 100),
        target: entry * (1 + sign * targetPct / 100)
      };
    },
    drawdownRecovery: function (ddPct) {
      return ddPct >= 100 ? Infinity : ddPct / (100 - ddPct) * 100;
    },
    compound: function (principal, annualPct, years) {
      return principal * Math.pow(1 + annualPct / 100, years);
    }
  };
  window.taCalc = taCalc;
  function fmtNum(n, digits) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString("ja-JP", {
      minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0
    });
  }
  function fmtPrice(n) {
    if (!isFinite(n)) return "—";
    return Number(n).toLocaleString("ja-JP", { maximumFractionDigits: 2 });
  }
  function injectCalculators() {
    if ($("calculators")) return;
    var main = document.querySelector("main") || document.body;
    var view = document.createElement("section");
    view.id = "calculators";
    view.className = "view hidden";
    function field(id, label, value, step, suffix) {
      return '<label class="ta-calc-field"><span>' + label + '</span>' +
        '<span class="ta-calc-input"><input id="' + id + '" type="number" inputmode="decimal" value="' +
        value + '" step="' + (step || "any") + '">' +
        (suffix ? '<em>' + suffix + '</em>' : '') + '</span></label>';
    }
    function note(text) {
      return '<div class="ta-calc-note"><span class="ta-calc-note-mascot" aria-hidden="true"></span>' +
        '<p><b>陰線ちゃんの注意：</b>' + text + '</p></div>';
    }
    view.innerHTML =
      '<div class="card ta-calc-card">' +
      '<div class="eyebrow">RISK CALCULATORS</div>' +
      '<h2>計算ツール集（リスク計算）</h2>' +
      '<p class="muted">プロの核は「エントリー前に、損切り位置とポジションサイズを決める」こと。' +
      'ここでは4つの計算をその場で試せます。数値はすべて入力例で、特定銘柄の売買を勧めるものではありません。' +
      '手数料・税金・スリッページ・寄り付きギャップは計算に含まれません。</p>' +
      '<div class="ta-calc-grid">' +

      '<section class="ta-calc-tool" aria-label="ポジションサイズ計算">' +
      '<h3>1 · ポジションサイズ</h3>' +
      '<p class="ta-calc-formula">株数 ＝ 許容損失額（資金 × 許容損失%）÷ 1株あたりの損切り幅</p>' +
      field("calcCap", "運用資金", 1000000, 10000, "円") +
      field("calcRiskPct", "1回で許容する損失", 1, 0.1, "%") +
      field("calcEntry", "エントリー価格", 1000, "any", "円") +
      field("calcStop", "損切り価格", 950, "any", "円") +
      '<label class="ta-calc-field"><span>方向</span>' +
      '<span class="ta-calc-input"><select id="calcPosDir">' +
      '<option value="long" selected>買い（ロング）</option>' +
      '<option value="short">空売り（ショート）</option></select></span></label>' +
      '<label class="ta-calc-field"><span>売買単位（単元）</span>' +
      '<span class="ta-calc-input"><select id="calcLot">' +
      '<option value="100" selected>100株</option><option value="1">1株</option>' +
      '<option value="10">10株</option><option value="1000">1000株</option></select></span></label>' +
      '<div class="ta-calc-result" id="calcPosResult" aria-live="polite"></div>' +
      '<p class="ta-calc-read">読み取り：損切り幅が広いほど株数は小さくなります。「いくら買えるか」ではなく' +
      '「間違えたらいくら失うか」から逆算するのがポイントです。</p>' +
      note("損切り価格で必ず約定するとは限りません。ギャップやストップ安では想定より大きな損失になることがあります。許容損失%は小さめから試してみましょう。") +
      '</section>' +

      '<section class="ta-calc-tool" aria-label="リスクリワード比と必要勝率">' +
      '<h3>2 · リスクリワード比と必要勝率</h3>' +
      '<p class="ta-calc-formula">RR比 ＝ 利確幅 ÷ 損切り幅　／　損益分岐の勝率 ＝ 損切り幅 ÷（損切り幅＋利確幅）</p>' +
      field("calcRrEntry", "エントリー価格", 1000, "any", "円") +
      field("calcRrStop", "損切り価格", 950, "any", "円") +
      field("calcRrTarget", "利確目標価格", 1150, "any", "円") +
      field("calcWinRate", "想定勝率（任意）", 40, 1, "%") +
      '<div class="ta-calc-result" id="calcRrResult" aria-live="polite"></div>' +
      '<p class="ta-calc-read">読み取り：RR比が大きいほど、低い勝率でも損益分岐に届きます。' +
      'ただし利確目標に届く確率自体は別問題です。期待値は「勝率 × 利確幅 − 敗率 × 損切り幅」で考えます。</p>' +
      note("RR比を良く見せるために利確目標を遠く置いても、到達しなければ意味がありません。根拠のある価格帯（抵抗帯など）とセットで考えましょう。") +
      '</section>' +

      '<section class="ta-calc-tool" aria-label="損切り利確価格の逆算">' +
      '<h3>3 · 損切り／利確価格の逆算</h3>' +
      '<p class="ta-calc-formula">損切り価格 ＝ エントリー価格 ×（1 − 損切り%）　／　利確価格 ＝ エントリー価格 ×（1 ＋ 利確%）</p>' +
      field("calcRevEntry", "エントリー価格", 1000, "any", "円") +
      field("calcRevStopPct", "損切り幅", 5, 0.5, "%") +
      field("calcRevTargetPct", "利確幅", 10, 0.5, "%") +
      '<label class="ta-calc-field"><span>方向</span>' +
      '<span class="ta-calc-input"><select id="calcRevDir">' +
      '<option value="long" selected>買い（ロング）</option>' +
      '<option value="short">空売り（ショート）</option></select></span></label>' +
      '<div class="ta-calc-result" id="calcRevResult" aria-live="polite"></div>' +
      '<p class="ta-calc-read">読み取り：%で決めたラインが、実際の価格でいくらになるかを先に確認できます。' +
      '支持線・抵抗線の位置と重なるかも合わせて見ましょう。</p>' +
      note("%だけで機械的に決めると、支持線のすぐ下など「割れやすい場所」に損切りが置かれることがあります。チャート上の根拠と合わせて調整しましょう。") +
      '</section>' +

      '<section class="ta-calc-tool" aria-label="ドローダウン回復率と複利">' +
      '<h3>4 · ドローダウン回復率と複利</h3>' +
      '<p class="ta-calc-formula">回復に必要な上昇率 ＝ 下落率 ÷（100 − 下落率）× 100　／　複利：元本 ×（1＋年利）^年数</p>' +
      field("calcDd", "下落率（ドローダウン）", 20, 1, "%") +
      field("calcPrincipal", "元本", 1000000, 10000, "円") +
      field("calcAnnual", "年利（仮定）", 5, 0.5, "%") +
      field("calcYears", "年数", 10, 1, "年") +
      '<div class="ta-calc-result" id="calcDdResult" aria-live="polite"></div>' +
      '<p class="ta-calc-read">読み取り：−20%から戻すには+25%、−50%では+100%が必要です。' +
      '大きく減らさないことが、複利を活かす前提になります。</p>' +
      note("複利の計算は「毎年一定の利回り」という仮定の話で、将来の成果を保証するものではありません。実際の値動きは上下しながら進みます。") +
      '</section>' +

      '</div>' +
      '<p class="small muted">関連レッスン：Lesson 31 リスクリワード／Lesson 32 ポジションサイズ／' +
      'Lesson 33 ドローダウンと資金管理／Lesson 34 期待値とリスク管理。計算結果は学習用の目安です。</p>' +
      '</div>';
    main.appendChild(view);
    view.querySelectorAll(".ta-calc-note-mascot").forEach(function (el) {
      if (window.taMascotSvg) el.innerHTML = window.taMascotSvg.inen();
    });
    function num(id) {
      var el = $(id);
      var v = el ? parseFloat(el.value) : NaN;
      return isFinite(v) ? v : NaN;
    }
    function err(host, msg) {
      host.innerHTML = '<p class="ta-calc-error">' + msg + '</p>';
    }
    function renderPos() {
      var host = $("calcPosResult");
      var cap = num("calcCap"), pct = num("calcRiskPct"),
        entry = num("calcEntry"), stop = num("calcStop"),
        lot = parseFloat($("calcLot").value) || 1,
        dir = $("calcPosDir") ? $("calcPosDir").value : "long";
      if (!(cap > 0) || !(pct > 0) || !(entry > 0) || !(stop > 0)) {
        err(host, "資金・許容損失%・価格は、すべて0より大きい数値を入力してください。"); return;
      }
      if (pct > 100) {
        err(host, "許容損失%は100%以下で入力してください。1回の取引で資金の全部を失う前提は、ポジションサイズの計算として成立しません。"); return;
      }
      if (entry === stop) {
        err(host, "エントリー価格と損切り価格が同じだと、損切り幅が0で計算できません。"); return;
      }
      if (dir === "long" && stop > entry) {
        err(host, "買い（ロング）では損切り価格はエントリー価格より下に置きます。今の入力は方向と矛盾しています（空売りの計画なら方向を切り替えてください）。"); return;
      }
      if (dir === "short" && stop < entry) {
        err(host, "空売り（ショート）では損切り価格はエントリー価格より上に置きます。今の入力は方向と矛盾しています（買いの計画なら方向を切り替えてください）。"); return;
      }
      var r = taCalc.positionSize(cap, pct, entry, stop, lot);
      host.innerHTML =
        '<div class="ta-calc-big">' + fmtNum(r.shares) + ' 株</div>' +
        '<ul class="ta-calc-lines">' +
        '<li>許容損失額：' + fmtNum(r.riskAmount) + '円（資金の' + fmtPrice(pct) + '%）</li>' +
        '<li>1株あたり損切り幅：' + fmtPrice(r.perShare) + '円</li>' +
        (dir === "short"
          ? '<li>建玉金額：約' + fmtNum(r.amount) + '円（資金の' + fmtPrice(r.capitalRatio) + '%）※空売りでは売付代金にあたり、別途証拠金が必要です</li>'
          : '<li>必要金額（買付代金）：約' + fmtNum(r.amount) + '円（資金の' + fmtPrice(r.capitalRatio) + '%）</li>') +
        '<li>損切り時の想定損失：約' + fmtNum(r.plannedLoss) + '円</li></ul>' +
        (pct > 10
          ? '<p class="ta-calc-error">注意：許容損失%が10%を超えています。1回の失敗で資金の10分の1以上を失う設計は、連敗時に回復が難しくなります。通常は1〜2%程度から検討します。</p>' : '') +
        (r.shares === 0
          ? '<p class="ta-calc-error">この条件では売買単位に届きません。許容損失%を上げるか、損切り幅の小さい場面を選ぶ必要があります。</p>' : '');
    }
    function renderRr() {
      var host = $("calcRrResult");
      var entry = num("calcRrEntry"), stop = num("calcRrStop"),
        target = num("calcRrTarget"), win = num("calcWinRate");
      if (!(entry > 0) || !(stop > 0) || !(target > 0)) {
        err(host, "価格はすべて0より大きい数値を入力してください。"); return;
      }
      if (entry === stop || entry === target) {
        err(host, "損切り・利確の価格はエントリー価格と違う値にしてください。"); return;
      }
      if (!((stop < entry && entry < target) || (target < entry && entry < stop))) {
        err(host, "損切りと利確がエントリー価格を挟んでいません。買いなら「損切り＜エントリー＜利確」、空売りなら「利確＜エントリー＜損切り」の順に置いてください。"); return;
      }
      if (isFinite(win) && (win < 0 || win > 100)) {
        err(host, "想定勝率は0〜100%の範囲で入力してください。"); return;
      }
      var r = taCalc.riskReward(entry, stop, target);
      var ev = isFinite(win)
        ? (win / 100 * r.reward - (1 - win / 100) * r.risk) : NaN;
      host.innerHTML =
        '<div class="ta-calc-big">RR比 1 : ' + fmtPrice(r.rr) + '</div>' +
        '<ul class="ta-calc-lines">' +
        '<li>損切り幅：' + fmtPrice(r.risk) + '円／利確幅：' + fmtPrice(r.reward) + '円</li>' +
        '<li>損益分岐の勝率：約' + fmtPrice(r.breakevenWinRate) + '%</li>' +
        (isFinite(ev)
          ? '<li>勝率' + fmtPrice(win) + '%と仮定した1回あたり期待値：' +
            (ev >= 0 ? '+' : '') + fmtPrice(ev) + '円／株（手数料等を除く）</li>' : '') +
        '</ul>';
    }
    function renderRev() {
      var host = $("calcRevResult");
      var entry = num("calcRevEntry"), sp = num("calcRevStopPct"),
        tp = num("calcRevTargetPct"), dir = $("calcRevDir").value;
      if (!(entry > 0) || !(sp > 0) || !(tp > 0)) {
        err(host, "エントリー価格と損切り%・利確%は、すべて0より大きい数値を入力してください。"); return;
      }
      if (dir === "long" && sp >= 100) {
        err(host, "買い（ロング）の損切り%が100%以上だと、損切り価格が0円以下になってしまいます。100%未満で入力してください。"); return;
      }
      if (dir === "short" && tp >= 100) {
        err(host, "空売り（ショート）の利確%が100%以上だと、利確価格が0円以下になってしまいます。株価は0円未満にはならないため、100%未満で入力してください。"); return;
      }
      var r = taCalc.reversePrices(entry, sp, tp, dir);
      host.innerHTML =
        '<div class="ta-calc-big">損切り ' + fmtPrice(r.stop) + '円 ／ 利確 ' + fmtPrice(r.target) + '円</div>' +
        '<ul class="ta-calc-lines"><li>' +
        (dir === "short" ? "空売り" : "買い") + '：エントリー' + fmtPrice(entry) + '円から' +
        '損切りまで' + fmtPrice(Math.abs(entry - r.stop)) + '円、利確まで' +
        fmtPrice(Math.abs(r.target - entry)) + '円（RR比 1 : ' +
        fmtPrice(tp / sp) + '）</li></ul>' +
        ((dir === "long" && tp > 100) || (dir === "short" && sp > 100)
          ? '<p class="ta-calc-error">注意：100%を超える値幅を前提にしています。株価が2倍／半分以下になる水準であり、到達の見込みと損切りまでの距離を慎重に確認してください。</p>' : '');
    }
    function renderDd() {
      var host = $("calcDdResult");
      var dd = num("calcDd"), principal = num("calcPrincipal"),
        annual = num("calcAnnual"), years = num("calcYears");
      if (!(dd > 0) || dd >= 100) {
        err(host, "下落率は0より大きく100未満で入力してください。"); return;
      }
      var rec = taCalc.drawdownRecovery(dd);
      var table = [10, 20, 30, 50].map(function (x) {
        return '−' + x + '%→+' + fmtPrice(taCalc.drawdownRecovery(x)) + '%';
      }).join('　');
      var compoundLine = "";
      if (isFinite(annual) && annual <= -100) {
        err(host, "年利が−100%以下だと、1年で資産が0以下になる前提になってしまいます。−100%より大きい値で入力してください。"); return;
      }
      if (principal > 0 && isFinite(annual) && years > 0 && years <= 100) {
        var future = taCalc.compound(principal, annual, years);
        var changePct = (future / principal - 1) * 100;
        compoundLine = '<li>複利の目安：' + fmtNum(principal) + '円を年' + fmtPrice(annual) +
          '%で' + fmtPrice(years) + '年運用したと仮定すると約' + fmtNum(future) +
          '円（' + (changePct >= 0 ? '+' : '') + fmtPrice(changePct) + '%）</li>';
      } else if (!(principal > 0)) {
        compoundLine = '<li>元本は0より大きい金額で入力してください（複利の目安は表示していません）。</li>';
      } else if (!(years > 0)) {
        compoundLine = '<li>年数は0より大きい値で入力してください（複利の目安は表示していません）。</li>';
      } else if (years > 100) {
        compoundLine = '<li>年数は100年以下で入力してください（複利の目安は表示していません）。</li>';
      } else if (!isFinite(annual)) {
        compoundLine = '<li>年利を入力してください（複利の目安は表示していません）。</li>';
      }
      host.innerHTML =
        '<div class="ta-calc-big">−' + fmtPrice(dd) + '% から戻すには +' + fmtPrice(rec) + '%</div>' +
        '<ul class="ta-calc-lines"><li>目安：' + table + '</li>' + compoundLine + '</ul>';
    }
    [["calcCap", renderPos], ["calcRiskPct", renderPos], ["calcEntry", renderPos],
     ["calcStop", renderPos], ["calcLot", renderPos], ["calcPosDir", renderPos],
     ["calcRrEntry", renderRr], ["calcRrStop", renderRr],
     ["calcRrTarget", renderRr], ["calcWinRate", renderRr],
     ["calcRevEntry", renderRev], ["calcRevStopPct", renderRev],
     ["calcRevTargetPct", renderRev], ["calcRevDir", renderRev],
     ["calcDd", renderDd], ["calcPrincipal", renderDd],
     ["calcAnnual", renderDd], ["calcYears", renderDd]
    ].forEach(function (pair) {
      var el = $(pair[0]);
      if (el) { el.addEventListener("input", pair[1]); el.addEventListener("change", pair[1]); }
    });
    renderPos(); renderRr(); renderRev(); renderDd();
  }

  function injectSearchView() {
    if ($("taSearch")) return;
    var main = document.querySelector("main") || document.body;
    var view = document.createElement("section");
    view.id = "taSearch";
    view.className = "view hidden";
    view.innerHTML =
      '<div class="card">' +
      '<div class="eyebrow">SEARCH · BOOKMARKS</div>' +
      "<h2>横断検索・ブックマーク</h2>" +
      '<p class="muted">レッスン・用語・チャート大全・ケーススタディ・ラボ画面をまとめて探せます。結果を押すと該当画面へ移動し、ブラウザの「戻る」で検索結果に戻れます。</p>' +
      '<label class="ta-search-label" for="taSearchInput"><b>キーワード</b></label>' +
      '<input id="taSearchInput" type="search" placeholder="例：損切り、ぺる、PER、決算、出来高" autocomplete="off">' +
      '<div class="ta-term-chips" id="taSearchSuggest"><span>よく使う言葉：</span></div>' +
      '<div id="taSearchResults" aria-live="polite"></div>' +
      '<div id="taBookmarkSection"><h3>ブックマーク</h3><div id="taBookmarkList"></div></div>' +
      "<h3>最近見た画面</h3>" +
      '<div class="ta-term-chips" id="taRecentList"></div>' +
      "</div>";
    main.appendChild(view);
    var input = $("taSearchInput"), timer = null;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { renderSearchResults(input.value); }, 120);
    });
    ["損切り", "PER", "決算", "出来高", "信用残", "ポジションサイズ"].forEach(function (word) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "ta-term-chip";
      c.textContent = word;
      c.addEventListener("click", function () {
        input.value = word;
        renderSearchResults(word);
      });
      $("taSearchSuggest").appendChild(c);
    });
    renderSearchResults("");
    renderBookmarkList();
    renderRecentList();
  }

  /* ---------- init ---------- */
  function init() {
    injectHomeQuick();
    injectLessonQuizzes();
    injectGlossaryIndex();
    renderTermsPlus();
    injectSimPlus();
    injectSrs();
    injectPrediction();
    injectReplay();
    injectCalculators();
    injectSearchView();
    injectViewBookmarks();
    updateBookmarkButtons();
    reconcile();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.addEventListener("load", reconcile);
})();
