import { useEffect, useMemo, useState } from "react";
import { sourceRect } from "./blocks";

function headings(body: string) {
  const result: { title: string; sub: boolean; offset: number }[] = [];
  let fence = "";
  for (const match of body.matchAll(/^.*$/gm)) {
    const line = match[0].trimEnd();
    const code = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (code?.startsWith(fence) && code === line.trim()) fence = "";
    } else if (code) fence = code;
    else {
      const heading = /^ {0,3}(#{1,3})\s+(.+)$/.exec(line);
      if (heading) result.push({ title: heading[2], sub: heading[1] === "###", offset: match.index });
    }
  }
  return result;
}

export function Outline({ body, raw, preview }: { body: string; raw: boolean; preview: boolean }) {
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(0);
  const list = useMemo(() => headings(body), [body]);
  const selector = preview ? ".ricyn-writer .prose > :is(h2,h3)" : "#prose > :is(h2,h3)";
  const [actual, setActual] = useState<typeof list>([]);
  useEffect(() => {
    const update = () => {
      const max = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
      setProgress(Math.min(100, Math.round(scrollY / max * 100)));
      document.querySelector(".ricyn-writer")?.classList.toggle("scrolled", scrollY > 225);
      if (raw) return;
      const nodes = document.querySelectorAll(selector);
      let index = 0;
      nodes.forEach((node, i) => { if (node.getBoundingClientRect().top < 155) index = i; });
      setCurrent(index);
    };
    const frame = requestAnimationFrame(() => {
      if (!raw) setActual(Array.from(document.querySelectorAll(selector), node => ({
        title: node.textContent || "未命名小节", sub: node.tagName === "H3", offset: 0,
      })));
      update();
    });
    window.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [body, selector, raw]);
  const items = raw ? list : actual;
  return <>
    <div className="outlineHead">文章目录<span id="progress">{progress}%</span></div>
    <div id="outline">{items.map(({ title, sub, offset }, i) =>
      <button key={i} className={[(sub ? "sub" : ""), (!raw && i === current ? "current" : "")].join(" ")}
        onClick={() => {
          if (!raw) return document.querySelectorAll(selector)[i]?.scrollIntoView();
          const input = document.querySelector<HTMLTextAreaElement>("#markdown")!;
          input.focus({ preventScroll: true });
          input.setSelectionRange(offset, offset);
          window.scrollBy({ top: sourceRect(input, offset).top - 130 });
        }}>{title}</button>)}</div>
    {!items.length && <div id="empty">小标题会出现在这里</div>}
  </>;
}