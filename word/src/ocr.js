// Formula from a picture: hands the picture to a worker (see ocr-worker.js).
import { EqError } from './ast.js';

let worker = null;

export const canRead = () => typeof window.WebAssembly === 'object' && typeof window.BigInt64Array === 'function';

/** Picture file -> { width, height, data }. */
function pixels(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob), img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), shrink = Math.min(1, 4000 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.max(1, Math.round(img.naturalWidth * shrink));
      c.height = Math.max(1, Math.round(img.naturalHeight * shrink));
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const { width, height, data } = g.getImageData(0, 0, c.width, c.height);
      resolve({ width, height, data });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new EqError('err.picture')); };
    img.src = url;
  });
}

/** -> readings as LaTeX, the surest first.  onStep('load' | 'read') tells how far it is. */
export function readPicture(blob, onStep) {
  if (!canRead()) return Promise.reject(new EqError('err.oldengine', window.location.origin));
  return pixels(blob).then((image) => new Promise((resolve, reject) => {
    if (!worker) worker = new Worker('lib/ocr/worker.js');
    const fail = (message) => {
      worker.terminate();
      worker = null;
      reject(message === 'missing' ? new EqError('err.noreader') : new Error(message));
    };
    worker.onerror = (e) => fail(e.message || 'worker');
    worker.onmessage = ({ data }) => {
      if (data.step) onStep(data.step);
      else if (data.error === 'blank') reject(new EqError('err.blank'));
      else if (data.error) fail(data.error);
      else if (!data.latex.length) reject(new EqError('err.blank'));
      else resolve(data.latex);
    };
    worker.postMessage(image, [image.data.buffer]);
  }));
}
