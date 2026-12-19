(function () {
  "use strict";

  const initializers = new Map();

  function register(viewId, initializer) {
    if (!viewId || typeof initializer !== "function") return;
    const list = initializers.get(viewId) || [];
    list.push(initializer);
    initializers.set(viewId, list);
  }

  function initialize(viewId) {
    const list = initializers.get(viewId) || [];
    list.forEach(initializer => {
      try { initializer(); } catch (error) { console.error(`[TARegistry] ${viewId}`, error); }
    });
  }

  function initializeVisibleViews() {
    document.querySelectorAll("main .view:not(.hidden)").forEach(view => initialize(view.id));
  }

  window.TARegistry = Object.freeze({ register, initialize, initializeVisibleViews });
})();
