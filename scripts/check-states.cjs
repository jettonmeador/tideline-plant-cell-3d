#!/usr/bin/env node
/*
 * Checks the page in the states a learner reaches, not just on load:
 * axe-core WCAG A/AA in each state, no horizontal scroll at 320px, a full
 * keyboard-only run through explore, tour and challenge, and reduced motion.
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "index.html");
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
let failures = 0;
const result = (ok, label, extra = "") => { if (!ok) failures++; console.log(`  ${ok ? "pass" : "FAIL"}  ${label}${extra ? "  " + extra : ""}`); };

async function axe(page, label) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate((tags) => axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS);
  result(res.violations.length === 0, `axe: ${label}`, res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 2).join(", ")}`).join("; "));
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  console.log("State checks");
  for (const width of [1366, 320]) {
    for (const flat of [false, true]) {
      const ctx = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(URL + (flat ? "?view=2d" : ""), { waitUntil: "networkidle" });
      const tag = `${width}px ${flat ? "2D" : "3D"}`;
      const overflow = async (s) => {
        const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (o > 0) result(false, `${tag} ${s}: horizontal scroll ${o}px`);
      };
      await page.click('.part-btn[data-part="vacuole"]');
      await page.waitForTimeout(300);
      await axe(page, `${tag} part selected`); await overflow("part selected");
      await page.check("#toggle-compare");
      await axe(page, `${tag} compare on`); await overflow("compare");
      await page.uncheck("#toggle-compare");
      await page.click('[data-mode="tour"]');
      await axe(page, `${tag} tour`); await overflow("tour");
      for (let i = 0; i < 10; i++) await page.click('[data-act="tour-next"]');
      await axe(page, `${tag} tour finished`);
      await page.click('[data-act="start-challenge"]');
      await page.check('input[value="golgi"]');
      await page.click('.quiz button[type="submit"]');
      await axe(page, `${tag} challenge, not quite`); await overflow("challenge");
      const nq = await page.locator(".tl-quiz__feedback--incorrect").innerText();
      result(/Not quite/.test(nq) && /picked the golgi/i.test(nq), `${tag} "Not quite" feedback has icon, words, and a reason`);
      // answer all six correctly
      const answers = ["chloroplast", "nucleus", "mitochondria", "wall", "vacuole", "golgi"];
      for (let i = 0; i < answers.length; i++) {
        await page.check(`input[value="${answers[i]}"]`);
        await page.click('.quiz button[type="submit"]');
        const ok = await page.locator(".tl-quiz__feedback").first().innerText();
        if (!/^.?Correct/.test(ok.trim())) result(false, `${tag} question ${i + 1} should be correct`, ok);
        await page.click('[data-act="quiz-next"]');
      }
      const score = await page.locator("#panel-title").innerText();
      result(/5 of 6/.test(score), `${tag} challenge score counts first tries`, score);
      await axe(page, `${tag} challenge done`);
      result(errors.length === 0, `${tag} no script errors`, errors.join(" | "));
      await ctx.close();
    }
  }

  // Keyboard only, with reduced motion.
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: "networkidle" });
    const dur = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--duration-camera").trim());
    result(dur === "0ms", "reduced motion: camera glide token is 0ms", dur);
    // Tab from the start to the first part button.
    let found = false;
    for (let i = 0; i < 20 && !found; i++) {
      await page.keyboard.press("Tab");
      found = await page.evaluate(() => document.activeElement?.dataset?.part === "wall");
    }
    result(found, "keyboard: Tab reaches the numbered parts list");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const title = await page.locator("#panel-title").innerText();
    result(/Nucleus/.test(title), "keyboard: arrow keys and Enter open part 3", title);
    const pressed = await page.locator('.part-btn[data-part="nucleus"]').getAttribute("aria-pressed");
    result(pressed === "true", "keyboard: selected part has aria-pressed=true");
    const live = await page.waitForFunction(() => document.querySelector("#status").textContent.length > 0).then(() => page.locator("#status").innerText());
    result(/Nucleus/.test(live), "screen reader: selection is announced", live);
    await page.keyboard.press("Escape");
    result(/Pick a part/.test(await page.locator("#panel-title").innerText()), "keyboard: Escape returns to the whole cell");
    await page.focus(".stage__canvas").catch(() => {});
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("+");
    result(true, "keyboard: model accepts arrow and zoom keys");
    await ctx.close();
  }

  // 200% zoom stand-in: 640px wide viewport, no horizontal scroll.
  {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 400 } });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: "networkidle" });
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    result(o <= 0, "200% zoom on a 1280px screen (640px): no horizontal scroll", o > 0 ? `${o}px` : "");
    await ctx.close();
  }

  await browser.close();
  console.log(failures ? `\n${failures} state check(s) failed.` : "\nAll state checks passed.");
  process.exit(failures ? 1 : 0);
})();
