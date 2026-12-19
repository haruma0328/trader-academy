import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const file = path.join(root, "index.html");
let html = fs.readFileSync(file, "utf8");

const pattern = /onclick="switchView\('([A-Za-z][A-Za-z0-9_-]*)'\)"/g;
let count = 0;
html = html.replace(pattern, (match, view) => {
  count++;
  return `type="button" data-ta-action="switch-view" data-ta-view="${view}"`;
});

fs.writeFileSync(file, html, "utf8");
console.log(JSON.stringify({ migratedSwitchViewButtons: count }, null, 2));
