import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sectionIds = new Set([...html.matchAll(/<section\b[^>]*\bid="([A-Za-z][A-Za-z0-9_-]*)"/gi)].map(match => match[1]));
const fragmentDir = path.join(root, "assets/fragments");
let fragmentIds = [];
if (fs.existsSync(fragmentDir)) {
  for (const name of fs.readdirSync(fragmentDir).filter(name => name.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(fragmentDir, name), "utf8");
    fragmentIds.push(...[...source.matchAll(/"id":"([A-Za-z][A-Za-z0-9_-]*)"/g)].map(match => match[1]));
  }
}
fragmentIds.forEach(id => sectionIds.add(id));

/* Views injected at runtime by interactive-plus.js (calculators, taSearch)
   have no static <section>; treat their view.id assignments as sections so
   they stay covered by this regression check. */
const dynamicViewIds = [];
for (const rel of ["assets/js/interactive-plus.js", "assets/js/game-plus.js"]) {
  const interactivePath = path.join(root, rel);
  if (!fs.existsSync(interactivePath)) continue;
  const source = fs.readFileSync(interactivePath, "utf8");
  for (const match of source.matchAll(/view\.id = "([A-Za-z][A-Za-z0-9_-]*)"/g)) {
    dynamicViewIds.push(match[1]);
    sectionIds.add(match[1]);
  }
}

/* Hash routes that are not data-view screens: home, hub areas, and the
   parameterized families handled by the route guard. */
const hashRoutes = [
  "#home",
  "#area/curriculum",
  "#area/lab",
  "#area/support",
  "#catalog/foundation",
  "#catalog/advanced",
  "#stage/:nn",
  "#lesson/:nn-:nn",
  "#view/:id",
  "#lab/:id"
];

const routeIds = [
  ...[...html.matchAll(/data-view="([A-Za-z][A-Za-z0-9_-]*)"/g)].map(match => match[1]),
  ...dynamicViewIds
];
const uniqueRouteIds = [...new Set(routeIds)].sort();
const missingSections = uniqueRouteIds.filter(id => !sectionIds.has(id));

const catalogFiles = [
  path.join(root, "assets/data/lesson-catalog.js"),
  path.join(root, "assets/data/lab-catalog.js")
];

const report = {
  generatedAt: new Date().toISOString(),
  routeIdCount: uniqueRouteIds.length,
  routeIds: uniqueRouteIds,
  dynamicViewIds: [...new Set(dynamicViewIds)].sort(),
  hashRoutes,
  missingSections,
  catalogsPresent: catalogFiles.map(file => fs.existsSync(file)),
  result: missingSections.length ? "fail" : "pass"
};

fs.mkdirSync(path.join(root, "docs/reports"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/reports/route-regression.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report, null, 2));
if (missingSections.length) process.exitCode = 1;
