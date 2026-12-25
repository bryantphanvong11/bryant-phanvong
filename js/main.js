import { N } from "./shapes.js";
import { start } from "./blocks.js";
import { PLACES } from "./scenes.js";
import { BUILDS } from "./builds.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Chapters ---------- */
const chapters = $$(".ch").map(el => ({ el, shape: el.dataset.shape, side: el.dataset.side, move: el.dataset.move, yaw: +el.dataset.yaw, pitch: +el.dataset.pitch, swing: +el.dataset.swing }));
Object.assign(chapters.find(c => c.shape === "globe"), { sy: -0.04, syTall: 0.3, ahTall: 0.56 });
Object.assign(chapters.find(c => c.shape === "car"), { orbit: true, aw: 0.56, syTall: 0.56, ahTall: 0.25 });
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
  if (shape !== "builds") return false;
  const l = world.nearest(world.get("builds").lots, x, y); if (l < 0) return false; openLot(Math.min(l, BUILDS.length), l); return true;
}
document.fonts.load("900 40px Rubik")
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
const PAINTS = [["Slate grey", 0x3b3c3f], ["Green", 0x6cc71e], ["Red", 0xe3211c], ["Blue", 0x1c62e8], ["Yellow", 0xffc800], ["White", 0xf4f6fa]];
const garage = f => { if (world) { f(world.get("car")); world.wake(); } };
PAINTS.forEach(([name, hex], i) => {
  const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", name + " paint"); b.setAttribute("aria-pressed", !i); b.style.setProperty("--paint", "#" + hex.toString(16));
  b.addEventListener("click", () => { [...$("#paints").children].forEach(o => o.setAttribute("aria-pressed", o === b)); garage(c => { c.paint = [(hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; }); }); $("#paints").append(b);
});
$("#engine").addEventListener("click", e => garage(c => { c.engine = !c.engine; e.target.textContent = c.engine ? "Stop the engine" : "Start the engine"; }));
// taking it apart, one layer at a time
const LAYERS = [
  ["Aero", "The wing, splitter, side skirts and diffuser press the car onto the road."],
  ["Body panels", "Hood, doors, fenders, roof and bumpers. Much of it is carbon fiber to save weight."],
  ["Glass and lights", "The windshield, windows and matrix LED headlights."],
  ["Wheels and brakes", "Center-lock wheels, wide tires and drilled discs with yellow calipers."],
  ["Cabin", "Carbon bucket seats, the dash and a steel roll cage."],
  ["Suspension", "Springs, dampers and double wishbones hold each wheel against the road."],
  ["Engine and gearbox", "A 4.0-liter flat-six behind the rear axle, with a throttle for every cylinder."],
  ["Cooling, fuel and chassis", "The radiator, tank and frame that everything else bolts onto."],
  ["Every piece", "All 102 parts at once, from the wing down to the frame."],
];
let layer = 0;
function strip(n) {
  layer = clamp(n, 0, LAYERS.length); const [name, say] = LAYERS[layer - 1] ?? ["", ""];
  garage(c => { c.step = layer / LAYERS.length; }); $("#about").classList.toggle("open", layer > 0); $("#teardown").hidden = !layer; $("#apart").textContent = layer ? "Rebuild it" : "Take it apart";
  $("#layer-name").textContent = layer ? `${layer} of ${LAYERS.length}: ${name}` : ""; $("#layer-say").textContent = say; $("#layer").value = layer; $("#layer").setAttribute("aria-valuetext", name || "Fully built"); $("#less").disabled = layer < 1; $("#more").disabled = layer >= LAYERS.length; tag.hidden = true;
}
$("#apart").addEventListener("click", () => strip(layer ? 0 : 1)); $("#more").addEventListener("click", () => strip(layer + 1)); $("#less").addEventListener("click", () => strip(layer - 1)); $("#layer").addEventListener("input", e => strip(+e.target.value));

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

/* ---------- Sorting the pages ---------- */
const SORTS = [
  { label: "All pages", n: N, say: "All 10,187 of them." },
  { label: "Redirects", n: 2800, say: "2,800 addresses only existed to send people somewhere else." },
  { label: "PDFs", n: 3490, say: "3,490 different PDFs, each one something a visitor might need and might not find." },
  { label: "Accessibility", n: 7283, say: "7,283 pages opened in a real browser and checked for accessibility problems. The scanner finished without an error." },
  { label: "Duplicates", n: 210, groups: 54, say: "210 pages shared a title with another page, in 54 groups that could be combined." },
];
function pick(i) {
  [...$("#sorts").children].forEach((b, j) => b.setAttribute("aria-pressed", i === j)); $("#pages-say").textContent = SORTS[i].say;
  if (world) { world.get("pages").sort = SORTS[i]; world.wake(); }
}
SORTS.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = `${s.label} ${s.n.toLocaleString("en-US")}`; b.addEventListener("click", () => pick(i)); $("#sorts").append(b); });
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
