import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

function duplicates(pattern) {
  const values = [...html.matchAll(pattern)].map(match => match[1]);
  const counts = new Map();
  values.forEach(value => counts.set(value, (counts.get(value) || 0) + 1));
  return [...counts].filter(([, count]) => count > 1).map(([value, count]) => ({ value, count }));
}

const result = {
  scriptRefCount: [...html.matchAll(/<script[^>]*src="([^"]+)"/gi)].length,
  scriptDuplicates: duplicates(/<script[^>]*src="([^"]+)"/gi),
  cssRefCount: [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)].length,
  cssDuplicates: duplicates(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi)
};

console.log(JSON.stringify(result, null, 2));
if (result.scriptDuplicates.length || result.cssDuplicates.length) process.exitCode = 1;
