import { parked } from "./sound.js";
import { N } from "./shapes.js";
import { start } from "./blocks.js";
import { PLACES } from "./scenes.js";
import { BUILDS } from "./builds.js";
import { attempt, describe, nameOf } from "./checker.js";
import { PROJECTS } from "./projects.js";
import { quick } from "./quick.js";
import { VIDEOS } from "./jarvis-videos.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Chapters ---------- */
const chapters = $$(".ch").map(el => ({ el, shape: el.dataset.shape, side: el.dataset.side, move: el.dataset.move, yaw: +el.dataset.yaw, pitch: +el.dataset.pitch, swing: +el.dataset.swing }));
Object.assign(chapters.find(c => c.shape === "globe"), { sy: -0.04, syTall: 0.36, ahTall: 0.5 });
Object.assign(chapters.find(c => c.shape === "keyboard"), { aw: 0.54, syTall: 0.6, ahTall: 0.27 });
Object.assign(chapters.find(c => c.shape === "jarvis"), { syTall: 0.56, ahTall: 0.3 });
Object.assign(chapters.find(c => c.shape === "car"), { orbit: true, aw: 0.56, syTall: 0.56, ahTall: 0.25 });
Object.assign(chapters.find(c => c.shape === "bridge"), { aw: 0.52, syTall: 0.56, ahTall: 0.3 });
Object.assign(chapters.find(c => c.shape === "builds"), { syTall: 0.56, ahTall: 0.3 });
Object.assign(chapters.find(c => c.shape === "mission"), { sy: -0.04, syTall: 0.4, ahTall: 0.5 });
Object.assign(chapters.find(c => c.shape === "pages"), { sy: -0.3, syTall: 0.62, ahTall: 0.3 });
Object.assign(chapters.find(c => c.shape === "million"), { syTall: 0.6, ahTall: 0.24 });
Object.assign(chapters.find(c => c.shape === "hi"), { syTall: 0.62, ahTall: 0.2 });
const index = $(".index");
chapters.forEach(({ el }, i) => {
  const a = document.createElement("a"), s = document.createElement("span"); a.href = "#" + el.id; s.textContent = el.dataset.label; a.append(s); index.append(a);
  if (!i) return;
  // every chapter rises into view behind a skyline of blocks
  const e = document.createElement("i"), cols = 28, pts = ["0% 100%"]; e.className = "edge"; e.setAttribute("aria-hidden", "true");
  for (let k = 0; k < cols; k++) { const h = ((Math.sin(k * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1, y = Math.round(h * 5) / 5 * 88; pts.push(`${k / cols * 100}% ${y}%`, `${(k + 1) / cols * 100}% ${y}%`); }
  e.style.clipPath = `polygon(${pts.join(",")},100% 100%)`; el.append(e); chapters[i].edge = e;
});
$$(".copy").forEach(c => [...c.children].forEach((k, n) => k.style.setProperty("--n", Math.min(n, 7))));
const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("in", e.isIntersecting)), { rootMargin: "-12% 0px -12% 0px" });
$$(".copy").forEach(c => seen.observe(c));

let at = -1, goal = -1, world = null;
const goals = $$("#future ol>li"), SKIES = ["#1a4a94", "#164084", "#12316e", "#0d2152", "#080f2c", "#05060f"];
// how far along the six goals you are, 0 to 5, read from where the goals sit on screen
function flight() {
  const H = innerHeight, mid = goals.map(g => { const r = g.getBoundingClientRect(); return r.top + r.height / 2 - H * 0.52; });
  let s = 0; for (let i = 0; i < mid.length - 1; i++) if (mid[i] <= 0) s = i + clamp(-mid[i] / (mid[i + 1] - mid[i]));
  if (world) world.get("mission").s = s;
  const g = Math.round(s); if (g !== goal) { goal = g; $("#future").style.setProperty("--bg", SKIES[g]); }
}
function scrolled() {
  flight();
  const H = innerHeight; $("#done").style.transform = `scaleX(${clamp(scrollY / (root.scrollHeight - H))})`;
  let now = 0;
  chapters.forEach((c, i) => { const top = c.el.getBoundingClientRect().top; if (top < H * 0.5) now = i; if (c.edge && top > -200 && top < H * 1.4) c.edge.style.setProperty("--rise", `${calm ? 0 : Math.sin(clamp(top / H) * Math.PI) * Math.min(innerWidth, 1400) * 0.13}px`); });
  if (now !== at) { at = now; [...index.children].forEach((a, i) => i === now ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); }
}
addEventListener("scroll", scrolled, { passive: true }); addEventListener("resize", scrolled); scrolled();

/* ---------- The blocks ---------- */
// a tap on the globe shakes it, a tap on a lot opens it, a tap anywhere else blows blocks up
function tap(shape, x, y) {
  if (shape === "car" && layer) { label(x, y); return true; }
  if (shape === "globe") { shake(); return true; }
  if (shape === "keyboard") { const c = world.partAt(x, y); if (c) click(c); return true; }
  if (shape !== "builds") return false;
  const l = world.nearest(world.get("builds").lots, x, y); if (l < 0) return false; openLot(Math.min(l, BUILDS.length), l); return true;
}
const blocksReady = document.fonts.load("900 40px Rubik")
  .then(() => start({ canvas: $("#blocks"), chapters, calm, tap })).then(w => { world = w; world.get("globe").onshake = place; sums(); pick(0); flight(); w.wake(); })
  .catch(err => { console.info("Showing the page without 3D:", err.message); root.classList.add("flat"); });

/* ---------- Snow globe ---------- */
// the headline drops out letter by letter and the next one lands in its place
let writing = 0;
function write(el, lines, unit) {
  const row = text => { const r = document.createElement("span"); r.className = "row"; r.setAttribute("aria-hidden", "true"); let n = 0;
    text.split(" ").forEach((w, k) => { if (k) r.append(" "); const b = document.createElement("span"); b.className = "word"; for (const c of unit === "letter" ? w : [w]) { const s = document.createElement("i"); s.textContent = c; s.style.setProperty("--i", n++); b.append(s); } r.append(b); }); return r; };
  const now = lines.map(row); if (calm || !el.querySelector(".row")) return el.replaceChildren(...now);
  el.querySelectorAll(".row").forEach(r => { r.classList.add("out"); }); const turn = writing;
  setTimeout(() => { if (turn !== writing) return; now.forEach(r => r.classList.add("land")); el.replaceChildren(...now); }, 420);
}
function place(i) {
  const { bg, head, say } = PLACES[i]; writing++; $("#home").style.setProperty("--bg", bg);
  $("#title").setAttribute("aria-label", head.join(" ")); write($("#title"), head, "letter"); write($("#place"), [say], "word"); $("#place-say").textContent = `${head.join(" ")} ${say}`;
}
let spot = 0;
const shake = () => { if (world) { world.get("globe").shake(); world.wake(); } else place(spot = (spot + 1) % PLACES.length); };
$("#shake").addEventListener("click", shake); place(0);
// phones that share their motion sensor can be shaken for real
let jolts = 0, calmDown = 0;
if (matchMedia("(hover:none)").matches && !(window.DeviceMotionEvent?.requestPermission)) addEventListener("devicemotion", e => {
  const a = e.acceleration; if (!a || at !== 0) return; clearTimeout(calmDown); calmDown = setTimeout(() => { jolts = 0; }, 500);
  if (Math.hypot(a.x, a.y, a.z) > 14 && ++jolts > 3) { jolts = 0; shake(); }
});

/* ---------- The car ---------- */
const tag = $("#part");
// body colour, then the wheels and door stripe
const PAINTS = [["White", 0xc9ced3, 0xb80a14], ["Slate grey", 0x3b3c3f, 0x0b0c0e], ["Green", 0x6cc71e, 0x0b0c0e], ["Red", 0xe3211c, 0x0b0c0e], ["Blue", 0x1c62e8, 0xb9bdc4], ["Yellow", 0xffc800, 0x0b0c0e]], split = hex => [(hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
const garage = f => { if (world) { f(world.get("car")); world.wake(); } };
PAINTS.forEach(([name, hex, wheels], i) => {
  const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", name + " paint"); b.setAttribute("aria-pressed", !i); b.style.setProperty("--paint", "#" + hex.toString(16));
  b.addEventListener("click", () => { [...$("#paints").children].forEach(o => o.setAttribute("aria-pressed", o === b)); garage(c => { c.paint = split(hex); c.wheels = split(wheels); }); }); $("#paints").append(b);
});
// starting it makes a sound, and holding the second button revs it
const motor = parked(() => at === 1 && !document.hidden && !root.classList.contains("racing") && !root.classList.contains("touring")), revIt = $("#rev"), foot = on => { motor.gas(on ? 1 : 0); garage(c => { c.foot = on ? 1 : 0; }); revIt.classList.toggle("held", on); };
$("#engine").addEventListener("click", e => garage(c => { c.engine = !c.engine; e.target.textContent = c.engine ? "Stop the engine" : "Start the engine"; revIt.hidden = !c.engine; try { c.engine ? motor.start() : motor.stop(); } catch (x) { console.info("No engine sound:", x.message); } if (!c.engine) foot(false); }));
revIt.addEventListener("pointerdown", e => { revIt.setPointerCapture(e.pointerId); foot(true); }); for (const t of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) revIt.addEventListener(t, () => foot(false)); revIt.addEventListener("contextmenu", e => e.preventDefault());
revIt.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); foot(true); } }); revIt.addEventListener("keyup", () => foot(false));
// taking it apart, one layer at a time
const LAYERS = [
  ["Aero", "The wing, splitter, side skirts and diffuser press the car onto the road."],
  ["Bumpers, hood and lid", "The hood lets hot air out through two big outlets, right behind the center radiator."],
  ["Doors, fenders and roof", "The vents on top of the front fenders let air out of the wheel wells."],
  ["Glass and lights", "The windshield, windows, four-point headlights and the light strip across the back."],
  ["Wheels and tires", "One center lock holds each wheel. The rear tires are 335 mm wide."],
  ["Brakes", "Drilled discs. Six pistons squeeze each front one, and four squeeze each rear one."],
  ["Cabin", "Carbon bucket seats, six-point harnesses, the dash and a steel roll cage."],
  ["Suspension", "Springs, dampers and double wishbones hold each wheel against the road."],
  ["Intake and exhaust", "Every cylinder has its own throttle. The exhaust leaves through two center pipes."],
  ["Engine", "A 4.0-liter flat-six: crankshaft, six rods, six pistons and four camshafts."],
  ["Gearbox and driveline", "All seven gears of the PDK gearbox, its dual clutch and the drive shafts."],
  ["Cooling, fuel and chassis", "The radiator, fuel tank, steering and the frame that everything else bolts onto."],
  ["Every piece", "All 300 parts at once, from the wing down to the frame."],
];
let layer = 0;
function strip(n) {
  layer = clamp(n, 0, LAYERS.length); const [name, say] = LAYERS[layer - 1] ?? ["", ""];
  garage(c => { c.step = layer / LAYERS.length; }); $("#about").classList.toggle("open", layer > 0); $("#teardown").hidden = !layer; $("#apart").textContent = layer ? "Rebuild it" : "Take it apart";
  $("#layer-name").textContent = layer ? `${layer} of ${LAYERS.length}: ${name}` : ""; $("#layer-say").textContent = say; $("#layer").value = layer; $("#layer").setAttribute("aria-valuetext", name || "Fully built"); $("#less").disabled = layer < 1; $("#more").disabled = layer >= LAYERS.length; tag.hidden = true;
}
$("#apart").addEventListener("click", () => strip(layer ? 0 : 1)); $("#more").addEventListener("click", () => strip(layer + 1)); $("#less").addEventListener("click", () => strip(layer - 1)); $("#layer").addEventListener("input", e => strip(+e.target.value));

