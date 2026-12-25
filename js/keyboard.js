// The keyboard: a model made in Blender (see tools/keyboard). Every key is its own piece, so it can really be pressed.
import { studio, lin } from "./model.js";
export const TONES = { ok: [0.07, 0.75, 0.35], bad: [1, 0.2, 0.15], look: [1, 0.72, 0.05], idle: [0.12, 0.3, 1] };

export function keyboardView(gl, build, data) {
  const m = studio(gl, build, data, 4.3, 0.1), { parts, u, range } = m, cv = document.createElement("canvas"), cx = cv.getContext("2d"), tex = gl.createTexture(); cv.width = 1536; cv.height = 128; let shown = null;
  // the little display above the keys
  const write = ([left, right, tone]) => {
    cx.fillStyle = "#04070d"; cx.fillRect(0, 0, 1536, 128); cx.textBaseline = "middle"; cx.font = "700 74px Rubik, sans-serif"; const c = `rgb(${TONES[tone].map(v => Math.round(v * 200 + 55)).join()})`, w = right ? cx.measureText(right).width : 0; cx.fillStyle = c; cx.textAlign = "right"; cx.fillText(right, 1496, 68); cx.fillStyle = "#eaf2ff"; cx.textAlign = "left";
    let t = left; while (t.length > 4 && cx.measureText(t).width > 1420 - w) t = t.slice(0, -2) + "…"; cx.fillText(t, 40, 68);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  return {
    parts, pick: m.pick, ready: () => true,
    draw({ vp, shift, eye, show, time, pick, s }) {
      if (shown !== s.screen) { write(s.screen); shown = s.screen; }
      m.begin({ vp, shift, eye, show }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.ink, 0); gl.uniform4f(u.pane_, -0.4655, -0.684, 1.9456, 0.1596);
      parts.forEach((p, i) => {
        const k = s.keys[p.name], down = k?.y ?? 0, g = p.name === "led" ? [...s.led.map(lin), 1] : k?.a > 0.01 ? [...k.tone.map(lin), k.a * 0.85] : [0, 0, 0, 0]; p.now[1] = -down * 0.036;
        gl.uniform3f(u.off, 0, p.now[1], 0); gl.uniform4f(u.glow, ...g); gl.uniform1f(u.up, i === pick && /^(Key|Digit|F\d|Arrow|Shift|Control|Alt|Meta|Tab|Enter|Space|Esc|Back|Caps|Home|End|Page|Del|Min|Eq|Brac|Semi|Quote|Com|Per|Sl)/.test(p.name) ? 0.22 : 0); gl.uniform1f(u.solo, 0.35); range(p.f0, p.nf);
      });
      m.end();
    },
  };
}
