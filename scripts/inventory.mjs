import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function collect(dir, extension) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collect(full, extension);
    return entry.isFile() && entry.name.endsWith(extension) ? [full] : [];
  });
}

const jsFiles = collect(path.join(root, "assets"), ".js");
const keys = new Set();
for (const file of jsFiles) {
  const text = fs.readFileSync(file, "utf8");
  for (const match of text.matchAll(/(?:localStorage\.getItem|localStorage\.setItem|localStorage\.removeItem)\s*\(\s*[`'"](ta_[A-Za-z0-9_.:-]+)[`'"]/g)) {
    keys.add(match[1]);
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  storageKeyCount: keys.size,
  storageKeys: [...keys].sort()
};

fs.mkdirSync(path.join(root, "docs/reports"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/reports/validation-storage-keys.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify(report, null, 2));
