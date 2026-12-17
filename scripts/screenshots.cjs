#!/usr/bin/env node
/*
 * Screenshots of the model at Chromebook, desktop and phone sizes, in a few
 * states, saved to docs/screenshots/. Usage: npm run screenshots [-- --only=name]
 * Headless Chromium draws WebGL in software (SwiftShader), so this is slower
 * than a real Chromebook.
 */
const path = require("path");
const fs = require("fs");
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs/screenshots");
const URL = "file://" + path.join(ROOT, "index.html");
const only = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7);

const SIZES = [
  { name: "chromebook", viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  { name: "desktop", viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
  { name: "phone", ...devices["iPhone 13"] },
];

async function settle(page, ms = 1800) { await page.waitForTimeout(ms); }

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const size of SIZES) {
    if (only && !size.name.startsWith(only)) continue;
    const { name, ...opts } = size;
    const ctx = await browser.newContext({ ...opts, reducedMotion: "no-preference" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await settle(page, 2500);
    const shot = async (state, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${state}.png`), fullPage: full });

    await shot("1-overview");
    if (name === "phone") await shot("1-overview-full", true);

    await page.click('.part-btn[data-part="nucleus"]');
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("2-nucleus");
    if (name === "phone") { await page.evaluate(() => document.querySelector("#stage").scrollIntoView()); await shot("2-nucleus-scrolled"); }

    await page.click('[data-act="clear"]');
    await page.check("#toggle-compare");
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("3-compare");
    await page.uncheck("#toggle-compare");

    await page.click('[data-mode="tour"]');
    await page.click('[data-act="tour-next"]');
    await page.click('[data-act="tour-next"]');
    await page.click('[data-act="tour-next"]');
    await page.click('[data-act="tour-next"]');
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("4-tour");

    await page.click('[data-mode="challenge"]');
    await page.check('input[name="answer"][value="mitochondria"]');
    await page.click('.quiz button[type="submit"]');
    await settle(page, 800);
    if (name === "phone") await page.evaluate(() => document.querySelector("#panel").scrollIntoView());
    else await page.evaluate(() => window.scrollTo(0, 0));
    await shot("5-challenge-not-quite");
    await page.check('input[name="answer"][value="chloroplast"]');
    await page.click('.quiz button[type="submit"]');
    await settle(page);
    if (name === "phone") await page.evaluate(() => document.querySelector("#panel").scrollIntoView());
    await shot("6-challenge-correct");

    await page.click('[data-mode="explore"]');
    await page.check("#toggle-flat");
    await settle(page, 600);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("7-flat-diagram");

    const webgl = await page.evaluate(() => !!document.querySelector(".stage__canvas"));
    console.log(`${name}: webgl=${webgl} errors=${errors.length ? errors.join(" | ") : "none"}`);
    await ctx.close();
  }
  await browser.close();
})();
