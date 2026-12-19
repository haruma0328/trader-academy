import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function collectFiles(dir, extension) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(full, extension);
    return entry.isFile() && entry.name.endsWith(extension) ? [full] : [];
  });
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = collectFiles(path.join(root, "assets/css"), ".css");
const js = collectFiles(path.join(root, "assets/js"), ".js");
const fragments = collectFiles(path.join(root, "assets/fragments"), ".js");
const data = collectFiles(path.join(root, "assets/data"), ".js");

const inlineHandlers = [...html.matchAll(/\bon[a-z]+\s*=/gi)].length;
const inlineStyles = [...html.matchAll(/\sstyle\s*=/gi)].length;

const report = {
  generatedAt: new Date().toISOString(),
  counts: {
    css: css.length,
    js: js.length,
    fragments: fragments.length,
    data: data.length,
    inlineHandlers,
    inlineStyles
  },
  assets: {
    css: css.map(file => path.relative(root, file).replace(/\\/g, "/")).sort(),
    js: js.map(file => path.relative(root, file).replace(/\\/g, "/")).sort(),
    fragments: fragments.map(file => path.relative(root, file).replace(/\\/g, "/")).sort(),
    data: data.map(file => path.relative(root, file).replace(/\\/g, "/")).sort()
  },
  migration: {
    sharedCore: ["assets/js/core/storage.js", "assets/js/core/router.js", "assets/js/core/actions.js"],
    preserveExistingKeys: true,
    inlineHandlerTarget: "段階的にdata-ta-actionまたはaddEventListenerへ移行"
  }
};

fs.mkdirSync(path.join(root, "docs/reports"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/reports/assets-manifest.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report.counts, null, 2));
