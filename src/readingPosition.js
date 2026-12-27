// Keep only scroll coordinates and a control identifier, never form values or
// detached DOM nodes. Two visits to the same URL can have different positions.
const positions = new Map();

export function hasPosition(key) {
  return positions.has(key);
}

function controlId(element) {
  if (!element) return;
  if (element.id) return { id: element.id };
  if (element.matches("a[href]")) return { href: element.getAttribute("href") };
}

function findControl(control, doc) {
  if (control?.id) return doc.getElementById(control.id);
  if (control?.href) {
    return Array.from(doc.links).find(a => a.getAttribute("href") === control.href);
  }
}

// Mount inside the route's Suspense boundary, once the destination has height.
export function trackPosition(win, key, pop) {
  const doc = win.document;
  const saved = pop && positions.get(key);
  if (saved) {
    win.scrollTo({ top: saved.top, behavior: "instant" });
    const control = findControl(saved.control, doc);
    control?.focus({ preventScroll: true });
    if (control && saved.width !== win.innerWidth) {
      control.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }

  const entry = { top: win.scrollY, width: win.innerWidth, control: saved?.control };
  positions.set(key, entry);
  if (positions.size > 80) positions.delete(positions.keys().next().value);

  function scroll() {
    entry.top = win.scrollY;
    entry.width = win.innerWidth;
  }
  function remember(event) {
    scroll();
    entry.control = controlId(event.target.closest("a,button,[tabindex]"));
  }
  // Capture before React handles navigation, including taps that don't focus
  // a link on Safari. Save scrolling separately for the browser Back button.
  win.addEventListener("scroll", scroll, { passive: true });
  doc.addEventListener("click", remember, true);
  doc.addEventListener("focusin", remember, true);
  return () => {
    win.removeEventListener("scroll", scroll);
    doc.removeEventListener("click", remember, true);
    doc.removeEventListener("focusin", remember, true);
  };
}
