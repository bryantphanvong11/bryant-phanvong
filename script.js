const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Time of day: one number (0 dusk, 1 night) lights the photo and the page ---------- */
const root = document.documentElement;
const slider = $("#time"), flip = $(".flip"), canvas = $("#light");
let time = 0;
let draw = () => {};      // replaced once the photos have loaded
let tween = 0;

function setTime(t) {
  time = clamp(t);
  const night = time >= 0.42;
  slider.value = Math.round(time * 1000);
  slider.setAttribute("aria-valuetext", time < 0.2 ? "Dusk" : time > 0.8 ? "Night, 8:25 PM" : "Getting dark");
  if (root.classList.contains("night") !== night) {
    root.classList.toggle("night", night);
    flip.setAttribute("aria-pressed", night);
    $("span", flip).textContent = night ? "Dusk" : "Night";
    $("meta[name=theme-color]").content = night ? "#0a080c" : "#d6d8e4";
  }
  window.daylight = time;
  document.dispatchEvent(new CustomEvent("daylight", { detail: time }));
  draw();
}

function glideTo(target, ms = 1400, done) {
  cancelAnimationFrame(tween);
  if (calm.matches) { setTime(target); return done?.(); }
  const from = time, start = performance.now();
  const step = now => {
    const p = clamp((now - start) / ms), e = p * p * (3 - 2 * p);
    setTime(from + (target - from) * e);
    if (p < 1) tween = requestAnimationFrame(step); else done?.();
  };
  tween = requestAnimationFrame(step);
}

let touched = false;
slider.addEventListener("input", () => { touched = true; cancelAnimationFrame(tween); setTime(slider.value / 1000); });
flip.addEventListener("click", () => { touched = true; glideTo(root.classList.contains("night") ? 0 : 1); });

/* ---------- Hero: two aligned photos blended on the GPU, so lamps come on before the sky goes ---------- */
const FRAG = `
precision highp float;
uniform sampler2D dusk, night, depth;
uniform vec2 view, img, focal, mouse, lampL, lampR, lean;
uniform float t, flash, lamp, textEdge;
float bump(vec2 p, vec2 c, float r){ vec2 d=(p-c)*vec2(img.x/img.y,1.); return exp(-dot(d,d)/(r*r)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, view.y-gl_FragCoord.y);
  float s = max(view.x/img.x, view.y/img.y);
  vec2 uv = (px + focal*(img*s-view))/(img*s);
  // near things slide further than far ones, so the photo has depth
  uv = (uv-.5)*.965+.5;
  vec2 at = uv;
  for (int i=0;i<4;i++) uv = at - lean*(texture2D(depth,uv).r-.45);
  vec3 d = texture2D(dusk,uv).rgb, n = texture2D(night,uv).rgb;
  float glow = smoothstep(.35,.85,max(n.r,max(n.g,n.b)));
  float start = mix(.22,.0,glow);
  float k = smoothstep(start, start+.72, t);
  vec3 blue = d*mix(vec3(1.), vec3(.62,.62,.86), smoothstep(0.,.6,t));
  vec3 c = mix(blue, n, k);
  // the cursor carries a lamp once it is dark
  vec2 md = px-mouse; float r = min(view.x,view.y)*.24;
  float l = exp(-dot(md,md)/(r*r))*lamp*smoothstep(.45,.9,t)*smoothstep(textEdge,textEdge+.12,uv.x);
  c += d*vec3(1.,.9,.74)*l*.62;
  // headlights
  float a = bump(uv,lampL,.028)+bump(uv,lampR,.022);
  float halo = bump(uv,lampL,.17)+bump(uv,lampR,.13);
  vec2 q=(uv-lampL)*vec2(img.x/img.y,1.), w=(uv-lampR)*vec2(img.x/img.y,1.);
  float streak = exp(-abs(q.y)*150.)*exp(-abs(q.x)*4.5)+.7*exp(-abs(w.y)*150.)*exp(-abs(w.x)*5.);
  c += flash*(a*vec3(1.4)+halo*vec3(.42,.46,.56)+streak*vec3(.55,.62,.8));
  gl_FragColor = vec4(c,1.);
}`;

const SCENES = {
  wide: { focal: [0.78, 0.6], L: [0.638, 0.718], R: [0.898, 0.696], textEdge: 0.42 },
  tall: { focal: [0.5, 0.6], L: [0.345, 0.715], R: [0.846, 0.703], textEdge: -1 },
};
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const tall = matchMedia("(max-aspect-ratio: 1/1)");
const fx = { flash: 0, lamp: 0, lampTo: 0, x: 0, y: 0, tx: 0, ty: 0, lean: [0, 0], leanTo: [0, 0] };

