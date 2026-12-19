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

  const LEDGER_KEY = "ta_v1_game_ledger";
  const PROGRESS_KEY = "ta_v1_official_replay_progress";

  function parseJsonOrNull(text) {
    try { return JSON.parse(text); } catch (_) { return null; }
  }

  /* Official-capital data is merged, never blindly overwritten: restoring a
     backup taken before an official challenge must not roll the ledger back
     and make the challenge earnable again. On a fresh device the current
     state is empty, so migration from the backup still works. */
  function prepareImportedValue(key, value) {
    if (key !== LEDGER_KEY && key !== PROGRESS_KEY) return value;
    const game = window.TAGame;
    const currentRaw = window.localStorage.getItem(key);
    const current = currentRaw === null ? null : parseJsonOrNull(currentRaw);
    const restored = value == null ? null : parseJsonOrNull(value);
    try {
      if (game && key === LEDGER_KEY && game.mergeLedgerState) {
        return JSON.stringify(game.mergeLedgerState(current, restored));
      }
      if (game && key === PROGRESS_KEY && game.mergeOfficialProgress) {
        return JSON.stringify(game.mergeOfficialProgress(current, restored));
      }
    } catch (_) {}
    /* Fail closed: never store raw official-capital data from a backup
       without the sanitizing merge. Keep the current value if there is
       one, otherwise store an empty state. */
    if (currentRaw !== null) return currentRaw;
    return key === PROGRESS_KEY
      ? JSON.stringify({ version: 1, challenges: {}, last: null })
      : "null";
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
        window.localStorage.setItem(key, prepareImportedValue(key, String(payload.data[key])));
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

    /* Capture official-capital data before wiping: a backup that predates an
       official challenge (or omits the keys entirely) must not erase it. */
    const preserved = {};
    [LEDGER_KEY, PROGRESS_KEY].forEach(function (key) {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) preserved[key] = raw;
    });
    keys("ta_").forEach(remove);
    let restored = 0;
    const restoredKeys = {};
    for (const [key, value] of entries) {
      restoredKeys[key] = true;
      if (key === LEDGER_KEY || key === PROGRESS_KEY) {
        /* Temporarily put the current value back so the merge can see it. */
        if (preserved[key] !== undefined) window.localStorage.setItem(key, preserved[key]);
        if (write(key, prepareImportedValue(key, value))) restored++;
      } else if (write(key, value)) restored++;
    }
    [LEDGER_KEY, PROGRESS_KEY].forEach(function (key) {
      if (!restoredKeys[key] && preserved[key] !== undefined) {
        window.localStorage.setItem(key, preserved[key]);
      }
    });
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
