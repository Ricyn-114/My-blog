import { useEffect, useRef } from "react";
import styles from "./pointer-effects.module.css";

export function PointerEffects() {
  const trail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = trail.current!;
    const motion = matchMedia("(min-width:761px) and (hover:hover) and (pointer:fine) and (forced-colors:none) and (prefers-reduced-motion:no-preference)");
    const fade = layer.animate([{ opacity: .56 }, { opacity: 0 }], { duration: 115, easing: "ease-out" });
    let previous: PointerEvent | null = null;
    function clear() {
      previous = null;
      fade.cancel();
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || event.buttons ||
        (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable],[draggable=true],:disabled,[aria-disabled=true]"))) {
        clear();
        return;
      }
      const from = previous;
      previous = event;
      if (!from) return;

      const { clientX: x, clientY: y } = event;
      const dx = from.clientX - x;
      const dy = from.clientY - y;
      const elapsed = event.timeStamp - from.timeStamp;
      const distance = Math.hypot(dx, dy);
      // Ignore jumps after a pause and small corrections while aiming at a link.
      if (elapsed > 80 || distance < 2) return;
      const speed = distance / Math.max(elapsed, 4);
      if (speed <= .5) {
        fade.cancel();
        return;
      }
      const length = Math.min(1, speed / 1.6);
      layer.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(dy, dx)}rad) scaleX(${length})`;
      fade.currentTime = 0;
      if (fade.playState !== "running") fade.play();
    }

    function sync() {
      clear();
      if (motion.matches) window.addEventListener("pointermove", move, { passive: true });
      else window.removeEventListener("pointermove", move);
    }

    document.body.classList.add(styles.desktop);
    sync();
    motion.addEventListener("change", sync);
    window.addEventListener("blur", clear);
    window.addEventListener("pointerdown", clear, true);
    document.addEventListener("pointerleave", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      document.body.classList.remove(styles.desktop);
      clear();
      motion.removeEventListener("change", sync);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pointerdown", clear, true);
      document.removeEventListener("pointerleave", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, []);

  return <div className={styles.trail} ref={trail} aria-hidden="true" />;
}
