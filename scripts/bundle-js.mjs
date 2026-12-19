import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const jsDir = path.join(root, "assets/js");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

const refs = [...html.matchAll(/<script[^>]*src="assets\/js\/([^"?]+)(?:\?[^"]*)?"[^>]*><\/script>/gi)]
  .map(match => match[1]);
const files = [...new Set(refs)];

const chunks = files.map(name => {
  const file = path.join(jsDir, name);
  if (!fs.existsSync(file)) throw new Error(`Missing script: ${file}`);
  const source = fs.readFileSync(file, "utf8");
  return `/* === ${name} === */\n${source.replace(/\s+$/g, "")}`;
});

fs.mkdirSync(path.join(jsDir, "bundles"), { recursive: true });
fs.writeFileSync(path.join(jsDir, "bundles/trader-academy.bundle.js"), chunks.join("\n\n") + "\n", "utf8");
console.log(JSON.stringify({ bundledScripts: files.length, output: "assets/js/bundles/trader-academy.bundle.js" }, null, 2));
