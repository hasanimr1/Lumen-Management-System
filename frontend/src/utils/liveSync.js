/**
 * Browser DOM event bus & live synchronization helper.
 * Uses CustomEvent, EventSource (SSE), BroadcastChannel, and Document visibility/focus
 * so every mounted component stays synchronized in-place without full page reloads.
 */

export const DATA_CHANGED_EVENT = 'lumen:data-changed';
const CHANNEL_NAME = 'lumen-academy-sync';

let initialized = false;
let lastRevisionSeen = null;
let sharedChannel = null;
let sharedEventSource = null;

function getEventTarget(target) {
  if (target) return target;
  if (typeof window !== 'undefined') return window;
  return null;
}

/**
 * Emit a standard DOM CustomEvent when academy data changes.
 * @param {Record<string, any>} [detail]
 * @param {{ broadcast?: boolean, target?: EventTarget | null }} [options]
 */
export function emitDataChanged(detail = {}, options = {}) {
  const { broadcast = true, target = null } = options;
  const evtTarget = getEventTarget(target);
  const payload = {
    timestamp: Date.now(),
    ...detail,
  };

  if (typeof payload.revision === 'number') {
    if (lastRevisionSeen !== null && payload.revision <= lastRevisionSeen && payload.source === 'sse') {
      return false;
    }
    lastRevisionSeen = Math.max(lastRevisionSeen ?? 0, payload.revision);
  }

  if (evtTarget && typeof CustomEvent !== 'undefined') {
    evtTarget.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: payload }));
  }

  if (broadcast && sharedChannel && payload.source !== 'broadcast') {
    try {
      sharedChannel.postMessage({ ...payload, source: 'broadcast' });
    } catch {
      // ignore closed channel
    }
  }

  return true;
}

/**
 * Subscribe a listener to DOM data-change events.
 * @param {(detail: Record<string, any>) => void} handler
 * @param {{ target?: EventTarget | null }} [options]
 */
export function subscribeDataChanged(handler, options = {}) {
  const { target = null } = options;
  const evtTarget = getEventTarget(target);
  if (!evtTarget || typeof handler !== 'function') {
    return () => {};
  }

  const listener = (event) => {
    handler(event?.detail || {});
  };

  evtTarget.addEventListener(DATA_CHANGED_EVENT, listener);
  return () => {
    evtTarget.removeEventListener(DATA_CHANGED_EVENT, listener);
  };
}

/**
 * Initialize singleton browser listeners:
 * 1. EventSource (/api/events) for live server/DB change notifications
 * 2. BroadcastChannel for instant multi-tab DOM syncing
 * 3. visibilitychange + focus listeners to refresh seamlessly when returning to the app
 */
export function initLiveSync(apiBase = '/api') {
  if (initialized || typeof window === 'undefined') {
    return () => {};
  }
  initialized = true;

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
      sharedChannel.onmessage = (msg) => {
        emitDataChanged(
          { ...(msg.data || {}), source: 'broadcast' },
          { broadcast: false }
        );
      };
    } catch {
      sharedChannel = null;
    }
  }

  if (typeof EventSource !== 'undefined') {
    try {
      sharedEventSource = new EventSource(`${apiBase}/events`);
      sharedEventSource.addEventListener('data-changed', (event) => {
        try {
          const parsed = JSON.parse(event.data || '{}');
          emitDataChanged({ ...parsed, source: 'sse' }, { broadcast: false });
        } catch {
          emitDataChanged({ source: 'sse' }, { broadcast: false });
        }
      });
    } catch {
      sharedEventSource = null;
    }
  }

  const onVisibilityOrFocus = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    emitDataChanged({ source: 'focus' }, { broadcast: false });
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
  }
  window.addEventListener('focus', onVisibilityOrFocus);

  return () => {
    initialized = false;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    }
    window.removeEventListener('focus', onVisibilityOrFocus);
    if (sharedEventSource) {
      sharedEventSource.close();
      sharedEventSource = null;
    }
    if (sharedChannel) {
      sharedChannel.close();
      sharedChannel = null;
    }
  };
}

export function resetLiveSyncStateForTests() {
  lastRevisionSeen = null;
}