async function startScene() {
  let gl;
  try {
    gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL unavailable");
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"], [gl.FRAGMENT_SHADER, FRAG]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("Shader failed to link");
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(prog, n);
    const loc = Object.fromEntries(["dusk", "night", "view", "img", "focal", "mouse", "lampL", "lampR", "t", "flash", "lamp", "textEdge", "depth", "lean"].map(n => [n, u(n)]));
    let size = [1, 1], ready = false, request = 0;

    const useScene = async () => {
      const name = tall.matches ? "tall" : "wide", sc = SCENES[name], mine = ++request;
      const pics = await Promise.all([load(`assets/dusk-${name}.jpg`), load(`assets/night-${name}.jpg`), load(`assets/depth-${name}.jpg`)]);
      if (mine !== request) return;             // the window changed shape while loading
      pics.forEach((pic, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]])
          gl.texParameteri(gl.TEXTURE_2D, k, v);
      });
      size = [pics[0].width, pics[0].height];
      gl.uniform1i(loc.dusk, 0); gl.uniform1i(loc.night, 1); gl.uniform1i(loc.depth, 2);
      gl.uniform2fv(loc.img, size); gl.uniform2fv(loc.focal, sc.focal);
      gl.uniform2fv(loc.lampL, sc.L); gl.uniform2fv(loc.lampR, sc.R);
      gl.uniform1f(loc.textEdge, sc.textEdge);
      ready = true;
      resize();
    };

    let queued = false;
    const paint = () => {
      queued = false;
      const dx = fx.tx - fx.x, dy = fx.ty - fx.y, dl = fx.lampTo - fx.lamp;
      fx.x += dx * 0.16; fx.y += dy * 0.16; fx.lamp += dl * 0.1;
      const la = fx.leanTo[0] - fx.lean[0], lb = fx.leanTo[1] - fx.lean[1];
      fx.lean[0] += la * 0.07; fx.lean[1] += lb * 0.07;
      const dpr = canvas.width / canvas.clientWidth;
      gl.uniform2f(loc.view, canvas.width, canvas.height);
      gl.uniform2f(loc.mouse, fx.x * dpr, fx.y * dpr);
      gl.uniform1f(loc.t, time); gl.uniform1f(loc.flash, fx.flash); gl.uniform1f(loc.lamp, fx.lamp);
      gl.uniform2f(loc.lean, fx.lean[0], fx.lean[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add("on");
      if (Math.abs(dx) + Math.abs(dy) > 0.5 || Math.abs(dl) > 0.01 || Math.abs(la) + Math.abs(lb) > 0.0002) draw();
    };
    draw = () => { if (ready && !queued) { queued = true; requestAnimationFrame(paint); } };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };
    canvas.addEventListener("webglcontextlost", () => { ready = false; canvas.remove(); fallback(); });
    await useScene();
    new ResizeObserver(resize).observe(canvas);
    tall.addEventListener("change", useScene);
  } catch (err) {
    console.info("Using the simple crossfade:", err.message);
    canvas.remove();
    fallback();
  }
}

function fallback() {
  const pic = document.createElement("img");
  pic.className = "nightimg"; pic.alt = "";
  const pick = () => { pic.src = `assets/night-${tall.matches ? "tall" : "wide"}.jpg`; };
  pick(); tall.addEventListener("change", pick);
  $("#scene").append(pic);
  $("#flash").style.visibility = "hidden";   // the headlights need WebGL
  draw = () => { pic.style.opacity = time; };
  draw();
}

const hero = $(".hero");
hero.addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  const b = hero.getBoundingClientRect();
  fx.tx = e.clientX - b.left; fx.ty = e.clientY - b.top;
  if (!fx.lampTo && fx.lamp < 0.02) { fx.x = fx.tx; fx.y = fx.ty; }
  fx.lampTo = 1;
  if (!calm.matches) fx.leanTo = [(fx.tx / b.width - 0.5) * 0.1, (fx.ty / b.height - 0.5) * 0.06];
  draw();
});
// touch screens get the depth from scrolling instead
if (matchMedia("(hover: none)").matches) addEventListener("scroll", () => {
  if (calm.matches || scrollY > innerHeight) return;
  fx.leanTo = [0, scrollY / innerHeight * 0.07]; draw();
}, { passive: true });
hero.addEventListener("pointerleave", () => { fx.lampTo = 0; fx.leanTo = [0, 0]; draw(); });

let flashing = 0;
function flash() {
  cancelAnimationFrame(flashing);
  const start = performance.now();
  // two quick blinks; a single soft swell for reduced motion
  const step = now => {
    const s = (now - start) / 1000;
    fx.flash = calm.matches
      ? Math.sin(clamp(s / 1.4) * Math.PI) * 0.6
      : (s < 0.16 ? 1 : s < 0.34 ? 0.06 : Math.exp(-(s - 0.34) * 3.2));
    if (s > 2) fx.flash = 0; else flashing = requestAnimationFrame(step);
    draw();
  };
  flashing = requestAnimationFrame(step);
}
$("#flash").addEventListener("click", flash);
$("#scene").addEventListener("click", flash);

startScene().then(() => {
  // nudge the sun once so people see that it moves
  setTimeout(() => {
    if (!touched && !calm.matches && scrollY < 80) glideTo(0.36, 1100, () => { if (!touched) glideTo(0, 1100); });
  }, 900);
});

// the menu bar goes dark over the sections that are always night
const nights = $$("#pages, #road");
const nightNav = () => $(".nav").classList.toggle("dark", nights.some(s => { const r = s.getBoundingClientRect(); return r.top <= 61 && r.bottom > 61; }));
addEventListener("scroll", nightNav, { passive: true });
nightNav();

new IntersectionObserver(([e]) => $(".nav").classList.toggle("solid", !e.isIntersecting), { rootMargin: "-64px 0px 0px" }).observe(hero);

/* ---------- Greeting ---------- */
$$(".langs button").forEach((b, _, all) => b.addEventListener("click", () => {
  all.forEach(o => o.setAttribute("aria-pressed", o === b));
  const h = $("#hello");
  h.textContent = b.dataset.say; h.lang = b.dataset.lang;
}));

