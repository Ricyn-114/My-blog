"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import styles from "./page-tools.module.css";

function useClickRipple() {
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const active = new Set<HTMLElement>();
    function ripple(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse" || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        !(event.target instanceof Element) ||
        event.target.closest("dialog, input, textarea, select, [contenteditable], [popover]") ||
        window.getSelection()?.type === "Range") return;
      const circle = document.createElement("span");
      circle.className = styles.ripple;
      circle.setAttribute("aria-hidden", "true");
      circle.style.left = event.clientX + "px";
      circle.style.top = event.clientY + "px";
      document.body.append(circle);
      active.add(circle);
      const remove = () => { active.delete(circle); circle.remove(); };
      circle.addEventListener("animationend", remove, { once: true });
      circle.addEventListener("animationcancel", remove, { once: true });
    }
    document.addEventListener("click", ripple, true);
    return () => {
      document.removeEventListener("click", ripple, true);
      active.forEach(circle => circle.remove());
    };
  }, []);
}

export function PageTools({ home }: { home: boolean }) {
  const [expanded, setExpanded] = useState(true);
  const toggle = useRef<HTMLButtonElement>(null);
  useClickRipple();

  useEffect(() => {
    const button = toggle.current;
    if (!home || !button) return;
    function update() {
      const range = document.documentElement.scrollHeight - innerHeight;
      const fraction = range > 0 ? Math.max(0, Math.min(1, scrollY / range)) : 0;
      button?.style.setProperty("--progress", fraction + "turn");
    }
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [home]);

  if (!home) return null;
  const action = expanded ? "收起快捷操作" : "展开快捷操作";
  return <div role="group" aria-label="页面快捷操作" className={styles.dock}>
    {expanded && <>
      <button type="button" aria-label="回到顶部" title="回到顶部" onClick={() => window.scrollTo({ top: 0 })}><ChevronUp /></button>
      <button type="button" aria-label="前往底部" title="前往底部"
        onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight })}><ChevronDown /></button>
    </>}
    <button type="button" ref={toggle} className={styles.ring}
      aria-label={action} title={action} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? <X /> : <Plus />}
    </button>
  </div>;
}
