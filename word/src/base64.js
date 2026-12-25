// Bytes as base64 text.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function toBase64(d) {
  const out = [];
  for (let i = 0; i < d.length; i += 3) {
    const n = (d[i] << 16) | ((d[i + 1] || 0) << 8) | (d[i + 2] || 0);
    out.push(B64[n >> 18], B64[(n >> 12) & 63], i + 1 < d.length ? B64[(n >> 6) & 63] : '=',
      i + 2 < d.length ? B64[n & 63] : '=');
  }
  return out.join('');
}
export function fromBase64(s) {
  s = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let n = 0, bits = 0, k = 0;
  for (let i = 0; i < s.length; i++) {
    n = ((n << 6) | B64.indexOf(s[i])) & 0xFFFFFF;
    bits += 6;
    if (bits >= 8) { bits -= 8; out[k++] = (n >> bits) & 255; }
  }
  return out;
}
