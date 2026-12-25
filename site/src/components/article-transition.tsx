"use client";

import Link, { useLinkStatus } from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";

type Origin = { slug: string; rect: DOMRect; time: number };
let origin: Origin | undefined;

export function StoryTitle({ slug, children }: { slug: string; children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <h3 id={`story-${slug}`} aria-busy={pending || undefined}>{children}</h3>;
}

export function ArticleLink({ slug, className, children }: {
  slug: string; className: string; children: ReactNode;
}) {
  function rememberTitle() {
    origin = undefined;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const title = document.getElementById(`story-${slug}`);
    if (!title) return;
    const rect = title.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    origin = { slug, rect, time: performance.now() };
  }
  return <Link href={"/posts/" + slug} aria-labelledby={`story-${slug}`} className={className}
    onNavigate={rememberTitle}>{children}</Link>;
}

export function ArticleTitle({ slug, children }: { slug: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const from = origin;
    const title = heading.current;
    origin = undefined;
    if (!title || from?.slug !== slug || performance.now() - from.time > 1500 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Keep the direction of the clicked title, but stay inside the banner.
    // Use document coordinates before the router has reset the old scroll offset.
    const to = title.getBoundingClientRect();
    const dx = from.rect.left + from.rect.width / 2 - (to.left + to.width / 2 + scrollX);
    const dy = from.rect.top - (to.top + scrollY);
    const x = Math.max(-28, Math.min(28, dx * .09));
    const y = Math.max(-10, Math.min(16, dy * .08));
    title.animate([
      { transform: `translate(${x}px,${y}px) scale(.96)`, opacity: .22 },
      { transform: "none", opacity: 1 },
    ], { duration: 360, easing: "cubic-bezier(.2,.72,.2,1)" });
    title.nextElementSibling?.animate([{ opacity: 0 }, { opacity: 1 }],
      { delay: 85, duration: 240, fill: "backwards" });
  }, [slug]);
  return <h1 ref={heading}>{children}</h1>;
}
