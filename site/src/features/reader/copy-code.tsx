"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function CopyCode({ source }: { source: string }) {
  const [label, setLabel] = useState("复制代码");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(source);
      setLabel("已复制");
    } catch {
      setLabel("请手动复制");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel("复制代码"), 2200);
  }

  return <button type="button" onClick={copy} aria-live="polite">
    {label === "已复制" ? <Check size={16} /> : <Copy size={15} />}
    {label}
  </button>;
}
