// Small XML reader and writer that keeps a document as it is, apart from what is changed.
// Element: { name, attrs: [[name, rawValue]], kids: [Element | string] }; strings are raw
// markup text (entities untouched, comments and CDATA included).

export function decode(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (m, cdata, e) => {
    if (cdata !== undefined) return cdata;
    if (!e) return '';
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] || m;
  });
}
export const encode = (s) => s.replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');

const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([^\s\/>]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/g;

/** -> { head: text before the root, root } */
export function parse(source) {
  const holder = { name: '', attrs: [], kids: [] }, stack = [holder];
  let head = '', pos = 0, m;
  const text = (s) => {
    if (!s) return;
    const top = stack[stack.length - 1];
    if (stack.length === 1) { if (!holder.kids.length) head += s; } else top.kids.push(s);
  };
  TAG.lastIndex = 0;
  while ((m = TAG.exec(source))) {
    text(source.slice(pos, m.index));
    pos = TAG.lastIndex;
    if (!m[2]) { text(m[0]); continue; }
    if (m[1]) {
      if (stack.length < 2 || stack.pop().name !== m[2]) throw new Error('XML: ' + m[0]);
      continue;
    }
    const attrs = [];
    m[3].replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, n, q, a, b) => {
      attrs.push([n, a === undefined ? b.replace(/"/g, '&quot;') : a]);
      return '';
    });
    const e = { name: m[2], attrs, kids: [] };
    stack[stack.length - 1].kids.push(e);
    if (!m[4]) stack.push(e);
  }
  if (stack.length !== 1 || !holder.kids.length) throw new Error('XML');
  return { head, root: holder.kids[0] };
}

export function serialize(e) {
  if (typeof e === 'string') return e;
  let s = '<' + e.name;
  e.attrs.forEach(([n, v]) => { s += ' ' + n + '="' + v + '"'; });
  return e.kids.length ? s + '>' + e.kids.map(serialize).join('') + '</' + e.name + '>' : s + '/>';
}

/** One element from markup; prefixes need no declaration. */
export const fragment = (s) => parse(s).root;
export const fragments = (s) => parse('<x>' + s + '</x>').root.kids;

export const attr = (e, name) => {
  const a = e.attrs.filter((x) => x[0] === name)[0];
  return a ? decode(a[1]) : null;
};
export const elems = (e) => e.kids.filter((k) => typeof k !== 'string');
export const child = (e, name) => elems(e).filter((k) => k.name === name)[0] || null;
export const textOf = (e) => (typeof e === 'string' ? decode(e) : e.kids.map(textOf).join(''));

/** Every element with one of the names, in document order. */
export function find(e, names, out) {
  const found = out || [], list = typeof names === 'string' ? [names] : names;
  elems(e).forEach((k) => {
    if (list.indexOf(k.name) >= 0) found.push(k);
    find(k, list, found);
  });
  return found;
}
