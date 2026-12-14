"use client";

import { useEffect } from "react";

/**
 * Sections marked `data-live` get `data-paused` while they are off screen (they carry `suppressHydrationWarning`: the attribute is set here, outside React). The CSS in globals.css then pauses their
 * infinite animations, so a long page does not keep the GPU and CPU busy for sections nobody is looking at.
 */
export function LiveGuard() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-live]"));
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.setAttribute("data-paused", e.isIntersecting ? "false" : "true");
    }, { rootMargin: "200px 0px" });
    els.forEach((el) => { el.setAttribute("data-paused", "true"); io.observe(el); });
    return () => io.disconnect();
  }, []);
  return null;
}
