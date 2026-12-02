import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * The box width from which a table shows its secondary columns on their own. Below it (a 1024 or 1280 px window: at
 * 1280 the sidebar opens to its full width, so the page is barely wider), those columns fold into a caption under a
 * main one, so names, amounts and status always fit without scrolling sideways.
 */
export const WIDE = 1100;

/**
 * A ref for the box a table sits in, and whether that box is at least `min` px wide. It measures the box, not the
 * window, so it holds with the sidebar open or closed. The answer is applied on the next frame, so the table changing
 * shape never feeds back into the same resize notification.
 */
export function useWideBox<T extends HTMLElement = HTMLDivElement>(min = WIDE): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWide(node.clientWidth >= min);
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setWide(node.clientWidth >= min));
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [min]);
  return [ref, wide];
}
