import { useCallback, useEffect, useState } from 'react';

export type ElementSize = { width: number; height: number };

/**
 * Content-box size of an element. Attach `ref` to the element; the size is
 * 0×0 until it mounts.
 */
export function useElementSize<T extends Element>(): ElementSize & {
  ref: (node: T | null) => void;
} {
  const [node, setNode] = useState<T | null>(null);
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 });

  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height }
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  const ref = useCallback((next: T | null) => setNode(next), []);
  return { ref, ...size };
}
