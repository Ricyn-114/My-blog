"use client";

import { useEffect, useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";

export function Theme() {
  const path = usePathname();
  const active = useRef<ViewTransition | null>(null);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    // A navigation must never wait for the fog to clear.
    return () => { active.current?.skipTransition(); };
  }, [path]);

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const root = document.documentElement;
    const next = (pending.current ?? root.dataset.theme) === "dark" ? "light" : "dark";
    pending.current = next;
    const apply = () => {
      if (pending.current !== next) return;
      root.dataset.theme = next;
      pending.current = null;
      try { localStorage.setItem("ricyn:theme", next); } catch { /* 仅本次访问生效 */ }
    };
    if (active.current || !document.startViewTransition ||
        !CSS.supports("mask-composite", "exclude") ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) {
      active.current?.skipTransition();
      apply();
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty("--mist-x", x + "px");
    root.style.setProperty("--mist-y", y + "px");
    root.style.setProperty("--mist-size", Math.ceil(radius * 3.3) + "px");
    root.classList.add("theme-change");
    const transition = document.startViewTransition(apply);
    active.current = transition;
    transition.finished.finally(() => {
      active.current = null;
      root.classList.remove("theme-change");
      for (const key of ["--mist-x", "--mist-y", "--mist-size"]) root.style.removeProperty(key);
    });
  }

  return <button type="button" onClick={toggle} aria-label="切换深浅主题" className="theme-button">
    <Moon className="moon" size={20} strokeWidth={1.65} aria-hidden="true" />
    <Sun className="sun" size={21} strokeWidth={1.65} aria-hidden="true" />
  </button>;
}