/* ---------- The portrait turns to face the cursor ---------- */
if (matchMedia("(hover: hover)").matches) $$(".tilt").forEach(el => {
  el.addEventListener("pointermove", e => {
    if (calm.matches) return;
    const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    el.style.setProperty("--ry", `${x * 16}deg`); el.style.setProperty("--rx", `${-y * 12}deg`);
  });
  el.addEventListener("pointerleave", () => { el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); });
});

/* ---------- The block: one building per project ---------- */
const GH = "https://github.com/bryantphanvong11/";
const LOTS = [
  { id: "keyboard", name: "Keyboard Checker", kind: "Accessibility tool", text: "Finds the places where someone without a mouse gets stuck: menus that won’t close with Escape, controls Tab skips, targets too small to hit.", tip: "Press keys on your own keyboard and the roof types along." },
  { id: "jarvis", name: "Jarvis", kind: "AI assistant", text: "My own AI assistant. One core connects to the tools I use, so routine work can run as a workflow instead of by hand." },
  { id: "llm", name: "Tiny LLM", kind: "Built from scratch", text: "A tiny language model I’m writing from scratch, because I want to understand what happens between the prompt and the next word.", tip: "Watch the letters climb through the layers." },
  { id: "path", name: "Path", kind: "SWE dashboard", text: "A dashboard for becoming a software engineer: priorities, study logs, weekly reflections and GitHub activity. Study hours grow into a 3D city. It runs on Cloudflare Workers and Supabase.", links: [["See the code", GH + "path-dashboard"]] },
  { id: "edstudy", name: "EdStudy", kind: "Browser extension", text: "I noticed I was repeating the same steps every time I studied, so I made an extension to take them over." },
  { id: "slow", name: "Slow", kind: "Safari start page", text: "A start page with nothing to scroll: the time, a search bar, and contour lines that drift like a living map. You set the zoom and the speed.", tip: "The clock is showing your real time." },
  { id: "trader", name: "Trading model", kind: "Local AI", text: "A 70-billion-parameter Llama model on a Mac Studio. It reads breaking news, scores each story within minutes and places trades on its own.", links: [["Try its job", "#desk"]] },
  { id: "crawler", name: "Site crawler", kind: "Internship at SwatchJunkie", text: "Mapped 10,187 pages of the Washington State Attorney General’s website for a redesign. The tower has one window for each page.", links: [["Sort the pages", "#pages"], ["See the code", GH + "web-content-audit-crawler"]] },
  { id: "homes", name: "Home finder", kind: "Web app", text: "Turns your income, debts, down payment and credit into the most you can afford, then ranks nine Renton neighborhoods. There’s one house here for each.", links: [["Use it", "#work", 0]] },
  { id: "pho", name: "Pho Asia", kind: "Restaurant website", text: "A website for a Vietnamese noodle house, with the menu, both locations and online ordering.", links: [["Step inside", "#work", 1]] },
  { id: "momoya", name: "Momoya", kind: "Restaurant website", text: "A website for a family-owned sushi and bento spot, with its story, gallery and menu.", links: [["Step inside", "#work", 2]] },
  { id: "next", name: "Your project", kind: "Open lot", text: "This one’s still empty. If you have a problem AI could take off your plate, it could go here.", links: [["Tell me about it", "#contact"]] },
];
(() => {
  const sec = $("#block"), cv = $("#city"), lots = $(".lots"), tags = $(".tags"), plot = $("#plot");
  let now = -1, city = null;
  const make = (el, cls, text) => { const n = document.createElement(el); n.className = cls; n.textContent = text; return n; };
  function pick(i, focus) {
    now = i;
    [...lots.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    plot.hidden = i < 0; sec.classList.toggle("picked", i >= 0);
    if (i >= 0) {
      const p = LOTS[i];
      $("#plot-kind").textContent = p.kind; $("#plot-name").textContent = p.name; $("#plot-text").textContent = p.text;
      $("#plot-try").textContent = city && !calm.matches && p.tip && (p.id !== "keyboard" || matchMedia("(hover: hover)").matches) ? p.tip : "";
      $("#plot-btns").replaceChildren(...(p.links ?? []).map(([label, href, site], k) => {
        const a = make("a", k ? "btn" : "btn solid", label); a.href = href;
        if (href[0] !== "#") { a.target = "_blank"; a.rel = "noopener"; }
        if (site !== undefined) a.addEventListener("click", () => showProject(site));
        return a;
      }));
      // keep the chosen chip in view without moving the page
      const b = lots.children[i]; lots.scrollTo({ left: b.offsetLeft - lots.clientWidth / 2 + b.offsetWidth / 2, behavior: calm.matches ? "auto" : "smooth" });
      if (focus) $("#plot-name").focus({ preventScroll: true });
    }
    city?.select(i);
  }
  LOTS.forEach((p, i) => {
    const b = make("button", "", p.name); b.type = "button"; b.addEventListener("click", () => pick(i, true)); lots.append(b);
    const t = make("span", "", p.name); t.addEventListener("click", () => pick(i)); tags.append(t);
  });
  $("#plot-prev").addEventListener("click", () => pick((now + LOTS.length - 1) % LOTS.length));
  $("#plot-next").addEventListener("click", () => pick((now + 1) % LOTS.length));
  const leave = () => { const b = lots.children[now]; pick(-1); b?.focus({ preventScroll: true }); };
  $("#plot-all").addEventListener("click", leave);
  // without 3D the section is still a readable list of projects
  const flat = () => { sec.classList.add("flat"); city = null; if (now < 0) pick(0); };
  new IntersectionObserver(async ([e], ob) => {
    if (!e.isIntersecting) return;
    ob.disconnect();
    try {
      const [{ start }] = await Promise.all([import("./assets/block.js"), document.fonts.load("800 40px Archivo")]);
      city = start({ canvas: cv, labels: [...tags.children], ids: LOTS.map(p => p.id), calm: calm.matches, onPick: pick });
      cv.addEventListener("webglcontextlost", flat);
      sec.classList.add("on");
      if (now >= 0) city.select(now);
    } catch (err) { console.info("Showing the list instead of the 3D block:", err.message); flat(); }
  }, { rootMargin: "700px" }).observe(sec);
})();

/* ---------- 10,187 lights: every light is one real item from the audit ---------- */
const SORTS = [
  { label: "All pages", n: 10187, say: "Every light is one page the crawler found. There are 10,187 of them." },
  { label: "Redirects", n: 2800, say: "2,800 addresses only existed to send people somewhere else." },
  { label: "PDFs", n: 3490, say: "3,490 different PDFs, each one something a visitor might need and might not find." },
  { label: "Accessibility", n: 7283, say: "7,283 pages opened in a real browser and checked for accessibility problems. The scanner finished without an error." },
  { label: "Duplicates", n: 210, groups: 54, say: "210 pages shared a title with another page, in 54 groups that could be combined. Group sizes here are illustrative." },
];
(() => {
  const cv = $("#lights"), cx = cv.getContext("2d"), MAX = SORTS[0].n;
  if (!cx) return;
  const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(8251);
  const COLORS = ["#ffd98a", "#ffc65c", "#fff1cf", "#ffb347", "#e9ecff"];
  const SIDES = ["#8a6a34", "#8a6424", "#8c8268", "#8a5a1c", "#777a92"];
  // columns: start x/y/size, target x/y/size
  const x = new Float32Array(MAX), y = new Float32Array(MAX), z = new Float32Array(MAX);
  const sx = new Float32Array(MAX), sy = new Float32Array(MAX), sz = new Float32Array(MAX);
  const tx = new Float32Array(MAX), ty = new Float32Array(MAX), tz = new Float32Array(MAX);
  const late = Float32Array.from({ length: MAX }, () => rnd() * 0.35);
  const jx = Float32Array.from({ length: MAX }, () => rnd() - 0.5), jy = Float32Array.from({ length: MAX }, () => rnd() - 0.5);
  const order = Array.from({ length: MAX }, (_, i) => i).sort(() => rnd() - 0.5);
  let W = 0, H = 0, dpr = 1, now = 0, began = 0, moving = false, raf = 0, mx = -999, my = -999, seen = false;

  function aim(which) {
    const s = SORTS[which];
    sx.set(x); sy.set(y); sz.set(z);
    let spots;
    if (s.groups) {
      const cols = Math.ceil(Math.sqrt(s.groups * W / H)), rows = Math.ceil(s.groups / cols), cw = W / cols, ch = H / rows;
      const sizes = Array(s.groups).fill(2);
      for (let k = s.groups * 2; k < s.n; k++) { const g = Math.floor(rnd() * s.groups); if (sizes[g] < 9) sizes[g]++; else k--; }
      const r = Math.min(cw, ch) * 0.085;
      spots = sizes.flatMap((n, g) => Array.from({ length: n }, (_, k) => {
        const a = k * 2.4, d = r * 1.7 * Math.sqrt(k);
        return [(g % cols + 0.5) * cw + Math.cos(a) * d, (Math.floor(g / cols) + 0.5) * ch + Math.sin(a) * d, r * 1.5];
      }));
    } else {
      const cell = Math.sqrt(W * H / s.n), cols = Math.ceil(W / cell), rows = Math.ceil(s.n / cols), cw = W / cols, ch = H / rows;
      spots = Array.from({ length: s.n }, (_, k) => [(k % cols + 0.5 + jx[k] * 0.3) * cw, (Math.floor(k / cols) + 0.5 + jy[k] * 0.3) * ch, Math.min(cw, ch) * (0.42 + jx[k] * 0.3)]);
    }
    order.forEach((i, k) => {
      if (spots[k]) [tx[i], ty[i], tz[i]] = spots[k];
      else { tx[i] = x[i]; ty[i] = y[i] + 30; tz[i] = 0; }
    });
    began = performance.now(); moving = true; wake();
  }
  function frame(t) {
    raf = 0;
    const p = calm.matches ? 2 : (t - began) / 1100;
    moving = p < 1.36;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, H);
    // a table of lights seen from a low angle; each one is a small block with a lit top
    const lean = 0.62, sin = Math.sin(lean), cos = 1, far = H * 2.6;
    for (let c = 0; c < COLORS.length; c++) {
      for (let i = c; i < MAX; i += COLORS.length) {
        let e = clamp(p - late[i]); e = 1 - (1 - e) ** 3;
        x[i] = sx[i] + (tx[i] - sx[i]) * e; y[i] = sy[i] + (ty[i] - sy[i]) * e; z[i] = sz[i] + (tz[i] - sz[i]) * e;
        if (z[i] < 0.15) continue;
        let px = x[i], py = y[i], r = z[i], tall = 0;
        const dx = px - mx, dy = py - my, d2 = dx * dx + dy * dy;
        if (d2 < 8100) { const f = 1 - Math.sqrt(d2) / 90, d = Math.sqrt(d2) || 1; px += dx / d * f * 16; py += dy / d * f * 16; r *= 1 + f * 0.4; tall = f * f * 46; }
        const v = py - H / 2, k = far / (far - v * sin + H * 0.32), up = (r * 0.9 + tall) * k;
        px = W / 2 + (px - W / 2) * k; py = H * 0.54 + v * cos * k; r *= k;
        cx.fillStyle = SIDES[c]; cx.fillRect(px - r / 2, py - up, r, up + r * 0.3);
        cx.fillStyle = COLORS[c]; cx.fillRect(px - r / 2, py - up - r * 0.35, r, r * 0.7);
      }
    }
    if (moving && !calm.matches) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function size() {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    if (seen) aim(now);
  }
  const box = $(".sorts");
  const pick = i => {
    now = i;
    [...box.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    $("#pages-say").textContent = SORTS[i].say;
    cv.setAttribute("aria-label", `A field of lights. ${SORTS[i].say}`);
    if (seen) aim(i);
  };
  SORTS.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = `${s.label} ${s.n.toLocaleString("en-US")}`;
    b.addEventListener("click", () => pick(i));
    box.append(b);
  });
  pick(0);
  cv.addEventListener("pointermove", e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    // undo the perspective so the lights under the cursor are the ones that rise
    const sin = Math.sin(0.62), cos = 1, far = H * 2.6, q = my - H * 0.54, v = q * (far + H * 0.32) / (cos * far + q * sin), k = far / (far - v * sin + H * 0.32);
    mx = W / 2 + (mx - W / 2) / k; my = v + H / 2; wake(); });
  cv.addEventListener("pointerleave", () => { mx = my = -999; wake(); });
  new ResizeObserver(size).observe(cv);
  // the lights switch on the first time they scroll into view
  new IntersectionObserver(([e], ob) => {
    if (!e.isIntersecting) return;
    ob.disconnect(); seen = true;
    for (let i = 0; i < MAX; i++) { x[i] = rnd() * W; y[i] = H + rnd() * 60; }
    aim(now);
  }, { threshold: 0.25 }).observe(cv);
})();