// the track is only downloaded when someone wants to drive
async function race(challenge) {
  world?.pause(true); root.classList.add("racing");
  const back = () => { if (!root.classList.contains("touring")) world?.pause(false); root.classList.remove("racing"); };
  try { const { open } = await import("./drive.js"); await open(PROJECTS.map(p => ({ ...p, ...colours(p.id) })), { paint: world ? world.get("car").paint : split(PAINTS[0][1]), trim: world ? world.get("car").wheels : split(PAINTS[0][2]), calm, challenge: typeof challenge === "string" ? challenge : null, onclose: go => { back(); if (go) short.close(); if (go) document.getElementById(go).scrollIntoView({ behavior: "instant" }); } }); }
  catch (e) { console.info("No track:", e.message); $("#drive").close?.(); back(); }
}
$$("[data-race]").forEach(b => b.addEventListener("click", race)); $("#drive-exit").addEventListener("click", () => $("#drive").close(""));

/* ---------- The 60-second version ---------- */
const colours = id => { const s = document.getElementById(id).style; return { bg: s.getPropertyValue("--bg").trim(), fg: s.getPropertyValue("--fg").trim() }; };
const short = quick({ chapters, projects: PROJECTS, colours, calm, world: () => world });
$$("[data-quick]").forEach(b => b.addEventListener("click", () => short.open()));
if (location.hash === "#quick") blocksReady.then(() => short.open());
// a challenge link carries somebody's whole lap
function dared() { const code = location.hash.match(/^#race=([\w-]{40,900})$/)?.[1]; if (!code) return; history.replaceState(null, "", location.pathname); blocksReady.then(() => race(code)); }
dared(); addEventListener("hashchange", dared);

// name the part you point at or tap
function label(x, y) {
  const name = world && layer && at === 1 ? world.partAt(x, y) : ""; tag.hidden = !name; if (!name) return;
  if (tag.textContent !== name) tag.textContent = name; tag.style.transform = `translate(${clamp(x + 16, 8, innerWidth - tag.offsetWidth - 8)}px,${Math.max(64, y - 46)}px)`;
}
let looking = 0;
addEventListener("pointermove", e => { if (e.pointerType === "touch" || at !== 1 || e.buttons || !layer) return; const off = e.target.closest(".copy,.bar"); cancelAnimationFrame(looking); looking = requestAnimationFrame(() => label(off ? -9999 : e.clientX, e.clientY)); });
addEventListener("scroll", () => { tag.hidden = true; }, { passive: true });

/* ---------- Building site ---------- */
function openLot(i, lot = i) {
  const b = BUILDS[i] ?? { name: "This lot is open", about: "Whatever I build next goes here. If you have a problem worth solving, it could be yours." };
  [...$("#lots").children].forEach((o, j) => o.setAttribute("aria-pressed", i === j));
  const card = $("#lot"), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; e.textContent = s; return e; }, dl = el("dl", "", "");
  for (const [k, v] of [["Status", b.status], ["Next step", b.next], ["Made with", b.tags]]) if (v) dl.append(el("dt", "", k), el("dd", "", v));
  card.replaceChildren(el("h3", "", b.name), el("p", "big", b.about), dl);
  if (b.link || !BUILDS[i]) { const a = el("a", "more", b.link ? "Take a look" : "Tell me about it"); a.href = b.link || "#contact"; card.append(a); }
  if (world) { world.get("builds").pick = lot; world.wake(); }
}
[...BUILDS, { name: "Next project" }].forEach((b, i) => { const k = document.createElement("button"); k.type = "button"; k.textContent = b.name; k.addEventListener("click", () => openLot(i)); $("#lots").append(k); });
openLot(0);

/* ---------- Greeting ---------- */
$$("#about .chips button").forEach((b, _, all) => b.addEventListener("click", () => {
  all.forEach(o => o.setAttribute("aria-pressed", o === b));
  const h = $("#hello"); h.textContent = b.dataset.say; h.lang = b.dataset.lang;
}));

/* ---------- Keyboard Checker: press a key, see what the extension would say ---------- */
const board = f => { if (world) { f(world.get("keyboard")); world.wake(); } }, sample = $(".sample"), stops = $$("a,button,input,[role=button]", sample), verdict = $("#verdict");
let spotAt = null, shift = false;
$("a", sample).addEventListener("click", e => e.preventDefault());
$("[aria-expanded]", sample).addEventListener("click", e => e.currentTarget.setAttribute("aria-expanded", e.currentTarget.getAttribute("aria-expanded") !== "true"));
// the broken one really does work with a mouse, which is why nobody notices the problem
$("[role=button]", sample).addEventListener("click", () => report({ status: "Worked", tone: "ok", key: "Mouse click", code: "", target: "Buy now", detail: "It works with a mouse. Now select it with Tab and press Enter." }));
stops.forEach(n => n.addEventListener("focus", () => { spotAt = n; }));
function report(r) {
  const el = (t, c, s) => { const e = document.createElement(t); e.className = c; e.textContent = s; return e; }, head = el("p", "result " + r.tone, r.status), out = [head, el("p", "tested", `${r.key} on “${r.target}”`), el("p", "", r.detail)];
  if (r.fix) out.push(el("p", "", "How to fix it: " + r.fix)); if (r.criterion) { const a = el("a", "", "WCAG " + r.criterion); a.href = r.url; a.target = "_blank"; a.rel = "noopener"; out.push(a); }
  verdict.replaceChildren(...out);
  board(k => { if (r.code) k.flash(r.code, r.tone); k.say(r.moved ? `${r.key}: now on ${r.moved}` : `${r.key} on ${r.target}`, r.tone === "bad" ? "No response" : r.status, r.tone); });
}
const NAMES = { Space: "Space", Enter: "Enter", Tab: "Tab", Escape: "Escape", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", ShiftLeft: "Shift", ShiftRight: "Shift", CapsLock: "Caps Lock", Backspace: "Backspace", Delete: "Delete" };
const keyName = c => NAMES[c] ?? c.replace(/^(Key|Digit)/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
const plain = c => {
  const n = keyName(c); board(k => { k.flash(c, "idle"); k.say(`${n}: no test for this key`, "Try the blue keys", "idle"); });
  const p = document.createElement("p"); p.textContent = c === "Escape" ? "Escape is tested when a pop-up is open. This sample page doesn’t have one, so try Tab, Enter or Space." : c.startsWith("Arrow") ? "Arrow keys are tested on tabs. This sample page doesn’t have any, so try Tab, Enter or Space." : `${n} isn’t one of the keys the checker tests. The blue ones are.`; verdict.replaceChildren(p);
};
// a click on the 3D keyboard does what the real key would do
function click(code) {
  if (!/^(Key|Digit|F\d|Arrow|Shift|Control|Alt|Meta|Tab|Enter|Space|Escape|Back|Caps|Home|End|Page|Delete|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash)/.test(code)) return;
  board(k => k.press(code));
  if (code.startsWith("Shift")) { shift = !shift; board(k => { k.flash(code, "look"); k.say(shift ? "Shift is on. Now press Tab" : "Shift is off", "", "look"); }); return; }
  if (code === "Tab") {
    const i = stops.indexOf(spotAt), from = spotAt, to = stops[i < 0 ? 0 : (i + (shift ? -1 : 1) + stops.length) % stops.length], key = shift ? "Shift+Tab" : "Tab"; shift = false;
    if (from) attempt(from, key, r => report({ ...r, code })); to.focus({ preventScroll: true, focusVisible: true });
    if (!from) report({ status: "Worked", tone: "ok", key, code, target: "the sample page", moved: nameOf(to), detail: `Focus moved to ${describe(to)}. Now press Enter or Space.` }); return;
  }
  if (code !== "Enter" && code !== "Space") return plain(code);
  if (!spotAt) { const p = document.createElement("p"); p.textContent = "Nothing is selected yet. Press Tab first."; verdict.replaceChildren(p); board(k => { k.flash("Tab", "look"); k.say("Press Tab first", "", "look"); }); return; }
  const n = spotAt; n.focus({ preventScroll: true, focusVisible: true }); attempt(n, code, r => report({ ...r, code }));
  if (n.matches("button") || (n.matches("a") && code === "Enter") || (n.matches("input") && code === "Space")) n.click();
}
$$("#presses button").forEach(b => b.addEventListener("click", () => click(b.dataset.code)));
const onKeys = () => chapters[at]?.shape === "keyboard";
addEventListener("keydown", e => {
  if (!onKeys() || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code || e.key; board(k => k.hold(c, true)); if (e.repeat) return;
  const n = e.target.closest?.(".sample") ? e.target : null; if (n && ["Tab", "Enter", "Space"].includes(c)) attempt(n, c === "Tab" && e.shiftKey ? "Shift+Tab" : c, r => report({ ...r, code: c })); else if (!c.startsWith("Shift") && c !== "Tab" && !(c === "Space" || c === "Enter")) plain(c);
});
addEventListener("keyup", e => { if (world && onKeys()) board(k => k.hold(e.code || e.key, false)); }); addEventListener("blur", () => { if (world && onKeys()) board(k => { for (const c in k.keys) k.hold(c, false); }); });
let near = 0;
addEventListener("pointermove", e => { if (e.pointerType === "touch" || !onKeys() || e.buttons) return; const off = e.target.closest("a,button,input,label,.copy,.bar"); cancelAnimationFrame(near); near = requestAnimationFrame(() => { root.style.cursor = !off && world?.partAt(e.clientX, e.clientY).match(/^(Key|Digit|Tab|Enter|Space|Arrow|Shift|Esc|F\d)/) ? "pointer" : ""; }); });
addEventListener("scroll", () => { root.style.cursor = ""; }, { passive: true });

/* ---------- Jarvis: which part is working ---------- */
const LINES = [
  { say: "Open VS Code", who: "A fixed rule spots the app name, and Qwen3 has to agree before anything opens.", reply: "Opened Visual Studio Code. Is there anything else?" },
  { say: "What’s on my calendar tomorrow?", who: "Qwen3 works out the date. A small Swift helper reads Apple Calendar.", reply: "On Tuesday: Study group, 3:00 PM to 4:00 PM; Gym, 6:00 PM to 7:00 PM." },
  { say: "Add a meeting tomorrow at 3 for an hour, called Project check-in", who: "Qwen3 fills in the details. The helper finds a conflict, so nothing is saved yet.", reply: "That overlaps with Study group. Would you like a different time, or should I save it anyway?" },
  { say: "What tab am I on?", who: "This one doesn’t need AI. A fixed rule asks Safari directly.", reply: "Your Safari tab is GitHub. Is there anything else?" },
  { say: "Explain Java interfaces", who: "Qwen3 answers in a few short sentences, because it will be read out loud.", reply: "An interface is a list of methods a class promises to have. It lets different classes be used the same way." },
];
let talking = false;
const core = f => { if (world) { f(world.get("jarvis")); world.wake(); } }; let turn_ = 0;
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
// a line with a video plays the real thing. the player is only made once there is something to play
const videoFor = i => Object.entries(VIDEOS).find(([k, file]) => file && LINES[i].say.startsWith(k))?.[1];
function film(i) {
  const old = $("#jarvis-video"), file = videoFor(i); old?.pause(); old?.remove(); $("#talk").classList.toggle("filmed", !!file); if (!file) return false;
  const v = document.createElement("video"), me = ++turn_; Object.assign(v, { id: "jarvis-video", controls: true, playsInline: true, preload: "metadata", src: "assets/jarvis/" + encodeURIComponent(file) }); v.setAttribute("aria-label", `Video: ${LINES[i].say}`);
  const on = yes => { if (me !== turn_) return; talking = yes; core(j => { j.stage = -1; j.talk = yes ? 1 : 0; }); }; v.addEventListener("play", () => on(true)); for (const e of ["pause", "ended"]) v.addEventListener(e, () => on(false));
  v.addEventListener("error", () => { if (me === turn_) { v.remove(); $("#talk").classList.remove("filmed"); converse(i, true); } });   // missing file: fall back to the written example
  [...$("#lines").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j)); globalThis.speechSynthesis?.cancel(); $("#chat").replaceChildren(); $("#chat").before(v);
  new IntersectionObserver(es => { if (!es.at(-1).isIntersecting) v.pause(); }).observe(v); if (!calm) v.play().catch(() => {}); return true;
}
async function converse(i, written = false) {
  if (!written && film(i)) return;
  talking = true; const me = ++turn_, { say, who, reply } = LINES[i], chat = $("#chat"), row = (c, t) => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = c; li.append(b, " " + t); li.dataset.who = c; chat.append(li); };
  [...$("#lines").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j)); chat.replaceChildren(); globalThis.speechSynthesis?.cancel();
  const steps = [[0, "Wakes up", "“Hey Jarvis”", 700], [1, "Hears", `“${say}”`, 1100], [2, "Thinks", who, 1500], [3, "Says", `“${reply}”`, 3200]];
  for (const [s, c, t, ms] of steps) { if (me !== turn_) return; core(j => { j.stage = s; j.talk = s === 1 || s === 3 ? 1 : 0; }); row(c, t); if (s === 3 && $("#aloud").checked && globalThis.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(reply)); await wait(ms); }
  if (me === turn_) { talking = false; core(j => { j.stage = -1; j.talk = 0; }); }
}
LINES.forEach((l, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = l.say.split(" called")[0].replace(" for an hour,", ""); b.setAttribute("aria-pressed", "false"); b.addEventListener("click", () => converse(i)); $("#lines").append(b); });
$("#aloud").addEventListener("change", e => { if (!e.target.checked) globalThis.speechSynthesis?.cancel(); });
if (!globalThis.speechSynthesis) $(".aloud").hidden = true;
// as you read each part, its ring lights up
const focus = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting || talking) return; const s = e.target.dataset.stage; core(j => { j.stage = s === undefined || s === "all" ? -1 : +s; j.talk = s === "3" ? 1 : 0; }); }), { rootMargin: "-45% 0px -45% 0px" });
$$("#jarvis .copy").forEach(c => focus.observe(c));
$$(".parts li").forEach((li, i) => { const on = () => talking || core(j => { j.stage = i; j.talk = i === 3 ? 1 : 0; }); li.addEventListener("pointerenter", on); });

