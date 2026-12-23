const MAX_STACK_DEPTH = 50;

/**
 * Create a new LIFO navigation history stack seeded with an initial screen.
 */
export function createNavStack(initialPage = 'dashboard') {
  return [initialPage || 'dashboard'];
}

/**
 * Push a visited screen onto the navigation stack.
 * Ignores consecutive duplicate pushes of the already-active screen.
 */
export function pushPage(stack, nextPage) {
  const safeStack = Array.isArray(stack) && stack.length > 0 ? stack : createNavStack();
  if (!nextPage) return safeStack;
  const current = safeStack[safeStack.length - 1];
  if (current === nextPage) return safeStack;

  const next = [...safeStack, nextPage];
  if (next.length > MAX_STACK_DEPTH) {
    return next.slice(next.length - MAX_STACK_DEPTH);
  }
  return next;
}

/**
 * Pop the current screen off the stack to return to the last visited screen.
 * Keeps at least the root screen in the stack.
 */
export function popPage(stack) {
  const safeStack = Array.isArray(stack) && stack.length > 0 ? stack : createNavStack();
  if (safeStack.length <= 1) return safeStack;
  return safeStack.slice(0, -1);
}

/**
 * Return the currently active screen (top of stack).
 */
export function getCurrentPage(stack) {
  if (!Array.isArray(stack) || stack.length === 0) return 'dashboard';
  return stack[stack.length - 1];
}

/**
 * Return the last visited screen below the top of the stack, or null if at root.
 */
export function getPreviousPage(stack) {
  if (!Array.isArray(stack) || stack.length <= 1) return null;
  return stack[stack.length - 2];
}

/**
 * Whether a previous screen exists on the stack.
 */
export function canGoBack(stack) {
  return Array.isArray(stack) && stack.length > 1;
}