/* ---------- Read the news like the model does ---------- */
const NEWS = [
  { line: "Chipmaker posts record profit, trims next year’s forecast", right: "down", why: "Stocks price in the future. A great year that’s already over usually loses to a weaker one ahead." },
  { line: "Regulators reject a rival’s new diabetes drug", right: "up", ask: "You own the company that makes the other drug.", why: "The bad news is someone else’s. The hard part for a model is knowing who a story is about." },
  { line: "Fast-growing startup sells new shares to fund expansion", right: "down", why: "More shares means each one is a smaller slice, so the price usually dips even when the plan is good." },
];
let story = 0, score = 0;
function showNews(i) {
  story = i;
  $("#call-ask").textContent = `Try its job. Headline ${i + 1} of ${NEWS.length}. ${NEWS[i].ask ?? ""} Does the stock usually go up or down?`.replace("  ", " ");
  $("#headline").textContent = NEWS[i].line;
  $("#call-say").replaceChildren();
  $$("#call-btns button").forEach(b => { b.disabled = false; b.classList.remove("right"); });
}
$$("#call-btns button").forEach(b => b.addEventListener("click", () => {
  const n = NEWS[story], hit = b.dataset.call === n.right, p = document.createElement("p"), next = document.createElement("button");
  if (hit) score++;
  $$("#call-btns button").forEach(o => { o.disabled = true; o.classList.toggle("right", o.dataset.call === n.right); });
  p.textContent = `${hit ? "Good call." : `Usually ${n.right}.`} ${n.why}`;
  const last = story === NEWS.length - 1;
  if (last) p.textContent += ` You got ${score} of ${NEWS.length}.`;
  next.type = "button"; next.textContent = last ? "Play again" : "Next headline";
  next.addEventListener("click", () => { if (last) score = 0; showNews(last ? 0 : story + 1); $("#call-btns button").focus({ preventScroll: true }); });
  $("#call-say").replaceChildren(p, next);
}));
showNews(0);

