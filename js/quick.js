// The 60-second version: the blocks play through everything by themselves, then one page lists it all.
const $ = s => document.querySelector(s), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
const LONG = { home: 3.6, about: 6.6, next: 4, experience: 4.2, future: 4, contact: 3.6 }, SHORT = 3.4;   // seconds. adds up to a minute

export function quick({ chapters, projects, colours, calm, world, face }) {
  const box = $("#quick"), bg = $("#quick-bg"), root = document.documentElement, words = $("#q-words"), bar = $("#q-bar"), clock = $("#q-clock"), list = $("#q-list"), hold = $("#q-pause");
  const at = id => chapters.findIndex(c => c.el.id === id), by = Object.fromEntries(projects.map(p => [p.id, p]));
  const say = {
    home: ["Bryant Phanvong", "I study computer science at the University of Washington. Here’s everything I’ve built, in 60 seconds."],
    about: ["Off the clock, it’s cars", "This GT3 RS runs in your browser, all 300 parts of it. You can drive it, too."],
    experience: ["Where I’ve worked", "An internship at SwatchJunkie Creative, Apple, and teaching kids to code. University of Washington, class of 2030."],
    future: ["Where I’m headed", "I’m looking for an internship, and I want small businesses to have AI that runs on a computer they own."],
    contact: ["Let’s talk", "Every project, my résumé and how to reach me are on the next screen."],
  };
  const order = ["home", "about", ...projects.map(p => p.id), "experience", "future", "contact"], scenes = order.map(id => ({ id, i: at(id), long: LONG[id] ?? SHORT, head: say[id]?.[0] ?? by[id].name, text: say[id]?.[1] ?? by[id].about, tags: say[id] ? "" : by[id].tags, ...colours(id) }));
  const total = scenes.reduce((s, c) => s + c.long, 0); scenes.forEach(() => bar.append(el("i")));
  let k = -1, t = 0, prev = 0, raf = 0, held = false, playing = false, back = 0, opener = null;

  function show(n) {
    const old = k; k = n; t = 0; const c = scenes[k]; box.style.setProperty("--fg", c.fg); box.style.setProperty("--bg", c.bg); bg.style.background = c.bg;
    words.replaceChildren(el("h2", "", c.head), el("p", "big", c.text), ...(c.tags ? [el("p", "with", c.tags)] : [])); [...words.children].forEach((e, i) => e.style.setProperty("--i", i));
    [...bar.children].forEach((e, i) => { e.style.setProperty("--p", i < k ? 1 : 0); });
    const w = world(); if (w) { w.get("car").step = 0; w.play({ a: old < 0 ? scenes[k].i : scenes[old].i, b: c.i, p: old < 0 ? 1 : 0, qa: 0.5, qb: 0.15 }); }
  }
  function frame(now) {
    raf = playing ? requestAnimationFrame(frame) : 0; const dt = Math.min(0.1, (now - prev) / 1000); prev = now; if (held) return; t += dt; const c = scenes[k], w = world(), f = Math.min(1, t / c.long);
    w?.play({ p: Math.min(1, t / 1.15), qb: 0.15 + f * 0.7 }); if (c.id === "about" && t > 2.7 && w) w.get("car").step = 1; if (c.id === "future" && w) w.get("mission").s = Math.min(5, f * 5.5);
    bar.children[k].style.setProperty("--p", f); clock.textContent = `${Math.max(0, Math.ceil(total - scenes.slice(0, k).reduce((s, x) => s + x.long, 0) - t))}s`;
    if (t >= c.long) k < scenes.length - 1 ? show(k + 1) : finish();
  }
  const pause = on => { held = on; hold.textContent = on ? "Play" : "Pause"; };
  function finish() { playing = false; for (const v of ["--fg", "--bg"]) box.style.removeProperty(v); cancelAnimationFrame(raf); raf = 0; world()?.play(null); world()?.pause(true); $("#q-tour").hidden = true; list.hidden = false; box.classList.add("listing"); box.scrollTop = 0; $("#q-name").focus({ preventScroll: true }); }
  function tour() { list.hidden = true; box.classList.remove("listing"); $("#q-tour").hidden = false; const w = world(); w?.pause(false); k = -1; pause(false); playing = true; prev = performance.now(); show(0); if (!raf) raf = requestAnimationFrame(frame); hold.focus({ preventScroll: true }); }
  function open(straight) {
    if (!box.hidden) return; opener = document.activeElement; back = scrollY; box.hidden = bg.hidden = false; root.classList.add("touring"); for (const e of [$("main"), $(".bar"), $(".index"), $(".skip")]) e.inert = true;
    // no autoplay for anyone who has asked for less motion, or without 3D
    straight || calm || !world() || root.classList.contains("flat") ? finish() : tour(); $("#q-again").hidden = calm || !world() || root.classList.contains("flat");
  }
  function close(go) {
    if (box.hidden) return; playing = false; cancelAnimationFrame(raf); raf = 0; const w = world(); w?.play(null); w?.pause(false); if (w) w.get("car").step = 0; box.hidden = bg.hidden = true; root.classList.remove("touring"); for (const e of [$("main"), $(".bar"), $(".index"), $(".skip")]) e.inert = false;
    if (location.hash === "#quick") history.replaceState(null, "", location.pathname); if (go) document.getElementById(go).scrollIntoView({ behavior: "instant" }); else { scrollTo({ top: back, behavior: "instant" }); opener?.focus?.({ preventScroll: true }); }
  }
  // the page at the end: one tile per project, in the colour it has on the site
  projects.forEach(p => { const { bg: b, fg: f } = colours(p.id), li = el("li"), row = el("p", "q-links"), more = el("button", "", "Read more"); li.style.setProperty("--bg", b); li.style.setProperty("--fg", f); more.type = "button"; more.setAttribute("aria-label", "Read more about " + p.name); more.addEventListener("click", () => close(p.id)); row.append(more); if (p.link) { const a = el("a", "", p.linkText); a.href = p.link; a.target = "_blank"; a.rel = "noopener"; a.setAttribute("aria-label", `${p.linkText}: ${p.name}`); row.append(a); } li.append(el("h3", "", p.name), el("p", "", p.about), el("p", "with", p.tags), row); $("#q-projects").append(li); });
  hold.addEventListener("click", () => pause(!held)); $("#q-skip").addEventListener("click", finish); $("#q-again").addEventListener("click", tour); box.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => close(b.dataset.close)));
  addEventListener("keydown", e => { if (box.hidden || $("#drive").open) return; if (e.key === "Escape") return close(); if (!playing) return; if (e.key === "ArrowRight") k < scenes.length - 1 ? show(k + 1) : finish(); if (e.key === "ArrowLeft") show(Math.max(0, k - 1)); if (e.key === " " && !e.target.closest("button,a")) { e.preventDefault(); pause(!held); } });
  document.addEventListener("visibilitychange", () => { if (playing) document.hidden ? pause(true) : 0; });
  return { open, close };
}
