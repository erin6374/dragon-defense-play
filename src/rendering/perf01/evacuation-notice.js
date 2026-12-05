const gradient = new URL('./evacuation-notice-gradient.png',import.meta.url);
const stretch = '100% 100%';

// Use the existing notice's geometry and DOM text. Rasterize the authored
// gradient once as an image so newly shown text reuses the same fill.
export function prepareEvacuationNotice() {
  const notice = globalThis.document?.getElementById('dd-evac-notice');
  if (!notice || typeof Image === 'undefined') return null;
  const style = notice.style;
  const originalImage = style.backgroundImage, originalSize = style.backgroundSize;
  const image = new Image();
  if (typeof image.decode !== 'function') return null;
  let appliedImage, disposed = false;
  image.src = gradient.href;
  const ready = image.decode().then(()=>{
    if (disposed) return;
    style.backgroundImage = 'url("'+gradient.href+'")';
    appliedImage = style.backgroundImage;
    style.backgroundSize = stretch;
  },()=>{});
  return {
    ready,
    dispose() {
      disposed = true;
      if (appliedImage && style.backgroundImage === appliedImage) {
        style.backgroundImage = originalImage;
        if (style.backgroundSize === stretch) style.backgroundSize = originalSize;
      }
    }
  };
}