/* ---------- The road: scrolling drives past the signs and into sunrise ---------- */
(() => {
  const road = $("#road"), cv = $("#drive"), cx = cv.getContext("2d"), signs = $$(".signs li"), intro = $(".road-intro");
  if (!cx) return;
  const GAP = 3, N = signs.length;
  let W = 0, H = 0, on = false, raf = 0;
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
  const town = Array.from({ length: 90 }, (_, i) => [((i * 61.8) % 100) / 100, (i * 37 % 11) / 11, i % 5]);
  const bend = d => Math.sin(d * 0.33) * 0.9;
  // where we are: the drive eases to a crawl at each sign so it can be read
  function where() {
    const r = road.getBoundingClientRect(), span = r.height - innerHeight;
    const p = clamp(-r.top / span) * (N + 0.45), k = Math.floor(p), f = p - k;
    const e = f * f * f * (f * (f * 6 - 15) + 10);
    return (k + e * 0.86 + f * 0.14) * GAP;
  }
  function paint() {
    raf = 0;
    const at = where(), hor = H * 0.5, drop = H * 0.52, dawn = clamp((at - (N - 1.6) * GAP) / (1.7 * GAP));
    const px = d => W / 2 + (bend(at + d) - bend(at) - (bend(at + 0.01) - bend(at)) * 100 * d) * W * 0.16 / Math.max(d, 0.3) * Math.min(d, 1.5);
    const py = d => hor + drop / d;
    let g = cx.createLinearGradient(0, 0, 0, hor);
    g.addColorStop(0, mix([8, 6, 12], [96, 104, 150], dawn));
    g.addColorStop(0.7, mix([16, 12, 26], [196, 160, 176], dawn));
    g.addColorStop(1, mix([38, 26, 44], [255, 214, 138], dawn));
    cx.fillStyle = g; cx.fillRect(0, 0, W, hor + 1);
    if (dawn > 0) {
      const sunY = hor + 40 - dawn * H * 0.13, r = Math.min(W, H) * 0.075, x = px(40);
      const s = cx.createRadialGradient(x, sunY, r * 0.4, x, sunY, r * 6);
      s.addColorStop(0, `rgba(255,232,170,${0.75 * dawn})`); s.addColorStop(1, "rgba(255,200,110,0)");
      cx.fillStyle = s; cx.fillRect(0, 0, W, hor);
      cx.fillStyle = `rgba(255,240,200,${dawn})`; cx.beginPath(); cx.arc(x, sunY, r, 0, 7); cx.fill();
    }
    // hills and town lights
    const slide = bend(at) * 60;
    cx.fillStyle = mix([14, 10, 19], [74, 62, 86], dawn);
    cx.beginPath(); cx.moveTo(0, hor + 2);
    for (let i = 0; i <= 40; i++) { const u = i / 40; cx.lineTo(u * W, hor - H * (0.03 + 0.026 * Math.sin(u * 9 + 1 + slide / 200) + 0.014 * Math.sin(u * 23 + slide / 90))); }
    cx.lineTo(W, hor + 2); cx.fill();
    cx.globalAlpha = 1 - dawn * 0.85;
    town.forEach(([u, v, c]) => { cx.fillStyle = c === 0 ? "#ff6470" : c < 3 ? "#ffd98a" : "#dfe4ff"; cx.fillRect(u * W, hor - 2 - v * H * 0.022, 2, 2); });
    cx.globalAlpha = 1;
    g = cx.createLinearGradient(0, hor, 0, H);
    g.addColorStop(0, mix([12, 10, 14], [92, 74, 78], dawn)); g.addColorStop(1, mix([16, 13, 18], [52, 43, 52], dawn));
    cx.fillStyle = g; cx.fillRect(0, hor, W, H - hor);
    // asphalt, then paint, drawn as strips from far to near
    const narrow = W < 1000, half = W * (narrow ? 0.42 : 0.25), strip = (a, b, l, r, color) => {
      const xa = px(a), xb = px(b), ya = py(a), yb = py(b);
      cx.fillStyle = color; cx.beginPath();
      cx.moveTo(xa + l * half / a, ya); cx.lineTo(xa + r * half / a, ya); cx.lineTo(xb + r * half / b, yb); cx.lineTo(xb + l * half / b, yb); cx.fill();
    };
    const steps = []; for (let d = 0.75; d < 40; d *= 1.09) steps.push(d);
    for (let i = steps.length - 1; i > 0; i--) {
      const near = steps[i - 1], far = steps[i], lit = Math.min(1, 1.9 / far);
      strip(far, near, -1, 1, mix([18, 15, 21], [66, 57, 70], Math.max(lit * 0.75, dawn * 0.75)));
      strip(far, near, 0.93, 0.98, `rgba(227,176,33,${0.2 + 0.8 * Math.max(lit, dawn)})`);
      strip(far, near, -0.975, -0.94, `rgba(244,241,247,${0.12 + 0.6 * Math.max(lit, dawn)})`);
    }
    for (let k = Math.ceil((at + 14) / 0.7); k * 0.7 > at + 0.4; k--) {
      const a = k * 0.7 - at, b = Math.max(a - 0.3, 0.75);
      if (a > 0.8) strip(a, b, -0.014, 0.014, `rgba(244,241,247,${Math.min(0.95, 1.6 / a + dawn * 0.5)})`);
      // roadside reflectors catch the headlights
      if (a > 0.8) for (const side of [-1.14, 1.14]) { const r = 7 / a; cx.fillStyle = `rgba(255,${side < 0 ? 240 : 190},${side < 0 ? 220 : 90},${Math.min(1, 3 / a) * (1 - dawn * 0.6)})`; cx.fillRect(px(a) + side * half / a - r / 2, py(a) - drop * 0.12 / a, r, r * 1.6); }
    }
    // headlight pools
    for (const side of [-0.2, 0.2]) {
      const x = W / 2 + side * W * 0.5, l = cx.createRadialGradient(x, H * 1.02, 0, x, H * 1.02, H * 0.55);
      l.addColorStop(0, `rgba(235,238,255,${0.26 * (1 - dawn)})`); l.addColorStop(1, "rgba(235,238,255,0)");
      cx.fillStyle = l; cx.fillRect(0, hor, W, H - hor);
    }
    // signs are real text, placed over the canvas
    signs.forEach((el, i) => {
      const d = (i + 1) * GAP - at + 1, show = d > 0.42 && d < 9;
      const a = !show ? 0 : d < 0.8 ? clamp((d - 0.42) / 0.3) : clamp((9 - d) / 2.5);
      el.style.opacity = a; el.style.pointerEvents = d > 0.7 && d < 1.7 ? "auto" : "none"; el.style.zIndex = 100 - i;
      if (!show) return;
      const s = Math.min(1 / d, 2.4), side = i % 2 ? -1 : 1, x = px(d) + side * (narrow ? 0 : Math.min(W * 0.345, W / 2 - 236)) * s, h = el.offsetHeight;
      const y = hor - (narrow ? 0.1 : 0.03) * H * s;
      if (a > 0.05) {
        cx.fillStyle = `rgba(150,146,160,${a * 0.8})`;
        // two posts at the roadside, or a gantry across the whole road on phones
        const reach = narrow ? half * 1.1 : 96, top = narrow ? y - h * s * 0.2 : y + h * s / 2 - 4;
        for (const leg of [-reach, reach]) cx.fillRect(x + leg * s - 4 * s, top, 8 * s, py(d) - top);
        if (narrow) cx.fillRect(x - reach * s, top, reach * 2 * s, 8 * s);
      }
      el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
    });
    const gone = clamp(1.15 - at / 1.1);
    intro.style.opacity = gone; intro.style.visibility = gone ? "visible" : "hidden";
  }
  const wake = () => { if (on && !raf) raf = requestAnimationFrame(paint); };
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; if (!W) return;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (on) paint();
  };
  const mode = () => {
    on = !calm.matches && innerHeight >= 480;
    road.classList.toggle("drives", on);
    if (!on) { signs.forEach(el => el.removeAttribute("style")); intro.removeAttribute("style"); }
    size();
  };
  mode();
  calm.addEventListener("change", mode);
  addEventListener("resize", mode);
  addEventListener("scroll", wake, { passive: true });
  // tabbing to a link inside a sign drives there
  signs.forEach((el, i) => el.addEventListener("focusin", () => {
    if (!on || +el.style.opacity > 0.9) return;
    scrollTo({ top: road.offsetTop + (i + 1) / (N + 0.45) * (road.offsetHeight - innerHeight) });
  }));
})();

