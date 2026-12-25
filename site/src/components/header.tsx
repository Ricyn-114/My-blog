"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Theme } from "./theme";
import { Player } from "./player";
import { PageTools } from "./page-tools";
import { PointerEffects } from "./pointer-effects";

const links = [["/", "首页"], ["/posts", "文章"], ["/#guestbook", "留言板"], ["/about", "关于我"]];

function Navigation({ current, onSelect }: { current: string; onSelect?: () => void }) {
  return <nav aria-label="主导航" className={onSelect ? "mobile-nav" : "main-nav"}>
    {links.map(([url, label]) => {
      const active = url === current || current.startsWith(url + "/");
      return <Link key={url} href={url} aria-current={active ? "page" : undefined} onClick={onSelect}>
        {label}
        {onSelect && <ArrowRight size={19} strokeWidth={1.5} />}
      </Link>;
    })}
  </nav>;
}

function MobileMenu({ current }: { current: string }) {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  useEffect(() => {
    const desktop = matchMedia("(min-width: 761px)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return <>
    <button type="button" className="hamburger" aria-label="打开菜单" aria-haspopup="dialog"
      onClick={() => menu.current?.showModal()}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path d="M3 8H19M3 14H19" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </button>
    <dialog className="mobile-sheet" aria-label="网站菜单" ref={menu}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <button onClick={close} aria-label="关闭菜单"><X strokeWidth={1.5} /></button>
      <Navigation current={current} onSelect={close} />
    </dialog>
  </>;
}

export function Header({ tools, preview }: { tools: React.ReactNode; preview: React.ReactNode }) {
  const path = usePathname();
  const bar = useRef<HTMLElement>(null);
  const [atGuestbook, setAtGuestbook] = useState(false);
  const [mode, setMode] = useState("");
  const [pastBanner, setPastBanner] = useState<string | null>(null);
  useEffect(() => {
    const header = bar.current;
    if (!header) return;
    let pivot = Math.max(0, window.scrollY);
    header.removeAttribute("data-away");
    // Accumulate small trackpad movements, but ignore jitter on a change of direction.
    const follow = () => {
      const y = Math.max(0, window.scrollY);
      const hidden = header.hasAttribute("data-away");
      pivot = hidden ? Math.max(pivot, y) : Math.min(pivot, y);
      if (y <= 8 || pivot - y >= 8 || header.querySelector("dialog[open]")) {
        header.removeAttribute("data-away");
        pivot = y;
      } else if (!hidden && y - pivot >= 12) {
        header.setAttribute("data-away", "");
        pivot = y;
      }
    };
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, [path]);

  useEffect(() => {
    if (path === "/") return;
    const banner = document.querySelector(".page-banner");
    if (!banner) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastBanner(entry.isIntersecting ? null : path);
      const wave = banner.querySelector<SVGGElement>(".current");
      if (wave) wave.style.animationPlayState = entry.isIntersecting ? "running" : "paused";
    }, { rootMargin: "-84px 0px 0px" });
    observer.observe(banner);
    return () => observer.disconnect();
  }, [path]);

  useEffect(() => {
    if (path !== "/") return;
    const hero = document.querySelector<HTMLElement>(".hero");
    const home = hero?.parentElement;
    const guestbook = document.getElementById("guestbook");
    let edge = 0;
    let bottom = 0;
    const sync = () => {
      const y = window.scrollY;
      setAtGuestbook(!!guestbook && y > 0 && (
        guestbook.getBoundingClientRect().top < innerHeight * .48 || y >= bottom - 2
      ));
      setMode(previous => {
        // Short feeds can reach the end while the bottom of the hero is still visible.
        if (y > 0 && y >= Math.min(edge - 92, bottom - 1) - (previous === "reading" ? 18 : 0)) return "reading";
        return y > (previous ? 30 : 80) ? "compact" : "";
      });
    };
    const measure = () => {
      edge = hero?.offsetHeight ?? 0;
      bottom = document.documentElement.scrollHeight - window.innerHeight;
      sync();
    };
    const observer = new ResizeObserver(measure);
    const visibility = new IntersectionObserver(([entry]) => {
      const wave = hero?.querySelector<SVGGElement>(".current");
      if (wave) wave.style.animationPlayState = entry.isIntersecting ? "running" : "paused";
    });
    if (hero) observer.observe(hero);
    if (home) observer.observe(home);
    if (hero) visibility.observe(hero);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", sync);
    };
  }, [path]);
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/write/")) return null;
  const current = path === "/guestbook" || (path === "/" && atGuestbook) ? "/#guestbook" : path;
  const innerMode = pastBanner === path ? "inner-header reading" : "inner-header compact";
  return <>
    <header ref={bar} className={path === "/" ? mode : innerMode}
      onFocus={e => e.currentTarget.removeAttribute("data-away")}>
      <Link className="home-wordmark" href={path === "/" ? "#main" : "/"}
        aria-label={path === "/" ? "ricyn，回到顶部" : "ricyn，回到首页"}>
        ricyn
      </Link>
      <Navigation current={current} />
      <Player />
      <div className="tools">
        <Theme />
        <MobileMenu key={path} current={current} />
      </div>
      {tools}
    </header>
    {preview}
    <PageTools home={path === "/"} />
    <PointerEffects key={path} />
  </>;
}
