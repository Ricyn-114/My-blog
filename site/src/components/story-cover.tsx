"use client";

import Image from "next/image";

export function StoryCover({ cover }: { cover: string }) {
  const src = cover.startsWith("/media/") ? cover : `/local-preview/${cover}-960.webp`;
  return <div className="cover" aria-hidden="true">
    <div>
      <Image key={src} src={src} alt="" fill unoptimized loading="lazy"
        ref={image => {
          // Leave already-painted or cached covers alone during hydration.
          if (image && !image.complete) image.setAttribute("data-loading", "");
        }}
        onLoad={event => event.currentTarget.removeAttribute("data-loading")}
        onError={event => { event.currentTarget.hidden = true; }} />
    </div>
  </div>;
}
