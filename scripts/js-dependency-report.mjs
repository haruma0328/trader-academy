import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const jsDir = path.join(root, "assets/js");
const files = fs.readdirSync(jsDir)
  .filter(name => /^script-\d{3}\.js$/.test(name))
  .sort();

const groups = {
  core: [],
  curriculum: [],
  learningSupport: [],
  analysisLab: [],
  laterExpansion: [],
  routeAndCatalog: []
};

for (const name of files) {
  const number = Number(name.match(/script-(\d{3})\.js/)[1]);
  const text = fs.readFileSync(path.join(jsDir, name), "utf8");
  if (number >= 189) groups.routeAndCatalog.push(name);
  else if (number >= 174 || /learning|master|profile|dashboard|coach|reasoning|practice|glossary|review/i.test(text)) groups.learningSupport.push(name);
  else if (number >= 99 || /lab|analysis|valuation|capital|quality|risk|market|financial/i.test(text)) groups.analysisLab.push(name);
  else if (number <= 18 || /lesson|quiz|progress|study/i.test(text)) groups.curriculum.push(name);
  else groups.laterExpansion.push(name);
}

const report = {
  generatedAt: new Date().toISOString(),
  scriptCount: files.length,
  groups,
  migration: {
    preserveLoadOrder: true,
    nextStep: "機能別モジュールへ段階移行し、script番号への依存を段階的に解消"
  }
};

fs.mkdirSync(path.join(root, "docs/reports"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/reports/javascript-dependency-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ scriptCount: files.length, groupCounts: Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.length])) }, null, 2));
