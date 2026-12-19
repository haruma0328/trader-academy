import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const htmlPath = path.join(root, "index.html");
const html = fs.readFileSync(htmlPath, "utf8");

const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/gi)]
  .map(match => match[1])
  .filter(ref => ref && !ref.startsWith("http") && !ref.startsWith("#"));

const missing = [...new Set(refs
  .map(ref => ref.split(/[?#]/, 1)[0])
  .filter(ref => !fs.existsSync(path.join(root, ref))))];

function collectFiles(dir, extension) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(full, extension);
    return entry.isFile() && entry.name.endsWith(extension) ? [full] : [];
  });
}

const scriptFiles = [
  ...collectFiles(path.join(root, "assets/js"), ".js"),
  ...collectFiles(path.join(root, "assets/fragments"), ".js"),
  ...collectFiles(path.join(root, "assets/data"), ".js")
];
const syntaxErrors = [];
for (const file of scriptFiles) {
  try {
    new vm.Script(fs.readFileSync(file, "utf8"), { filename: file });
  } catch (error) {
    syntaxErrors.push({ file: path.relative(root, file), message: error.message });
  }
}

const ids = [...html.matchAll(/\bid="([^"]+)"/gi)].map(match => match[1]);
const duplicateIds = Object.entries(ids.reduce((counts, id) => {
  counts[id] = (counts[id] || 0) + 1;
  return counts;
}, {})).filter(([, count]) => count > 1).map(([id, count]) => ({ id, count }));

const inlineHandlers = [...html.matchAll(/\bon[a-z]+\s*=/gi)].length;
const inlineStyles = [...html.matchAll(/\sstyle\s*=/gi)].length;

const pageManifestPath = path.join(root, "pages", "pages-manifest.json");
let pageManifest = null;
const pageManifestErrors = [];
if (!fs.existsSync(pageManifestPath)) {
  pageManifestErrors.push("pages/pages-manifest.json is missing");
} else {
  try {
    pageManifest = JSON.parse(fs.readFileSync(pageManifestPath, "utf8"));
    if (pageManifest.pageCount < 50) pageManifestErrors.push(`unexpected pageCount: ${pageManifest.pageCount}`);
    for (const page of pageManifest.pages || []) {
      if (!fs.existsSync(path.join(root, page.file))) pageManifestErrors.push(`missing page: ${page.file}`);
    }
  } catch (error) {
    pageManifestErrors.push(`invalid page manifest: ${error.message}`);
  }
}

const result = {
  checkedAt: new Date().toISOString(),
  missingResources: missing,
  javascriptSyntaxErrors: syntaxErrors,
  duplicateHtmlIds: duplicateIds,
  resourceCount: refs.length,
  javascriptFileCount: scriptFiles.length,
  inlineHandlerCount: inlineHandlers,
  inlineStyleCount: inlineStyles,
  pageManifest: pageManifest ? {
    pageCount: pageManifest.pageCount,
    categoryCounts: pageManifest.categories
  } : null,
  pageManifestErrors
};

console.log(JSON.stringify(result, null, 2));

if (missing.length || syntaxErrors.length || duplicateIds.length || pageManifestErrors.length) process.exitCode = 1;
