import { useEffect, useRef } from "react";

// Measure content, not scroll progress: the browser handles the sticky movement.
export function useMobileCardStack(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const group = ref.current;
    if (
      !enabled ||
      !group ||
      typeof window.matchMedia !== "function" ||
      typeof ResizeObserver === "undefined"
    )
      return;

    const media = window.matchMedia(
      "(max-width: 740px) and (prefers-reduced-motion: no-preference)",
    );
    const slots = Array.from(group.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement,
    );
    const cards = slots.map((slot) => slot.firstElementChild as HTMLElement);
    let frame = 0;
    function clear() {
      cancelAnimationFrame(frame);
      delete group!.dataset.stackReady;
      group!.style.removeProperty("--stack-first-height");
      slots.forEach((slot) => {
        slot.style.removeProperty("--stack-offset");
        slot.style.removeProperty("--stack-layer");
        slot.style.removeProperty("--stack-extension");
      });
    }
    function measure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!media.matches) return;
        const boxes = cards.map((card) => card.getBoundingClientRect());
        const heights = boxes.map((box) => box.height);
        if (!heights.length || heights.some((height) => height <= 0)) return;
        const offsets: number[] = [];
        let offset = 0;
        cards.forEach((card, i) => {
          offsets.push(offset);
          const header = card.querySelector(".step-top");
          // Step cards expose only the icon/number strip; packages retain 40%.
          offset += header
            ? header.getBoundingClientRect().bottom - boxes[i].top + 8
            : heights[i] * 0.4;
        });
        const groupBox = group!.getBoundingClientRect();
        const starts = slots.map(
          (slot) => slot.getBoundingClientRect().top - groupBox.top,
        );
        const last = heights.length - 1;
        const exit = groupBox.height - offsets[last] - heights[last];
        group!.style.setProperty("--stack-first-height", `${heights[0]}px`);
        slots.forEach((slot, i) => {
          slot.style.setProperty(
            "--stack-offset",
            `${Math.round(offsets[i])}px`,
          );
          slot.style.setProperty("--stack-layer", String(i + 1));
          // Separate sticky boundaries preserve the peeks while the deck exits.
          slot.style.setProperty(
            "--stack-extension",
            `${Math.max(0, exit + offsets[i] - starts[i])}px`,
          );
        });
      });
    }
    const observer = new ResizeObserver(measure);
    function update() {
      observer.disconnect();
      clear();
      if (media.matches) {
        group!.dataset.stackReady = "true";
        observer.observe(group!);
        cards.forEach((card) => observer.observe(card));
        measure();
      }
    }
    media.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
      clear();
    };
  }, [enabled]);
  return ref;
}
