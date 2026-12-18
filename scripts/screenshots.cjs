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
    // Headless Chromium has no voices: a stand-in lets the Listen state show.
    await ctx.addInitScript(() => {
      const fake = { speak(u) { this.u = u; }, cancel() { const u = this.u; this.u = null; u?.onerror?.({ error: "canceled" }); } };
      Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: function (t) { this.text = t; }, configurable: true, writable: true });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(URL, { waitUntil: "networkidle" });
    await page.waitForSelector(".stage:not(.is-loading) canvas");
    await page.evaluate(() => document.fonts.ready);
    await settle(page, 2500);
    // Software WebGL is slow, so the model turns on Low power mode and says so.
    // Close that note for clean pictures (a real Chromebook rarely shows it).
    await page.click(".stage-notice__close").catch(() => {});
    const shot = async (state, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${state}.png`), fullPage: full });

    await shot("1-overview");
    if (name === "phone") await shot("1-overview-full", true);

    // A picked part: framed at about 40% of the view, other parts faded.
    // On the phone the card is a bottom sheet over the page.
    await page.click('.part-btn[data-part="nucleus"]');
    await settle(page);
    if (name !== "phone") await page.evaluate(() => window.scrollTo(0, 0));
    await shot("2-nucleus");
    if (name !== "phone") { await page.click('[data-act="listen"]'); await shot("2-nucleus-listen"); await page.click('[data-act="listen"]'); }
    if (name === "phone") { await page.click('[data-act="sheet-toggle"]'); await settle(page, 400); await shot("2-nucleus-sheet-more"); await page.click('[data-act="sheet-close"]'); }
    else await page.click('[data-act="clear"]');

    // Animal cell: faded plant parts, rounder shape, and the reason in the panel.
    await page.check("#toggle-compare");
    await settle(page, 2200);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("3-compare");
    if (name === "phone") { await page.evaluate(() => document.querySelector("#panel").scrollIntoView()); await shot("3-compare-panel"); }
    await page.uncheck("#toggle-compare");
    await settle(page, 1600);

    await page.click('[data-mode="tour"]');
    for (let i = 0; i < 4; i++) await page.click('[data-act="tour-next"]');
    await settle(page);
    await page.evaluate(() => document.querySelector(name === "phone" ? "#stage" : "body").scrollIntoView());
    await shot("4-tour");

    if (await page.locator('[data-act="sheet-toggle"][aria-expanded="false"]').count()) await page.click('[data-act="sheet-toggle"]'); // phone: the tour choice is under Show more
      await page.click('[data-act="tour-kind"][data-kind="protein"]');
    for (let i = 0; i < 3; i++) { await page.click('[data-act="tour-next"]'); await settle(page, 2600); }
    await page.evaluate(() => document.querySelector(name === "phone" ? "#stage" : "body").scrollIntoView());
    await shot("5-protein");

    await page.click('[data-act="sheet-close"]').catch(() => {});
    await page.click('[data-mode="challenge"]');
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("6-challenge", name === "phone");
    // No scrolling between choosing and checking: the screenshot shows what the learner sees.
    if (name === "phone") await page.evaluate(() => document.querySelector(".quiz__top").scrollIntoView());
    await page.check('input[name="answer"][value="mitochondria"]');
    await page.click('.quiz button[type="submit"]');
    await settle(page, 800);
    await shot("7-challenge-not-quite");
    await page.check('input[name="answer"][value="chloroplast"]');
    await page.click('.quiz button[type="submit"]');
    await settle(page);
    await shot("8-challenge-correct");
    await page.click('[data-act="quiz-next"]');
    for (const a of ["nucleus", "mitochondria", "wall", "vacuole", "golgi"]) {
      await page.check(`input[value="${a}"]`);
      await page.click('.quiz button[type="submit"]');
      await page.click('[data-act="quiz-next"]');
    }
    await page.fill("#results-name", "Sam Rivera");
    await page.evaluate(() => document.querySelector(".results").scrollIntoView({ block: "center" }));
    await settle(page, 600);
    await shot("9-results");

    await page.click('[data-mode="explore"]');
    await page.check("#toggle-flat");
    await settle(page, 600);
    await page.evaluate(() => document.querySelector("#stage").scrollIntoView());
    await shot("10-flat-diagram");

    const ws = await ctx.newPage();
    await ws.goto("file://" + path.join(ROOT, "worksheet.html"), { waitUntil: "networkidle" });
    await ws.evaluate(() => document.fonts.ready);
    await ws.screenshot({ path: path.join(OUT, `${name}-11-worksheet.png`), fullPage: true });
    if (name === "desktop") {
      await ws.emulateMedia({ media: "print" });
      await ws.pdf({ path: path.join(OUT, "worksheet-print.pdf"), format: "Letter", printBackground: true });
    }
    await ws.close();

    const webgl = await page.evaluate(() => !!document.querySelector(".stage__canvas"));
    console.log(`${name}: webgl=${webgl} errors=${errors.length ? errors.join(" | ") : "none"}`);
    await ctx.close();
  }
  await browser.close();
})();
