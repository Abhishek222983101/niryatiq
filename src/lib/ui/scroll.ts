/** Scroll only `container` (never the page) so `el` is inside its visible box, with optional padding for sticky columns and an overlay drawer. */
export function revealWithin(container: HTMLElement, el: HTMLElement, o: { left?: number; right?: number; top?: number; bottom?: number; center?: boolean } = {}) {
  const c = container.getBoundingClientRect();
  const e = el.getBoundingClientRect();
  const left = c.left + (o.left ?? 0), right = c.right - (o.right ?? 0), top = c.top + (o.top ?? 0), bottom = c.bottom - (o.bottom ?? 0);
  let dx = 0, dy = 0;
  if (e.left < left) dx = e.left - left; else if (e.right > right) dx = e.right - right;
  if (o.center) dy = e.top + e.height / 2 - (c.top + c.height / 2);
  else if (e.top < top) dy = e.top - top; else if (e.bottom > bottom) dy = e.bottom - bottom;
  if (dx || dy) container.scrollBy({ left: dx, top: dy, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
