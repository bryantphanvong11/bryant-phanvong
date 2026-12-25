import { N } from "./shapes.js";
import { start } from "./blocks.js";
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Chapters ---------- */
const chapters = $$(".ch").map(el => ({ el, shape: el.dataset.shape, side: el.dataset.side, move: el.dataset.move, yaw: +el.dataset.yaw, pitch: +el.dataset.pitch, swing: +el.dataset.swing }));
Object.assign(chapters.find(c => c.shape === "name"), { sy: 0.16, syTall: 0.3 });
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

let at = -1;
function scrolled() {
  const H = innerHeight; $("#done").style.transform = `scaleX(${clamp(scrollY / (root.scrollHeight - H))})`;
  let now = 0;
  chapters.forEach((c, i) => { const top = c.el.getBoundingClientRect().top; if (top < H * 0.5) now = i; if (c.edge && top > -200 && top < H * 1.4) c.edge.style.setProperty("--rise", `${calm ? 0 : Math.sin(clamp(top / H) * Math.PI) * Math.min(innerWidth, 1400) * 0.13}px`); });
  if (now !== at) { at = now; [...index.children].forEach((a, i) => i === now ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); }
}
addEventListener("scroll", scrolled, { passive: true }); addEventListener("resize", scrolled); scrolled();

/* ---------- The blocks ---------- */
let world = null;
const pic = new Image(); pic.src = "assets/portrait.jpg";
const ready = Promise.all([pic.decode(), document.fonts.load("900 40px Rubik")])
  .then(() => start({ canvas: $("#blocks"), chapters, photo: pic, calm })).then(w => { world = w; sums(); pick(0); })
  .catch(err => { console.info("Showing the page without 3D:", err.message); root.classList.add("flat"); });

/* ---------- Greeting ---------- */
$$("#about .chips button").forEach((b, _, all) => b.addEventListener("click", () => {
  all.forEach(o => o.setAttribute("aria-pressed", o === b));
  const h = $("#hello"); h.textContent = b.dataset.say; h.lang = b.dataset.lang;
  world?.blast(innerWidth * 0.28, innerHeight * 0.4);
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
