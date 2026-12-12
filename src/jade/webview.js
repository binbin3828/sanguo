// Some in-app browsers ship an older JS engine than the device's Chrome.
// Install only absent methods, before evaluating any game or renderer module.
if (!Object.hasOwn) {
  Object.defineProperty(Object, 'hasOwn', {
    configurable: true, writable: true,
    value(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  });
}
for (const prototype of [Array.prototype, String.prototype]) {
  if (!prototype.at) Object.defineProperty(prototype, 'at', {
    configurable: true, writable: true,
    value(index) {
      const i = Math.trunc(index) || 0;
      const pos = i < 0 ? this.length + i : i;
      return pos < 0 || pos >= this.length ? undefined : this[pos];
    }
  });
}

// Older embedded browsers can still follow orientation and viewport changes.
export function observeSize(target, onResize) {
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(onResize);
    observer.observe(target);
    return observer;
  }
  window.addEventListener('resize', onResize);
  return { disconnect: () => window.removeEventListener('resize', onResize) };
}
