#!/usr/bin/env node
/*
 * Builds the share preview image (assets/share/plant-cell-share.png, 1200×630)
 * from the brand tokens, the self-hosted fonts, the wordmark and the model's
 * own 2D diagram, so the preview always matches the page. Usage: npm run share-image
 */
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const url = (f) => "file://" + path.join(ROOT, f);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  // Take the flat diagram straight from the page, with its numbered pins.
  await page.goto(url("index.html?view=2d"), { waitUntil: "networkidle" });
  await page.waitForSelector(".stage__diagram svg");
  const svg = await page.$eval(".stage__diagram svg", (s) => {
    const c = s.cloneNode(true);
    c.removeAttribute("role"); c.setAttribute("aria-hidden", "true");
    c.querySelectorAll("title, desc").forEach((n) => n.remove());
    c.querySelectorAll(".d2-pin").forEach((n) => n.setAttribute("transform", n.getAttribute("transform").replace(/scale\([^)]*\)/, "scale(1.15)")));
    return c.outerHTML;
  });
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <link rel="stylesheet" href="${url("tokens.css")}"><link rel="stylesheet" href="${url("components.css")}"><link rel="stylesheet" href="${url("css/app.css")}">
    <style>
      html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
      body { background: var(--color-bg); display: grid; grid-template-columns: 1fr 39rem; align-items: center; gap: var(--space-8); padding: 0 var(--space-12) 0 var(--space-16); box-sizing: border-box; }
      .t { display: flex; flex-direction: column; gap: var(--space-5); }
      .t img { width: 16rem; height: auto; }
      .t h1 { font: var(--weight-medium) 4.25rem/1.02 var(--font-heading); letter-spacing: var(--tracking-tight); color: var(--color-heading); margin: 0; }
      .t h1 em { color: var(--color-accent); }
      .t .tl-overline { margin: 0; }
      .t p.sub { font-size: var(--text-xl); line-height: var(--leading-snug); color: var(--color-text); margin: 0; max-width: 26rem; }
      .d { background: var(--color-surface); border: var(--border-hairline); border-radius: var(--radius-lg); padding: var(--space-5); }
      .d svg { display: block; width: 100%; height: auto; }
    </style></head><body class="tl-base">
    <div class="t">
      <img src="${url("assets/logo/tideline-wordmark.svg")}" alt="">
      <p class="tl-overline">Interactive model · Grade 7 life science</p>
      <h1>Inside a <em>plant</em> cell</h1>
      <p class="sub">Turn it, take the tour, and find every part.</p>
    </div>
    <div class="d">${svg}</div>
  </body></html>`;
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, "assets/share/plant-cell-share.png") });
  await browser.close();
  console.log("assets/share/plant-cell-share.png");
})();
