// The bundled renderer keeps the web and offline Android builds in sync.
let pending;
export function loadPixi() {
  if (window.PIXI) return Promise.resolve(window.PIXI);
  return pending ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../assets/jade/vendor/pixi.min.js', import.meta.url).href;
    script.onload = () => resolve(window.PIXI);
    script.onerror = () => {
      pending = null;
      script.remove();
      reject(new Error('战图引擎暂时无法载入'));
    };
    document.head.append(script);
  });
}
