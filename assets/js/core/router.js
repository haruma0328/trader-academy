(function () {
  "use strict";

  const listeners = new Set();

  function normalize(route) {
    if (!route) return "#home";
    return route.startsWith("#") ? route : "#" + route;
  }

  function current() {
    return normalize(window.location.hash);
  }

  function go(route, options) {
    const next = normalize(route);
    const settings = options || {};
    if (window.location.hash === next) {
      notify(next);
      return;
    }
    window.location.hash = next;
    if (settings.scroll !== false) {
      window.scrollTo({ top: 0, behavior: settings.smooth ? "smooth" : "instant" });
    }
  }

  function subscribe(callback) {
    if (typeof callback !== "function") return function () {};
    listeners.add(callback);
    return function () { listeners.delete(callback); };
  }

  function notify(route) {
    listeners.forEach(callback => callback(route));
  }

  window.addEventListener("hashchange", function () { notify(current()); });
  window.TARouter = Object.freeze({ current, go, normalize, subscribe });
})();
