#!/usr/bin/env node
/*
 * Brand rule check for this project's own files (not the copied kit files):
 * no raw hex colors, no px font sizes or px spacing, no shadows other than
 * the shadow tokens, no gradients. Values must come from tokens.css.
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const FILES = ["css/app.css", "css/worksheet.css", ...fs.readdirSync(path.join(ROOT, "src")).map((f) => "src/" + f)];
const RULES = [
  [/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/g, "raw hex color"],
  [/\b\d+(\.\d+)?px\b/g, "px value (use a token)"],
  [/box-shadow:(?!\s*var\(--shadow)/g, "shadow that is not a shadow token"],
  [/gradient\(/g, "gradient"],
  [/font-family:(?!\s*var\()/g, "font family that is not a token"],
];
let bad = 0;
console.log("Brand token rules (project files)");
for (const f of FILES) {
  const lines = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n");
  let fileBad = 0;
  lines.forEach((line, i) => {
    if (f.endsWith(".js") && /^\s*(\/\/|\*)/.test(line)) return; // comments
    for (const [re, what] of RULES) {
      if (f.endsWith(".js") && what.startsWith("px")) continue; // JS positions pins in px at runtime
      for (const m of line.matchAll(re)) {
        fileBad++;
        console.log(`  FAIL  ${f}:${i + 1}  ${what}: ${m[0]}`);
      }
    }
  });
  if (!fileBad) console.log(`  pass  ${f}`);
  bad += fileBad;
}
if (bad) { console.log(`\n${bad} brand rule problem(s).`); process.exit(1); }
console.log("");