/* ---------- Projects: a screenshot first, the real site on request ---------- */
const HOME = "https://bryantphanvong11.github.io/";
const PROJECTS = [
  { name: "Home finder", shot: "home-finder", path: "RealEstateSearch/",
    blurb: "Turns your income, debts, down payment and credit into the most you can afford, then ranks nine Renton neighborhoods by how well they fit." },
  { name: "Pho Asia", shot: "pho-asia", path: "Pho-Asia/",
    blurb: "A website for a Vietnamese noodle house, with the menu, both locations and online ordering." },
  { name: "Momoya", shot: "momoya", path: "Momoya/",
    blurb: "A website for a family-owned sushi and bento spot, with its story, gallery and menu." },
];
const picks = $(".picks"), screen_ = $(".screen"), shot = $("#shot"), live = $("#live");
let current = 0;

function closeLive() {
  $("iframe", screen_)?.remove();
  screen_.classList.remove("live");
  live.textContent = "Use it here";
}
function showProject(i) {
  const p = PROJECTS[current = i];
  closeLive();
  [...picks.children].forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  shot.src = `assets/work-${p.shot}.webp`;
  shot.alt = `Home page of ${p.name}`;
  $("#blurb").textContent = p.blurb;
  $("#visit").href = HOME + p.path;
}
// The embedded site gets a desktop or phone sized window, scaled to fit the frame.
function fitLive() {
  const f = $("iframe", screen_);
  if (!f) return;
  const w = screen_.clientWidth, h = screen_.clientHeight, wide = w < 560 ? 390 : 1280, k = w / wide;
  f.style.cssText = `width:${wide}px;height:${h / k}px;transform:scale(${k})`;
}
PROJECTS.forEach((p, i) => {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = p.name;
  b.addEventListener("click", () => showProject(i));
  picks.append(b);
  new Image().src = `assets/work-${p.shot}.webp`;
});
live.addEventListener("click", () => {
  if ($("iframe", screen_)) return closeLive();
  const f = document.createElement("iframe");
  f.title = `${PROJECTS[current].name}, running live`;
  f.src = HOME + PROJECTS[current].path;
  screen_.classList.add("live");
  screen_.append(f);
  live.textContent = "Close it";
  fitLive();
});
new ResizeObserver(fitLive).observe(screen_);
showProject(0);

