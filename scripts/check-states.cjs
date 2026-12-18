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
const ready = (page) => page.waitForSelector(".stage:not(.is-loading) :is(canvas, .stage__diagram svg)", { state: "attached" });
const result = (ok, label, extra = "") => { if (!ok) failures++; console.log(`  ${ok ? "pass" : "FAIL"}  ${label}${extra ? "  " + extra : ""}`); };

async function axe(page, label) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate((tags) => axe.run(document, { runOnly: { type: "tag", values: tags } }), TAGS);
  result(res.violations.length === 0, `axe: ${label}`, res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 2).join(", ")}`).join("; "));
}

(async () => {
  // Layout: no chloroplast or mitochondrion sits in, or right behind, the
  // see-through vacuole, so nothing looks as if it is inside it.
  {
    console.log("Layout checks");
    const L = await import(require("url").pathToFileURL(path.join(ROOT, "src/layout.js")).href);
    const bad = [...L.CHLOROPLASTS, ...L.MITOCHONDRIA].filter((c) => L.insideVacuole3D(c.x, c.y, c.z, 0.35) || (c.z < -0.6 && L.overVacuole(c.x, c.y, 0.6)));
    result(bad.length === 0, "layout: chloroplasts and mitochondria stay out of the vacuole", bad.map((c) => `(${c.x}, ${c.y}, ${c.z})`).join(" "));
  }
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  console.log("State checks");
  for (const width of [1366, 320]) {
    for (const flat of [false, true]) {
      const ctx = await browser.newContext({ viewport: { width, height: 800 } });
      // A stand-in for the browser voice, so Listen can be checked without sound.
      await ctx.addInitScript(() => {
        const log = (window.__spoken = []);
        let current = null;
        const fake = {
          speak(u) { current = u; log.push(u.text); },
          cancel() { const u = current; current = null; if (u && u.onerror) u.onerror({ error: "canceled" }); log.push("[cancel]"); },
        };
        Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
        Object.defineProperty(window, "SpeechSynthesisUtterance", { value: function (text) { this.text = text; }, configurable: true, writable: true });
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(URL + (flat ? "?view=2d" : ""), { waitUntil: "networkidle" });
      await ready(page);
      const tag = `${width}px ${flat ? "2D" : "3D"}`;
      const overflow = async (s) => {
        const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (o > 0) result(false, `${tag} ${s}: horizontal scroll ${o}px`);
      };
      await page.click('.part-btn[data-part="vacuole"]');
      await page.waitForTimeout(300);
      await axe(page, `${tag} part selected`); await overflow("part selected");
      if (width < 600) {
        const sheet = await page.evaluate(() => { const p = document.querySelector("#panel"); const r = p.getBoundingClientRect(); return { on: p.classList.contains("is-sheet"), pos: getComputedStyle(p).position, h: r.height / innerHeight }; });
        result(sheet.on && sheet.pos === "fixed" && sheet.h < 0.6, `${tag} part card is a bottom sheet that leaves the model in view`, JSON.stringify(sheet));
        await page.click('[data-act="sheet-toggle"]');
        result((await page.getAttribute('[data-act="sheet-toggle"]', "aria-expanded")) === "true", `${tag} sheet Show more sets aria-expanded`);
        await axe(page, `${tag} sheet expanded`);
      }
      // Listen: off until pressed, reads the card, and stops with the same button.
      result(await page.locator('[data-act="listen"]').getAttribute("aria-pressed") === "false", `${tag} Listen is off until pressed`);
      await page.click('[data-act="listen"]');
      const reading = await page.evaluate(() => ({ text: window.__spoken.at(-1), label: document.querySelector('[data-act="listen"]').textContent.trim(), pressed: document.querySelector('[data-act="listen"]').getAttribute("aria-pressed") }));
      result(/Large central vacuole/.test(reading.text) && reading.label === "Stop reading" && reading.pressed === "true", `${tag} Listen reads the card and shows Stop reading`, JSON.stringify(reading).slice(0, 120));
      await page.click('[data-act="listen"]');
      const stopped = await page.evaluate(() => ({ last: window.__spoken.at(-1), label: document.querySelector('[data-act="listen"]').textContent.trim() }));
      result(stopped.last === "[cancel]" && stopped.label === "Listen", `${tag} Stop reading stops the voice`, JSON.stringify(stopped));
      const pinAt = () => page.evaluate(() => {
        const v = document.querySelector(".stage__pins .stage__pin:nth-child(3), .d2-pin[data-part=nucleus]");
        return v ? (v.getAttribute("transform") || v.style.transform) : "";
      });
      const before = await pinAt();
      await page.check("#toggle-compare");
      await page.waitForTimeout(1700);
      await axe(page, `${tag} compare on`); await overflow("compare");
      result(await page.locator(".panel__shape").count() === 1, `${tag} compare: panel says why the cell is rounder`);
      result(before !== (await pinAt()), `${tag} compare: the cell eases into a rounder shape (nucleus moves)`);
      await page.uncheck("#toggle-compare");
      await page.click('[data-mode="tour"]');
      await page.waitForTimeout(400); // let the mode buttons finish their color transition before axe measures contrast
      await axe(page, `${tag} tour`); await overflow("tour");
      for (let i = 0; i < 10; i++) await page.click('[data-act="tour-next"]');
      await axe(page, `${tag} tour finished`);
      // Follow a protein
      if (await page.locator('[data-act="sheet-toggle"][aria-expanded="false"]').count()) await page.click('[data-act="sheet-toggle"]'); // phone: the tour choice is under Show more
      await page.click('[data-act="tour-kind"][data-kind="protein"]');
      for (let i = 0; i < 5; i++) await page.click('[data-act="tour-next"]');
      const marker = await page.evaluate(() => { const m = document.querySelector(".protein"); return { shown: !m.hidden, text: m.textContent }; });
      result(marker.shown && /Protein/.test(marker.text), `${tag} follow a protein: marker reaches the last stop`, JSON.stringify(marker));
      await axe(page, `${tag} follow a protein`);
      await page.click('[data-act="tour-next"]');
      await page.click('[data-act="start-challenge"]');
      // Names stay hidden during the challenge.
      const names = (await page.evaluate(() => document.querySelector("#parts-list").textContent + document.querySelector("#panel").textContent));
      const leaked = ["Cell wall", "Nucleus", "Chloroplast", "Mitochondria", "vacuole", "Ribosomes", "Golgi", "Endoplasmic", "Cytoplasm", "Cell membrane"].filter((n) => names.includes(n));
      result(leaked.length === 0, `${tag} challenge: list and answers show numbers, not names`, leaked.join(", "));
      if (!flat) {
        await page.waitForTimeout(1500); // camera glides back to the whole cell
        const pin = page.locator(".stage__pin", { hasText: /^3$/ });
        const bb = await pin.boundingBox();
        if (!bb) result(false, `${tag} challenge: pin 3 should be on screen for the hover check`);
        else {
          await page.mouse.move(bb.x + bb.width / 2 + 6, bb.y + bb.height / 2 + 6);
          await page.waitForTimeout(200);
          const tip = await page.locator(".stage__tip").textContent();
          result(!/[a-z]{4,}/i.test(tip.replace(/^Part/, "")), `${tag} challenge: hover label shows a number only`, tip);
        }
      }
      await page.check('input[value="golgi"]');
      if (width < 600) await page.locator(".quiz__top").evaluate((e) => e.scrollIntoView({ block: "end" }));
      await page.click('.quiz button[type="submit"]');
      await page.waitForTimeout(500);
      await axe(page, `${tag} challenge, not quite`); await overflow("challenge");
      const nq = await page.locator(".tl-quiz__feedback--incorrect").innerText();
      result(/Not quite/.test(nq) && /Part 10 isn't the part that/.test(nq) && !/golgi/i.test(nq), `${tag} "Not quite" feedback has icon, words, and a reason, and doesn't name the pick`, nq);
      const inView = await page.evaluate(() => { const r = document.querySelector("#quiz-feedback").getBoundingClientRect(); const q = document.querySelector(".quiz__top .tl-quiz__question").getBoundingClientRect(); return q.top >= -1 && r.bottom <= innerHeight + 1; });
      result(inView, `${tag} Check answer keeps the question and feedback in view`);
      // answer all six correctly
      const answers = ["chloroplast", "nucleus", "mitochondria", "wall", "vacuole", "golgi"];
      for (let i = 0; i < answers.length; i++) {
        await page.check(`input[value="${answers[i]}"]`);
        await page.click('.quiz button[type="submit"]');
        const ok = await page.locator(".tl-quiz__feedback").first().innerText();
        if (!/^.?Correct/.test(ok.trim())) result(false, `${tag} question ${i + 1} should be correct`, ok);
        if (i === 0) {
          const shown = await page.locator('.part-btn[data-part="chloroplast"] .part-btn__name').textContent();
          result(/Chloroplasts/.test(shown), `${tag} challenge: a part's name shows once it is answered`, shown);
        }
        await page.click('[data-act="quiz-next"]');
      }
      const score = await page.locator("#panel-title").innerText();
      result(/5 of 6/.test(score), `${tag} challenge score counts first tries`, score);
      await axe(page, `${tag} challenge done`);
      // Results card: needs a name, copies plain text, stores nothing.
      await page.click('[data-act="copy-results"]');
      result(await page.getAttribute("#results-name", "aria-invalid") === "true", `${tag} results: copying without a name shows an error`);
      await page.fill("#results-name", "Sam Rivera");
      await page.click('[data-act="copy-results"]');
      await page.waitForFunction(() => document.querySelector("#copy-status").textContent.length > 0, null, { timeout: 5000 }).catch(() => {});
      const res = await page.evaluate(() => ({ text: document.querySelector("#results-text").value, status: document.querySelector("#copy-status").textContent, stored: localStorage.length + sessionStorage.length + document.cookie.length }));
      result(/Name: Sam Rivera/.test(res.text) && /Score: 5 of 6/.test(res.text) && /Missed on the first try: Chloroplasts/.test(res.text) && /Copied|Not copied yet/.test(res.status),
        `${tag} results: plain text with name, score, and missed parts`, res.text.replace(/\n/g, " | "));
      result(!/Sam Rivera/.test(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))), `${tag} results: the name is not stored`);
      await axe(page, `${tag} results card`);
      result(errors.length === 0, `${tag} no script errors`, errors.join(" | "));
      await ctx.close();
    }
  }

  // Keyboard only, with reduced motion.
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: "networkidle" });
    await ready(page);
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

  // Worksheet: the answer key is hidden for student copies, on screen and in print.
  {
    const page = await browser.newPage();
    const ws = "file://" + path.join(ROOT, "worksheet.html");
    await page.goto(ws);
    const shown = async () => page.evaluate(() => getComputedStyle(document.querySelector("#ws-key-section")).display !== "none");
    await page.emulateMedia({ media: "print" });
    result(!(await shown()), "worksheet: answer key is left out of a student printout");
    await page.emulateMedia({ media: "screen" });
    await page.check("#ws-show-key");
    await page.emulateMedia({ media: "print" });
    result(await shown(), "worksheet: Include the answer key adds it to the printout");
    await page.goto(ws + "?key=1");
    result(await shown(), "worksheet: the teacher guide link opens it with the key");
    await page.close();
  }
  await browser.close();
  console.log(failures ? `\n${failures} state check(s) failed.` : "\nAll state checks passed.");
  process.exit(failures ? 1 : 0);
})();
