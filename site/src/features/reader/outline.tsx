"use client";

import { ArrowLeft, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { Chapter } from "./markdown";

// Near the bottom, later headings can no longer reach the usual reading line.
// Move the line towards the last heading gradually, even on a very short page.
function readingLine(last: HTMLElement, remaining: number, limit: number) {
  const line = Math.max(125, Math.min(innerHeight * .23, 190));
  const tail = Math.min(innerHeight * .45, limit * .65);
  if (tail <= 0 || remaining >= tail) return line;
  const lastTopAtEnd = last.getBoundingClientRect().top - remaining;
  return line + Math.max(0, lastTopAtEnd + 24 - line) * (1 - remaining / tail);
}

function atAnchor(heading: HTMLElement, bottom: boolean) {
  const top = heading.getBoundingClientRect().top;
  // Allow for the desktop and narrow-screen scroll padding and heading margin.
  return top >= 78 && (top <= 135 || bottom);
}

export function Outline({ chapters }: { chapters: Chapter[] }) {
  const [active, setActive] = useState(chapters[0].id);
  const [progress, setProgress] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const jumpInFlight = useRef<{ start: number; moved: boolean } | null>(null);

  function jump(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const heading = document.getElementById(id);
    if (!heading) return;
    event.preventDefault();
    // Keep Next's route state and a single history entry for this article.
    window.history.replaceState(null, "", "#" + id);
    const bottom = scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
    jumpInFlight.current = atAnchor(heading, bottom) ? null : { start: scrollY, moved: false };
    setActive(id);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }

  useEffect(() => {
    const headings = chapters.map(({ id }) => document.getElementById(id)).filter(node => node !== null);
    if (!headings.length) return;
    const root = document.documentElement;
    let frame = 0;
    let idle = 0;
    const target = () => location.hash ? document.getElementById(location.hash.slice(1)) : null;
    const sync = () => {
      frame = 0;
      const limit = root.scrollHeight - root.clientHeight;
      const remaining = Math.max(0, limit - scrollY);
      const atEnd = remaining <= 2;
      setAtEnd(atEnd);
      setProgress(limit > 0 ? Math.round(100 * Math.min(1, Math.max(0, scrollY / limit))) : 100);

      // Keep the clicked item selected throughout smooth scrolling and when
      // multiple headings share the same final scroll position.
      const anchor = target();
      if (anchor && headings.includes(anchor) && (jumpInFlight.current || atAnchor(anchor, atEnd))) {
        setActive(anchor.id);
        return;
      }
      const line = readingLine(headings[headings.length - 1], remaining, limit);
      let current = headings[0];
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > line) break;
        current = heading;
      }
      setActive(current.id);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(sync); };
    // After the reader moves on, a stale fragment would override scroll restoration on Back.
    const settle = () => {
      // A scrollend from bringing the link into view can arrive after the click,
      // before the new scroll has moved even one pixel.
      const jump = jumpInFlight.current;
      if (jump && !jump.moved && jump.start === scrollY) return;
      jumpInFlight.current = null;
      const heading = target();
      if (!heading || !headings.includes(heading)) return;
      const bottom = scrollY >= root.scrollHeight - root.clientHeight - 2;
      if (!atAnchor(heading, bottom)) {
        window.history.replaceState(null, "", location.pathname + location.search);
      }
      queue();
    };
    const scroll = () => {
      const jump = jumpInFlight.current;
      if (jump && scrollY !== jump.start) jump.moved = true;
      queue();
      if (typeof window.onscrollend === "undefined") {
        clearTimeout(idle);
        idle = window.setTimeout(settle, 140);
      }
    };
    // Chromium may resume scrollIntoView after the reader starts using the wheel.
    const interrupt = (event: WheelEvent) => {
      if (!jumpInFlight.current || !event.deltaY || event.ctrlKey) return;
      jumpInFlight.current = null;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      settle();
    };
    const resize = new ResizeObserver(queue);
    resize.observe(document.body);
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("scrollend", settle);
    window.addEventListener("hashchange", queue);
    window.addEventListener("resize", queue);
    sync();
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(idle);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("scrollend", settle);
      window.removeEventListener("hashchange", queue);
      window.removeEventListener("resize", queue);
    };
  }, [chapters]);

  useEffect(() => {
    const panel = list.current;
    if (!panel) return;
    // Scroll only the directory, never move the article while reading.
    const reveal = () => {
      const item = panel.querySelector<HTMLAnchorElement>('[aria-current="location"]');
      if (!item) return;
      const bounds = panel.getBoundingClientRect();
      const link = item.getBoundingClientRect();
      if (link.top < bounds.top + 4) panel.scrollTop -= bounds.top + 4 - link.top;
      else if (link.bottom > bounds.bottom - 4) panel.scrollTop += link.bottom - bounds.bottom + 4;
    };
    const resize = new ResizeObserver(reveal);
    resize.observe(panel);
    return () => resize.disconnect();
  }, [active]);

  // Reaching the bottom of a short article can leave an earlier section active
  // while progress reads 100%; omit only the number, keep the bar and value.
  const showPercent = !atEnd || active === chapters[chapters.length - 1].id;

  return <nav className="outline-nav" aria-label="文章目录">
    <button type="button" className="outline-toggle" aria-expanded={expanded}
      aria-controls="chapters" onClick={() => setExpanded(value => !value)}>
      {expanded ? "收起目录" : "展开目录"}<ChevronDown size={16} aria-hidden />
    </button>
    <ol id="chapters" ref={list} role="list">
      {chapters.map(({ id, title, number }) => <li key={id}>
        <a href={`#${id}`} onClick={event => jump(event, id)} aria-current={active === id ? "location" : undefined}
          className={number ? undefined : "subchapter"}>
          {title}
        </a>
      </li>)}
    </ol>
    <div className="read-progress" role="progressbar" aria-label="阅读进度" aria-valuenow={progress}>
      <div style={{ transform: `scaleX(${progress / 100})` }} />
    </div>
    <div className="outline-end">
      <Link href="/posts"><ArrowLeft size={16} />返回文章列表</Link>
      {showPercent && <span>{progress}%</span>}
    </div>
  </nav>;
}