/* ---------- Bug hunt ---------- */
const BUGS = [
  {
    lang: "JavaScript", goal: "The game should end when you run out of lives. It never does.",
    code: ["let lives = 3;", "", "function hit() {", "  lives = lives - 1;", "  if (lives = 0) {", "    gameOver();", "  }", "}"],
    bug: 4, fix: "  if (lives === 0) {",
    why: "One = puts 0 into lives instead of checking it. 0 counts as false, so gameOver never runs.",
  },
  {
    lang: "Python", goal: "The average should be 8.33. It prints 2.33.",
    code: ["scores = [8, 10, 7]", "total = 0", "", "for s in scores:", "    total = s", "", "print(round(total / len(scores), 2))"],
    bug: 4, fix: "    total += s",
    why: "Each trip through the loop replaced the total, so only the last score counted. += adds to it.",
  },
  {
    lang: "C#", goal: "This should add up the coins. It crashes.",
    code: ["int[] coins = { 5, 10, 25 };", "int sum = 0;", "", "for (int i = 0; i <= coins.Length; i++)", "{", "    sum += coins[i];", "}", "", "Console.WriteLine(sum);"],
    bug: 3, fix: "for (int i = 0; i < coins.Length; i++)",
    why: "Three coins live at 0, 1 and 2. With <= the loop asks for number 3, which isn’t there.",
  },
];
const tabs = $(".tabs"), codeEl = $("#code"), verdict = $("#verdict");
BUGS.forEach((b, i) => {
  const t = document.createElement("button");
  t.type = "button"; t.textContent = b.lang;
  t.addEventListener("click", () => showBug(i));
  tabs.append(t);
});

