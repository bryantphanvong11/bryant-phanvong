// The same rules as my Chrome extension (audit.js), running on a small sample page.
// It only watches: it never presses a key or clicks a control by itself.
const RULES = {
  tab: ["2.4.3 Focus Order", "Follow the reading order and review positive tabindex values or scripts that redirect focus."],
  button: ["2.1.1 Keyboard", "Use a native button where possible. For a custom button, make Enter and Space trigger the same action as a click."],
  link: ["2.1.1 Keyboard", "Use an anchor with an href where possible. Verify that Enter follows the link."],
  toggle: ["2.1.1 Keyboard", "Use a native checkbox where possible. Verify that Space changes the checked state."],
  disclosure: ["2.1.1 Keyboard", "Use a native button or summary, and make Enter and Space toggle the disclosed content."],
};
const LINKS = { "2.4.3 Focus Order": "focus-order", "2.1.1 Keyboard": "keyboard" };
export const nameOf = n => (n.dataset.name || n.textContent).trim().replace(/\s+/g, " ");
const kindOf = n => n.getAttribute("role") || (n.matches("button") ? "button" : n.matches("a[href]") ? "link" : n.matches("input[type=checkbox]") ? "checkbox" : "");
export const describe = n => `${n.matches("input") ? "checkbox" : n.localName === "a" ? "link" : n.localName}, “${nameOf(n)}”`;

// which test, if any, belongs to this key on this control
export function testFor(node, key) {
  const kind = kindOf(node);
  if (key === "Tab" || key === "Shift+Tab") return "tab";
  if (["Enter", "Space"].includes(key) && kind === "button") return node.hasAttribute("aria-expanded") ? "disclosure" : "button";
  if (kind === "link" && key === "Enter") return "link";
  if (kind === "checkbox" && key === "Space") return "toggle";
  return null;
}
const stateOf = (n, rule) => rule === "toggle" ? String(n.checked) : rule === "disclosure" ? n.getAttribute("aria-expanded") : null;

// watch one key press, then say what happened
export function attempt(node, key, done) {
  const rule = testFor(node, key); if (!rule) return done({ status: "Not tested", tone: "idle", key, target: nameOf(node), detail: `The checker has no test for ${key} on this control. Try Tab, Enter or Space.` });
  const before = stateOf(node, rule); let clicked = false; const saw = () => { clicked = true; }; node.addEventListener("click", saw);
  setTimeout(() => {
    node.removeEventListener("click", saw); const after = document.activeElement, moved = after !== node, inside = node.closest(".sample").contains(after), now = stateOf(node, rule); let ok, detail;
    if (rule === "tab") { ok = moved ? 1 : 0; detail = !moved ? "Focus stayed on the same element." : inside ? `Focus moved to ${describe(after)}.` : "Focus left the sample page, so nobody gets stuck in it."; }
    else if (rule === "toggle") { ok = now !== before ? 1 : -1; detail = ok > 0 ? `It is now ${now === "true" ? "checked" : "unchecked"}.` : "No checked-state change was observed."; }
    else if (rule === "disclosure") { ok = now !== before ? 1 : -1; detail = ok > 0 ? `It is now ${now === "true" ? "open" : "closed"}.` : "No expanded-state change was observed."; }
    else { ok = clicked ? 1 : -1; detail = clicked ? "The key worked the same as a mouse click." : "Nothing happened. With a mouse this button works, so someone using only a keyboard is locked out."; }
    done({ status: ok > 0 ? "Worked" : ok < 0 ? "No expected response" : "Review", tone: ok > 0 ? "ok" : ok < 0 ? "bad" : "look", key, target: nameOf(node), moved: moved && inside ? nameOf(after) : "", detail, criterion: RULES[rule][0], url: "https://www.w3.org/TR/WCAG21/#" + LINKS[RULES[rule][0]], fix: ok > 0 ? "" : RULES[rule][1] });
  }, 220);
}
