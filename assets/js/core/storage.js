(function () {
  "use strict";

  function canUseStorage() {
    try { return typeof window !== "undefined" && !!window.localStorage; } catch (_) { return false; }
  }

  function read(key, fallback) {
    try {
      const value = window.localStorage.getItem(key);
      if (value === null) return fallback;
      try { return JSON.parse(value); } catch (_) { return value; }
    } catch (_) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      window.localStorage.setItem(key, serialized);
      return true;
    } catch (_) {
      return false;
    }
  }

  function remove(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function keys(prefix) {
    const result = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && (!prefix || key.startsWith(prefix))) result.push(key);
      }
    } catch (_) {}
    return result;
  }

  function exportData(prefix) {
    const data = {};
    keys(prefix).forEach(function (key) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) data[key] = raw;
    });
    return {
      format: "trader-academy-storage",
      version: 1,
      exportedAt: new Date().toISOString(),
      data
    };
  }

  function importData(payload, options) {
    const settings = options || {};
    if (!payload || payload.format !== "trader-academy-storage" || !payload.data || typeof payload.data !== "object") {
      return { ok: false, reason: "unsupported-format" };
    }

    let restored = 0;
    for (const key of Object.keys(payload.data)) {
      if (!/^ta_[A-Za-z0-9_.:-]+$/.test(key)) continue;
      if (settings.overwrite === false && window.localStorage.getItem(key) !== null) continue;
      try {
        window.localStorage.setItem(key, String(payload.data[key]));
        restored++;
      } catch (_) {
        return { ok: false, reason: "storage-error", restored };
      }
    }
    return { ok: true, restored };
  }

  function exportLearningBackup(schema, version) {
    return {
      schema,
      version,
      createdAt: new Date().toISOString(),
      app: "TRADER ACADEMY",
      data: exportData("ta_").data
    };
  }

  function importLearningBackup(payload, schema, version) {
    if (!payload || payload.schema !== schema || payload.version !== version) {
      return { ok: false, reason: "unsupported-format", restored: 0 };
    }
    if (!payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
      return { ok: false, reason: "unsupported-format", restored: 0 };
    }

    const entries = Object.entries(payload.data);
    if (entries.length > 100) return { ok: false, reason: "too-many-entries", restored: 0 };
    for (const [key, value] of entries) {
      if (!key.startsWith("ta_") || typeof value !== "string" || value.length > 500000) {
        return { ok: false, reason: "invalid-entry", restored: 0 };
      }
    }

    keys("ta_").forEach(remove);
    let restored = 0;
    for (const [key, value] of entries) {
      if (write(key, value)) restored++;
    }
    return { ok: true, restored };
  }

  window.TAStorage = Object.freeze({
    canUseStorage,
    read,
    write,
    remove,
    keys,
    exportData,
    importData,
    exportLearningBackup,
    importLearningBackup
  });
})();