function showBug(i) {
  const b = BUGS[i];
  [...tabs.children].forEach((t, j) => t.setAttribute("aria-pressed", i === j));
  $("#goal").textContent = b.goal;
  verdict.replaceChildren();
  codeEl.replaceChildren(...b.code.map((line, n) => {
    const li = document.createElement("li"), btn = document.createElement("button");
    btn.type = "button"; btn.textContent = line; btn.disabled = !line;
    if (!line) btn.setAttribute("aria-hidden", "true");
    btn.addEventListener("click", () => guess(i, n, btn));
    li.append(btn);
    return li;
  }));
}

function guess(i, n, btn) {
  const b = BUGS[i], say = document.createElement("p");
  if (n !== b.bug) {
    btn.classList.add("miss");
    say.className = "no";
    say.textContent = `Line ${n + 1} is fine. Keep looking.`;
    return verdict.replaceChildren(say);
  }
  btn.textContent = b.fix; btn.classList.add("fixed");
  $$("button", codeEl).forEach(x => { x.disabled = true; x.classList.remove("miss"); });
  tabs.children[i].classList.add("done");
  const got = document.createElement("b");
  got.textContent = "Fixed. ";
  say.append(got, b.why);
  verdict.replaceChildren(say);
  const left = BUGS.findIndex((_, j) => !tabs.children[j].classList.contains("done"));
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = left < 0 ? "All three fixed. Start over" : `Next: ${BUGS[left].lang}`;
  next.addEventListener("click", () => {
    if (left < 0) [...tabs.children].forEach(t => t.classList.remove("done"));
    showBug(Math.max(left, 0));
    $("button", codeEl).focus({ preventScroll: true });
  });
  verdict.append(next);
}
showBug(0);

/* ---------- $1M math ---------- */
const usd = n => "$" + Math.round(n).toLocaleString("en-US");
const GOAL = 1e6;
function sums() {
  const m = +$("#monthly").value, y = +$("#years").value, r = +$("#rate").value;
  const i = r / 1200, months = y * 12;
  const factor = i ? ((1 + i) ** months - 1) / i : months;
  const total = m * factor, need = GOAL / factor;
  $("#monthly-v").textContent = usd(m);
  $("#years-v").textContent = y;
  $("#rate-v").textContent = r + "%";
  $("#total").textContent = usd(total);
  raise(m, y, i);
  $("#gap").textContent = total >= GOAL
    ? `That clears it. ${usd(Math.ceil(need))} a month would be just enough.`
    : `${usd(GOAL - total)} short. Getting there in ${y} ${y === 1 ? "year" : "years"} takes ${usd(Math.ceil(need))} a month.`;
}
const towers = $("#towers");
function raise(m, y, i) {
  const at = n => m * (i ? ((1 + i) ** (n * 12) - 1) / i : n * 12), top = Math.max(GOAL, at(y));
  while (towers.children.length < 15) towers.append(document.createElement("i"));
  [...towers.children].forEach((t, k) => {
    t.hidden = k >= y; t.style.setProperty("--h", Math.max(0.012, at(k + 1) / top));
    t.classList.toggle("won", at(k + 1) >= GOAL);
  });
  towers.style.setProperty("--goal", GOAL / top);
}
$$(".knobs input").forEach(k => k.addEventListener("input", sums));
sums();

/* ---------- Contact: sent through EmailJS, with the visitor's own email app as a backup ---------- */
const MAIL = { service_id: "service_9f0re06", template_id: "template_oct9xwl", user_id: "Pt292xGFpKTtdCMFc" };
$("#contactForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target, note = $("#form-note"), btn = $("button", form), data = new FormData(form);
  const name = data.get("name"), message = data.get("message"), reply = data.get("email");
  for (const [k, v] of Object.entries(MAIL)) data.append(k, v);
  btn.disabled = true;
  note.textContent = "Sending…";
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send-form", { method: "POST", body: data });
    if (!res.ok) throw new Error(`EmailJS answered ${res.status}: ${await res.text()}`);
    form.reset();
    note.textContent = "Sent. Thanks for writing!";
  } catch (err) {
    console.error(err);
    const to = ["bryantphanvong", "gmail.com"].join("@"), a = document.createElement("a");
    a.href = `mailto:${to}?subject=${encodeURIComponent("Hello from " + name)}&body=${encodeURIComponent(`${message}\n\n${name}\n${reply}`)}`;
    a.textContent = "Send it from your email app instead";
    note.replaceChildren("That didn’t go through. ", a, ".");
  } finally {
    btn.disabled = false;
  }
});
