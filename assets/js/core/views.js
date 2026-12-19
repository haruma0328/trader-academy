(function () {
  "use strict";

  function go(viewId) {
    if (!viewId) return;
    window.location.hash = "#view/" + viewId;
  }

  function show(viewId) {
    const section = document.getElementById(viewId);
    if (!section) return false;
    if (typeof window.switchView === "function") window.switchView(viewId);
    document.querySelectorAll("main .view").forEach(view => {
      view.classList.toggle("hidden", view.id !== viewId);
    });
    document.querySelectorAll("#mainNav button[data-view], #lessonNav button[data-view]").forEach(button => {
      button.classList.toggle("active", button.dataset.view === viewId);
    });
    if (window.TARegistry) window.TARegistry.initialize(viewId);
    window.scrollTo({ top: 0, behavior: "instant" });
    return true;
  }

  function renderHash() {
    const match = window.location.hash.match(/^#view\/([A-Za-z0-9_-]+)$/);
    if (match) show(match[1]);
  }

  window.addEventListener("hashchange", renderHash);
  window.addEventListener("DOMContentLoaded", function () {
    renderHash();
    if (window.TARegistry) window.TARegistry.initializeVisibleViews();
  });
  window.TAViews = Object.freeze({ go, show, renderHash });
})();
