import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

function copyEntry(source, target) {
  fs.cpSync(source, target, { recursive: true, force: true });
}

copyEntry(path.join(root, "index.html"), path.join(dist, "index.html"));
copyEntry(path.join(root, "assets"), path.join(dist, "assets"));
if (fs.existsSync(path.join(root, "pages"))) copyEntry(path.join(root, "pages"), path.join(dist, "pages"));

const distIndexPath = path.join(dist, "index.html");
let distHtml = fs.readFileSync(distIndexPath, "utf8");
const numberedScriptPattern = /<script\b[^>]*src="assets\/js\/script-\d{3}(?:\.js(?:\?[^\"]*)?)"[^>]*><\/script>/gi;
distHtml = distHtml.replace(numberedScriptPattern, "");
distHtml = distHtml.replace("</body>", '<script src="assets/js/bundles/trader-academy.bundle.js?v=dist-1"></script>\n</body>');
fs.writeFileSync(distIndexPath, distHtml, "utf8");

for (const name of ["README.md", "package.json", "favicon.svg"]) {
  const source = path.join(root, name);
  if (fs.existsSync(source)) copyEntry(source, path.join(dist, name));
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/gi)]
  .map(match => match[1].split(/[?#]/, 1)[0])
  .filter(ref => ref && !ref.startsWith("http") && !ref.startsWith("#"));
const missing = [...new Set(refs.filter(ref => !fs.existsSync(path.join(root, ref))))];

function countFiles(dir, extension) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).reduce((total, entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return total + countFiles(full, extension);
    return total + (entry.isFile() && entry.name.endsWith(extension) ? 1 : 0);
  }, 0);
}

const cssBundle = path.join(root, "assets/css/trader-academy.bundle.css");
const jsBundle = path.join(root, "assets/js/bundles/trader-academy.bundle.js");
const reportDistHtml = fs.readFileSync(path.join(dist, "index.html"), "utf8");

const report = {
  builtAt: new Date().toISOString(),
  missingResources: missing,
  bundles: {
    css: fs.existsSync(cssBundle),
    js: fs.existsSync(jsBundle),
    cssBytes: fs.existsSync(cssBundle) ? fs.statSync(cssBundle).size : 0,
    jsBytes: fs.existsSync(jsBundle) ? fs.statSync(jsBundle).size : 0,
    distNumberedScriptRefs: (reportDistHtml.match(/assets\/js\/script-\d{3}(?:\.js)?/g) || []).length
  },
  counts: {
    css: countFiles(path.join(root, "assets/css"), ".css"),
    js: countFiles(path.join(root, "assets/js"), ".js"),
    fragments: countFiles(path.join(root, "assets/fragments"), ".js"),
    data: countFiles(path.join(root, "assets/data"), ".js")
  }
};

fs.writeFileSync(path.join(dist, "build-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report, null, 2));
if (missing.length) process.exitCode = 1;
