import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const file = path.join(root, "index.html");
let html = fs.readFileSync(file, "utf8");

const duplicateTags = [
  /<title>TRADER ACADEMY<\/title>/g,
  /<script src="assets\/js\/core\/storage\.js\?v=2"><\/script>/g,
  /<script src="assets\/js\/core\/router\.js\?v=2"><\/script>/g,
  /<script src="assets\/js\/core\/views\.js\?v=1"><\/script>/g,
  /<script src="assets\/js\/core\/registry\.js\?v=1"><\/script>/g,
  /<script src="assets\/js\/core\/actions\.js\?v=2"><\/script>/g,
  /<link rel="stylesheet" href="assets\/css\/trader-academy\.bundle\.css">/g
];

function dedupe(pattern, replacement) {
  const matches = [...html.matchAll(pattern)];
  if (matches.length <= 1) return;
  let seen = false;
  html = html.replace(pattern, match => {
    if (seen) return "";
    seen = true;
    return match;
  });
}

duplicateTags.forEach(pattern => dedupe(pattern));

const scriptPattern = /<script\s+([^>]*?)src="(assets\/js\/script-\d{3}(?:\.js(?:\?[^" ]*)?))"([^>]*)><\/script>/g;
const scripts = new Map();
html = html.replace(scriptPattern, (full, before, src, after) => {
  const key = src.split("?", 1)[0];
  if (scripts.has(key)) return "";
  scripts.set(key, full);
  return full;
});

fs.writeFileSync(file, html, "utf8");
console.log(JSON.stringify({ scriptDeduplications: scripts.size }, null, 2));
