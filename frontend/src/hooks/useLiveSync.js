import { useEffect, useRef } from 'react';
import { subscribeDataChanged } from '../utils/liveSync';

/**
 * Automatically invokes callback (debounced in micro-batches) whenever
 * DOM data-change events fire from local mutations, SSE pushes, or tab focus.
 */
export function useLiveSync(callback, { enabled = true, delayMs = 80 } = {}) {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!enabled) return undefined;
    let timer = null;

    const unsubscribe = subscribeDataChanged((detail) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        cbRef.current?.(detail);
      }, delayMs);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [enabled, delayMs]);
}
