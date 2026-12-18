// Printable worksheet: built from the same content and diagram as the model,
// so the two never disagree.
import { PARTS, QUESTIONS, PROTEIN_TOUR } from "./content.js";
import { createView2D } from "./view2d.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Part A: the numbered diagram, with no names on it.
const holder = $("#ws-diagram");
const diagram = createView2D(holder, { onHover() {}, onPick() {} });
diagram.el.classList.add("ws-diagram__svg");
const svg = holder.querySelector("svg");
svg.querySelector("title").textContent = "Diagram of a plant cell, cut open, with 10 numbered parts and no names";
svg.querySelector("desc").textContent = "The same cell as the interactive model. Each part has a number from 1 to 10 for you to label.";

const bank = [...PARTS].map((p) => p.name).sort((a, b) => a.localeCompare(b));
$("#ws-bank").innerHTML = bank.map((n) => `<li>${esc(n)}</li>`).join("");
// Two columns of write-in lines (1 to 5, 6 to 10) so Part A fits one page.
const half = PARTS.length / 2;
$("#ws-label").innerHTML = PARTS.slice(0, half).map((p, i) => {
  const q = PARTS[i + half];
  return `<tr><th scope="row">${p.number}</th><td><span class="ws-line"></span></td><th scope="row">${q.number}</th><td><span class="ws-line"></span></td></tr>`;
}).join("");

// Part B: match the job. Uses the six challenge questions, letters A to F.
const letters = "ABCDEF";
$("#ws-jobs").innerHTML = QUESTIONS.map((q, i) =>
  `<tr><th scope="row">${letters[i]}</th><td>${esc(q.prompt.replace(/^Find the part that /, "It ").replace(/^Find the /, "The "))}</td><td><span class="ws-line"></span></td></tr>`).join("");

// Part C: plant or animal.
$("#ws-sort").innerHTML = PARTS.map((p) =>
  `<tr><th scope="row">${esc(p.name)}</th><td><span class="ws-box"></span></td><td><span class="ws-box"></span></td></tr>`).join("");

// Part D, item 2: the protein's stops, mixed up.
const stops = ["Golgi apparatus", "Ribosome", "Nucleus", "Cell membrane", "Endoplasmic reticulum (ER)"];
$("#ws-protein-bank").textContent = stops.join(", ");

// Answer key.
$("#key-label").innerHTML = PARTS.map((p) => `<li>${esc(p.name)}</li>`).join("");
$("#key-jobs").innerHTML = QUESTIONS.map((q, i) => `<li><strong>${letters[i]}.</strong> ${esc(PARTS.find((p) => p.id === q.answer).name)}</li>`).join("");
$("#key-sort").innerHTML = PARTS.map((p) =>
  `<li>${esc(p.name)}: ${p.animal ? "plant and animal cells" : "plant cells only"}</li>`).join("");
$("#key-protein").textContent = "Nucleus, ribosome, endoplasmic reticulum (ER), Golgi apparatus, cell membrane. " +
  `(The "Follow a protein" tour shows all ${PROTEIN_TOUR.length} steps.)`;

$("#ws-print").addEventListener("click", () => window.print());

// The answer key stays hidden (on screen and in print) unless a teacher asks for it.
const keyToggle = $("#ws-show-key");
const keySection = $("#ws-key-section");
const showKey = (on) => { keySection.hidden = !on; keyToggle.checked = on; };
keyToggle.addEventListener("change", () => showKey(keyToggle.checked));
showKey(/[?&]key=1\b/.test(location.search));
