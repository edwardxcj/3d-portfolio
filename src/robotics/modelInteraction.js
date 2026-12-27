// For a vertical swipe the browser owns scrolling. Some touch browsers send
// a few pointer moves before pointercancel, so wait for a clear direction.
export function touchSwipe(canvas, event) {
  if (event.pointerType !== "touch" || canvas.dataset.touchMode !== "scroll")
    return null;
  return { x: event.clientX, y: event.clientY, horizontal: null };
}

export function canRotate(swipe, event) {
  if (!swipe) return true;
  if (swipe.horizontal === null) {
    const dx = Math.abs(event.clientX - swipe.x);
    const dy = Math.abs(event.clientY - swipe.y);
    if (Math.max(dx, dy) < 8) return false;
    swipe.horizontal = dx > dy;
  }
  return swipe.horizontal;
}

// The arm is the first project. A visitor coming from a résumé link can be
// several screens down the list and may never see it. Exclude the sticky
// header from the top and prefetch only when approaching from above.
export function whenArmVisible(canvas, start) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const limited = win.navigator.connection?.saveData ||
    win.matchMedia("(prefers-reduced-data: reduce)").matches;
  const top = parseFloat(win.getComputedStyle(canvas).getPropertyValue("--index-bottom")) || 100;
  let nearby = false;
  let closed = false;
  function disconnect() {
    closed = true;
    observer.disconnect();
    doc.removeEventListener("visibilitychange", check);
  }
  function check() {
    if (closed || !nearby || doc.hidden) return;
    disconnect();
    start();
  }
  const observer = new win.IntersectionObserver(entries => {
    nearby = entries.at(-1).isIntersecting;
    check();
  }, { rootMargin: `-${Math.ceil(top)}px 0px ${limited ? 0 : 180}px 0px` });
  observer.observe(canvas);
  doc.addEventListener("visibilitychange", check);
  return disconnect;
}