/* ---------- When things went wrong: each story mends one span of the bridge ---------- */
const mend = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && world) { world.get("bridge").s = Math.min(3, +e.target.dataset.mend); world.wake(); } }), { rootMargin: "-50% 0px -45% 0px" });
$$("[data-mend]").forEach(c => mend.observe(c));

/* ---------- Sorting the pages ---------- */
const SORTS = [
  { id: "all", label: "All pages", n: N, color: "#ffffff", say: "Each color is a group of pages: orange for redirects, green for pages I scanned, pink for pages that share a title." },
  { id: "redirect", label: "Redirects", n: 2800, color: "#ff8a1f", say: "2,800 addresses only existed to send people somewhere else. The crawler reads each page’s response to catch them." },
  { id: "pdf", label: "PDFs", n: 3490, color: "#ffc800", say: "3,490 different PDFs. The crawler also flags the ones that look like forms." },
  { id: "scan", label: "Accessibility", n: 7283, color: "#35d399", say: "7,283 pages opened in a real browser with Playwright and checked by Axe. The scanner finished without a single error." },
  { id: "twin", label: "Duplicates", n: 210, color: "#ff9cc2", say: "210 pages shared a title with another page, in 54 groups that could be combined." },
];
function pick(i) {
  [...$("#sorts").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j)); $("#pages-say").textContent = SORTS[i].say;
  if (world) { world.get("pages").sort = SORTS[i]; world.wake(); }
}
SORTS.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = `${s.label} ${s.n.toLocaleString("en-US")}`; b.addEventListener("click", () => pick(i)); b.style.setProperty("--dot", s.color); $("#sorts").append(b); });
pick(0);

