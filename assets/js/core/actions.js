(function () {
  "use strict";

  function routeTo(selector) {
    if (typeof window.taRouteGo !== "function") return;
    window.taRouteGo(selector);
  }

  document.addEventListener("click", function (event) {
    const target = event.target.closest("[data-ta-action]");
    if (!target) return;

    const action = target.dataset.taAction;
    if (action === "open-stage-01") {
      event.preventDefault();
      routeTo("#stage/01");
    }

    if (action === "reset-progress") {
      event.preventDefault();
      if (typeof window.resetProgress === "function") window.resetProgress();
    }

    if (action === "open-learning-support") {
      event.preventDefault();
      if (typeof window.switchView === "function") window.switchView("dashboard");
    }

    if (action === "save-profile") {
      event.preventDefault();
      if (typeof window.saveLearnerProfile === "function") window.saveLearnerProfile();
    }

    if (action === "toggle-study-timer") {
      event.preventDefault();
      if (typeof window.toggleStudyTimer === "function") window.toggleStudyTimer();
    }

    if (action === "export-learning-backup") {
      event.preventDefault();
      if (typeof window.exportLearningBackup === "function") window.exportLearningBackup();
    }

    if (action === "clear-review") {
      event.preventDefault();
      if (typeof window.clearReview === "function") window.clearReview();
    }

    if (action === "switch-view") {
      event.preventDefault();
      if (typeof window.switchView === "function") window.switchView(target.dataset.taView);
    }
  });

  document.addEventListener("input", function (event) {
    if (event.target.id === "searchTerm" && typeof window.renderTerms === "function") {
      window.renderTerms();
    }
  });

  document.addEventListener("change", function (event) {
    if (event.target.id === "weeklyGoal" && typeof window.saveWeeklyGoal === "function") {
      window.saveWeeklyGoal();
    }
  });
})();
