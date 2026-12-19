import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const cssDir = path.join(root, "assets/css");
const files = ["base.css","route-mode.css","module-mode.css","home-categories.css","contingent139.css","equitycomp141.css","fx142.css","impair143.css","dcf160.css","cashflow179.css","capital192.css","forecast197.css","quality194.css","home-catalog.css","course-choice.css","home-dashboard.css","home-admin-links.css"];

const chunks = files.map(name => {
  const css = fs.readFileSync(path.join(cssDir, name), "utf8");
  return `/* === ${name} === */\n${css.replace(/\s+$/g, "")}\n`;
});

const refreshCss = fs.existsSync(path.join(cssDir, "ui-refresh.css"))
  ? fs.readFileSync(path.join(cssDir, "ui-refresh.css"), "utf8")
  : "";
fs.writeFileSync(path.join(cssDir, "trader-academy.bundle.css"), chunks.join("\n") + (refreshCss ? "\n\n/* === ui-refresh.css === */\n" + refreshCss : "") + "\n", "utf8");

const indexPath = path.join(root, "index.html");
let html = fs.readFileSync(indexPath, "utf8");
const stylesheetPattern = /<link\s+rel="stylesheet"(?:\s+id="[^"]*")?\s+href="assets\/css\/style-\d{3}\.css">/g;
html = html.replace(stylesheetPattern, "");
html = html.replace(/\n?<link rel="stylesheet" href="assets\/css\/trader-academy\.bundle\.css">/g, "");
html = html.replace("<title>TRADER ACADEMY</title>", "<title>TRADER ACADEMY</title>\n<link rel=\"stylesheet\" href=\"assets/css/trader-academy.bundle.css\">");
fs.writeFileSync(indexPath, html, "utf8");

console.log(JSON.stringify({ bundledFiles: files.length, output: "assets/css/trader-academy.bundle.css" }, null, 2));
