(function () {
  "use strict";

  function restoreHome(options) {
    const opts = options || {};
    document.body.classList.remove("ta-route-mode", "ta-module-mode", "ta-v9-area-page");

    const course = document.getElementById("course");
    if (course) course.classList.add("hidden");

    const landing = document.getElementById("taStageLanding");
    if (landing) landing.style.display = "none";

    const header = document.getElementById("taRouteHeader");
    if (header) header.style.display = "none";

    const catalog = document.getElementById("taHomeCatalog");
    if (catalog) {
      catalog.style.display = "block";
      catalog.removeAttribute("hidden");
    }

    const hub = document.getElementById("taAreaHubV9");
    const detail = document.getElementById("taAreaDetailV9");
    const grid = catalog ? catalog.querySelector(".ta-area-grid") : null;
    if (hub) hub.hidden = false;
    if (detail) detail.hidden = true;
    if (grid) grid.classList.remove("ta-v9-detail");

    /* Some views live outside <main>; hide every view or they stay
       stacked under the home screen after using a back button. */
    document.querySelectorAll(".view").forEach(view => {
      view.classList.add("hidden");
    });

    document.querySelectorAll(".ta-lab-route-header,.ta-lab-route-footer,.ta-route-footer").forEach(element => element.remove());

    if (window.location.hash === "") {
      /* Normalize the initial entry instead of stacking a duplicate
         #home entry that traps the browser back button. */
      window.history.replaceState(null, "", "#home");
    } else if (window.location.hash !== "#home") {
      if (opts.fromHistory) {
        window.history.replaceState(null, "", "#home");
      } else {
        /* A real hash change creates a proper history entry, so the
           browser back button returns to the previous screen. */
        window.location.hash = "#home";
      }
    }
    window.dispatchEvent(new CustomEvent("tanavigation:home-restored"));
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function goBack(route) {
    if (typeof window.taRouteGo === "function") {
      window.taRouteGo(route);
    } else {
      window.location.hash = route;
    }
  }

  function openAccountView(viewId) {
    if (typeof window.TAViews === "object") {
      TAViews.go(viewId);
    } else {
      window.location.hash = "#view/" + viewId;
    }
    const menu = document.getElementById("taAccountMenu");
    const accountButton = document.getElementById("taAccountButton");
    if (menu) menu.hidden = true;
    if (accountButton) accountButton.setAttribute("aria-expanded", "false");
  }

  function updateAccountName() {
    const name = window.TAStorage
      ? TAStorage.read("ta_v21_learner_name", "")
      : "";
    const nameElement = document.getElementById("taAccountName");
    const avatar = document.querySelector(".ta-account-avatar");
    if (nameElement) nameElement.textContent = name || "アカウント";
    if (avatar) avatar.textContent = name ? String(name).trim().slice(0, 1) : "学";
  }

  function bindHeaderControls() {
    const brand = document.getElementById("taBrandHome");
    if (brand) brand.addEventListener("click", restoreHome);

    const accountButton = document.getElementById("taAccountButton");
    const menu = document.getElementById("taAccountMenu");
    if (accountButton && menu) {
      accountButton.addEventListener("click", () => {
        const isHidden = menu.hidden;
        menu.hidden = !isHidden;
        accountButton.setAttribute("aria-expanded", isHidden ? "true" : "false");
      });

      document.addEventListener("click", event => {
        if (!menu.hidden && !menu.contains(event.target) && !accountButton.contains(event.target)) {
          menu.hidden = true;
          accountButton.setAttribute("aria-expanded", "false");
        }
      });

      menu.querySelectorAll("[data-account-action]").forEach(button => {
        button.addEventListener("click", () => {
          const action = button.dataset.accountAction;
          if (action === "profile") openAccountView("account");
          if (action === "backup") openAccountView("account");
          if (action === "dashboard") openAccountView("dashboard");
        });
      });
    }

    updateAccountName();
  }

  function bindBackButtons() {
    bindHeaderControls();
    document.querySelectorAll("[data-ta-back]").forEach(button => {
      button.addEventListener("click", () => {
        const route = button.dataset.taBack || "#home";
        if (route === "#home") restoreHome();
        else goBack(route);
      });
    });
  }

  window.addEventListener("DOMContentLoaded", bindBackButtons);
  window.addEventListener("popstate", () => {
    if (window.location.hash === "" || window.location.hash === "#home") {
      restoreHome({ fromHistory: true });
    }
  });
  window.TANavigation = Object.freeze({ restoreHome, goBack, bindBackButtons, updateAccountName });
})();