const clock = () => { $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
clock(); setInterval(clock, 5000);

/* ---------- Read the news like the model does ---------- */
const NEWS = [
  { line: "Chipmaker posts record profit, trims next year’s forecast", right: "down", why: "Stocks price in the future. A great year that’s already over usually loses to a weaker one ahead." },
  { line: "Regulators reject a rival’s new diabetes drug", right: "up", ask: "You own the company that makes the other drug.", why: "The bad news is someone else’s. The hard part for a model is knowing who a story is about." },
  { line: "Fast-growing startup sells new shares to fund expansion", right: "down", why: "More shares means each one is a smaller slice, so the price usually dips even when the plan is good." },
];
let story = 0, score = 0;
const bias = v => { if (world) { world.get("trader").bias = v; world.wake(); } };
function showNews(i) {
  story = i; bias(0);
  $("#call-ask").textContent = `Try its job, ${i + 1} of ${NEWS.length}. ${NEWS[i].ask ?? "Where does the stock usually go?"}`;
  $("#headline").textContent = NEWS[i].line; $("#call-say").replaceChildren();
  $$("#call-btns button").forEach(b => { b.disabled = false; b.classList.remove("right"); });
}
$$("#call-btns button").forEach(b => b.addEventListener("click", () => {
  const n = NEWS[story], hit = b.dataset.call === n.right, p = document.createElement("p"), next = document.createElement("button"), last = story === NEWS.length - 1;
  if (hit) score++;
  bias(n.right === "up" ? 1 : -1);
  $$("#call-btns button").forEach(o => { o.disabled = true; o.classList.toggle("right", o.dataset.call === n.right); });
  p.textContent = `${hit ? "Good call." : `Usually ${n.right}.`} ${n.why}${last ? ` You got ${score} of ${NEWS.length}.` : ""}`;
  next.type = "button"; next.textContent = last ? "Play again" : "Next headline";
  next.addEventListener("click", () => { if (last) score = 0; showNews(last ? 0 : story + 1); $("#call-btns button").focus({ preventScroll: true }); });
  $("#call-say").replaceChildren(p, next);
}));
showNews(0);

/* ---------- $1M math ---------- */
const usd = n => "$" + Math.round(n).toLocaleString("en-US"), GOAL = 1e6;
function sums() {
  const m = +$("#monthly").value, y = +$("#years").value, r = +$("#rate").value, i = r / 1200, months = y * 12;
  const factor = i ? ((1 + i) ** months - 1) / i : months, total = m * factor, need = usd(Math.ceil(GOAL / factor));
  $("#monthly-v").textContent = usd(m); $("#years-v").textContent = y; $("#rate-v").textContent = r + "%"; $("#total").textContent = usd(total);
  $("#gap").textContent = total >= GOAL ? `The cube is full. ${need} a month would be just enough.` : `${usd(GOAL - total)} short. Getting there in ${y} ${y === 1 ? "year" : "years"} takes ${need} a month.`;
  if (world) { world.get("million").filled = Math.min(N, total / GOAL * N); world.wake(); }
}
$$(".knobs input").forEach(k => k.addEventListener("input", sums)); sums();

/* ---------- Contact: sent through EmailJS, with the visitor's own email app as a backup ---------- */
const MAIL = { service_id: "service_9f0re06", template_id: "template_oct9xwl", user_id: "Pt292xGFpKTtdCMFc" };
$("#contactForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target, note = $("#form-note"), btn = $("button", form), data = new FormData(form), name = data.get("name"), message = data.get("message"), reply = data.get("email");
  for (const [k, v] of Object.entries(MAIL)) data.append(k, v);
  btn.disabled = true; note.textContent = "Sending…";
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send-form", { method: "POST", body: data });
    if (!res.ok) throw new Error(`EmailJS answered ${res.status}: ${await res.text()}`);
    form.reset(); note.textContent = "Sent. Thanks for writing!";
    world?.blast(innerWidth * 0.72, innerHeight * 0.5, innerWidth);
  } catch (err) {
    console.error(err);
    const to = ["bryantphanvong", "gmail.com"].join("@"), a = document.createElement("a");
    a.href = `mailto:${to}?subject=${encodeURIComponent("Hello from " + name)}&body=${encodeURIComponent(`${message}\n\n${name}\n${reply}`)}`;
    a.textContent = "Send it from your email app instead"; note.replaceChildren("That didn’t go through. ", a, ".");
  } finally { btn.disabled = false; }
});
