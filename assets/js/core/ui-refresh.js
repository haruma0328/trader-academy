(function () {
  "use strict";

  function suffixFor(labelText) {
    if (/税率|割引率|成長率|変化|確信|比率|確度|％|%/i.test(labelText)) return "%";
    if (/期間|年/.test(labelText)) return "年";
    return "";
  }

  function updateRange(range, valueBox) {
    const min = Number(range.min || 0);
    const max = Number(range.max || 100);
    const value = Number(range.value || 0);
    const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
    range.style.setProperty("--range-value", `${Math.max(0, Math.min(100, percent))}%`);
    if (valueBox) valueBox.textContent = `${range.value}${suffixFor(valueBox.dataset.label || "")}`;
  }

  function enhanceRange(range) {
    if (range.dataset.taRangeEnhanced === "1") return;
    range.dataset.taRangeEnhanced = "1";

    const label = range.closest("label");
    const labelText = label ? label.textContent.replace(/\s+/g, " ").trim() : range.id;
    let valueBox = null;

    if (label) {
      valueBox = label.querySelector("strong, output, .ta-range-value");
    }

    if (!valueBox && label) {
      valueBox = document.createElement("span");
      valueBox.className = "ta-range-value";
      valueBox.dataset.label = labelText;
      label.appendChild(valueBox);
    }

    if (valueBox && !valueBox.classList.contains("ta-range-value")) {
      valueBox.classList.add("ta-range-value");
    }

    const rangeRow = range.closest(".ta-range-row");
    if (!rangeRow && label) {
      const row = document.createElement("span");
      row.className = "ta-range-row";
      range.before(row);
      row.append(range);
      if (valueBox) row.append(valueBox);
    }

    if (valueBox) {
      valueBox.dataset.label = labelText;
      updateRange(range, valueBox);
      range.addEventListener("input", () => updateRange(range, valueBox));
      range.addEventListener("change", () => updateRange(range, valueBox));
    } else {
      updateRange(range, null);
      range.addEventListener("input", () => updateRange(range, null));
      range.addEventListener("change", () => updateRange(range, null));
    }
  }

  function initialize() {
    document.querySelectorAll('input[type="range"]').forEach(enhanceRange);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize);
  else initialize();

  window.TAUIRefresh = Object.freeze({ initialize });
})();
