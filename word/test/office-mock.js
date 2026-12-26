// A small Word behind Office.js, for src/office.js: a line of characters, equations, field marks, bookmarks and paragraph
// marks.  As in Word, what was asked for is there only after sync(), and inserted markup ends with a paragraph mark.
import { parse, serialize, elems, child, find, attr, textOf, encode } from '../src/xml.js';
import { FlatPackage, flatDocument } from '../src/docx.js';

const flatBody = (xml) => child(find(parse(xml).root, 'w:document')[0], 'w:body');
const visible = (t) => t.k === 'c' || t.k === 'eq';

/** Block markup -> tokens.  pkg: where the files of its objects are */
function read(blocks, pkg) {
  const out = [];
  blocks.forEach((b) => {
    if (b.name === 'w:tbl') {
      out.push({ k: 'open', xml: serialize({ ...b, kids: b.kids.filter((k) => k.name !== 'w:tr') }) });
      find(b, 'w:tc').forEach((c) => { read(elems(c), pkg).forEach((t) => out.push(t.k === 'p' ? { ...t, cell: true } : t)); });
      out.push({ k: 'close' });
      return;
    }
    if (b.name !== 'w:p') return;
    elems(b).forEach((r) => {
      if (r.name === 'w:pPr') return;
      const t = r.name === 'w:r' && child(r, 'w:t');
      if (t) [...textOf(t)].forEach((c) => out.push({ k: 'c', c, result: false }));
      else if (/^m:oMath/.test(r.name) || find(r, 'w:object').length) {
        const files = pkg && [find(r, 'o:OLEObject')[0], find(r, 'v:imagedata')[0]].map((e) => e && pkg.bytes(pkg.target('word/document.xml', attr(e, 'r:id'))));
        out.push({ k: 'eq', xml: serialize(r), files: files && files[0] ? files : null });
      }
      else if (r.name !== 'w:proofErr') out.push({ k: 'x', xml: serialize(r) });
    });
    const ppr = child(b, 'w:pPr');
    out.push({ k: 'p', ppr: ppr ? serialize(ppr) : '' });
  });
  return out;
}

/** -> the document, with the files of its objects */
function pack(tokens) {
  const objects = [];
  const body = write(tokens.map((t) => {
    if (!t.files) return t;
    objects.push({ ole: t.files[0], wmf: t.files[1] });
    const n = objects.length;
    return { ...t, xml: t.xml.replace(/(<v:imagedata[^>]*r:id=")[^"]*/, '$1rIdImg' + n).replace(/(<o:OLEObject[^>]*r:id=")[^"]*/, '$1rIdOle' + n) };
  }));
  return flatDocument(body || '<w:p/>', objects);
}

function write(tokens) {
  let out = '', p = '', ppr = null;
  const end = () => { out += '<w:p>' + (ppr || '') + p + '</w:p>'; p = ''; };
  let cells = 0;
  tokens.forEach((t) => {
    if (t.k === 'c') p += '<w:r><w:t xml:space="preserve">' + encode(t.c) + '</w:t></w:r>';
    else if (t.k === 'p') {
      ppr = t.ppr;
      if (t.cell) out += '<w:tc>';
      end();
      if (t.cell) { out += '</w:tc>'; cells++; }
    } else if (t.k === 'open') out += t.xml.replace(/<\/w:tbl>$|\/>$/, (m) => (m === '/>' ? '>' : '')) + '<w:tr>';
    else if (t.k === 'close') out += '</w:tr></w:tbl>';
    else p += t.xml;
  });
  if (p) { ppr = ''; end(); }
  // Runs of characters belong together, as Word writes them.
  return out.replace(/<\/w:t><\/w:r><w:r><w:t xml:space="preserve">/g, '');
}

export function fakeWord(body, options = {}) {
  const doc = { tokens: read(elems(parse('<b>' + body + '</b>').root)), sel: null, opened: null, ranges: new Set(), log: [] };
  const T = doc.tokens;
  let queue = [];
  const later = (f) => queue.push(f);
  const sync = async () => { const q = queue; queue = []; for (const f of q) f(); };
  const splice = (at, gone, news) => {
    T.splice(at, gone, ...news);
    doc.ranges.forEach((r) => ['a', 'b'].forEach((s) => {
      if (r[s] === at && !gone) return; // what comes in at an end stays outside
      if (r[s] >= at + gone) r[s] += news.length - gone;
      else if (r[s] > at) r[s] = at;
    }));
  };
  const paraStart = (i) => { while (i > 0 && !['p', 'open', 'close'].includes(T[i - 1].k)) i--; return i; };
  const paraEnd = (i) => { while (T[i] && T[i].k !== 'p') i++; return i; };
  const paragraphsIn = (a, b) => {
    const out = [];
    T.forEach((t, i) => { if (t.k === 'p') { const s = paraStart(i); if (i >= a && s <= Math.max(a, b - (b > a && s === b ? 1 : 0)) && !(s === b && b > a)) out.push([s, i]); } });
    return out;
  };
  const textIn = (a, b) => {
    let code = 0, s = '';
    for (let i = 0; i < b; i++) {
      const t = T[i];
      if (t.k === 'x' && /fldCharType="begin"/.test(t.xml)) code++;
      if (t.k === 'x' && /fldCharType="separate"/.test(t.xml)) code--;
      if (i >= a && !code) s += t.k === 'c' ? t.c : t.k === 'p' && i < b - 1 ? '\r' : '';
    }
    return s;
  };
  // Properties can be read only when loaded and after sync().
  const lazy = (o, name, get) => {
    let value, there = false;
    Object.defineProperty(o, name, { get() { if (!there) throw new Error(name + ' was not loaded'); return value; } });
    o.loaders[name] = () => later(() => { value = get(); there = true; });
  };
  const loadable = (o) => {
    o.loaders = {};
    o.load = (names) => names.split(',').forEach((n) => { const f = o.loaders[n.trim().split('/')[0]]; if (!f) throw new Error('cannot load ' + n); f(); });
    return o;
  };
  const list = (make) => { const o = loadable({}); lazy(o, 'items', make); return o; };
  const result = (get) => { const o = {}; let there = false, value; later(() => { value = get(); there = true; }); Object.defineProperty(o, 'value', { get() { if (!there) throw new Error('value before sync'); return value; } }); return o; };

  // A range whose place is worked out when the queue runs.
  function range(place, isNull) {
    const r = loadable({ a: 0, b: 0 }), o = r;
    doc.ranges.add(r);
    later(() => { const at = place(); if (at) [r.a, r.b] = at; else r.none = true; });
    lazy(o, 'text', () => textIn(r.a, r.b));
    lazy(o, 'isEmpty', () => !T.slice(r.a, r.b).some((t) => t.k !== 'x'));
    lazy(o, 'isNullObject', () => !!r.none);
    lazy(o, 'font', () => ({ size: options.size === undefined ? 11 : options.size }));
    o.getOoxml = () => result(() => {
      const ps = paragraphsIn(r.a, r.b);
      const inTable = T.slice(r.a, r.b).some((t) => t.k === 'open');
      return pack(inTable || ps.length > 1 ? T.slice(ps.length ? Math.min(r.a, ps[0][0]) : r.a, r.b) : T.slice(r.a, r.b));
    });
    o.getRange = (where) => range(() => (where === 'Start' ? [r.a, r.a] : where === 'End' ? [r.b, r.b] : [r.a, r.b]));
    o.expandTo = (other) => range(() => [Math.min(r.a, other.a), Math.max(r.b, other.b)]);
    o.intersectWithOrNullObject = (other) => range(() => { const a = Math.max(r.a, other.a), b = Math.min(r.b, other.b); return a <= b ? [a, b] : null; });
    o.select = (mode) => later(() => { doc.sel = mode === 'Start' ? [r.a, r.a] : mode === 'End' ? [r.b, r.b] : [r.a, r.b]; });
    o.delete = () => later(() => splice(r.a, r.b - r.a, []));
    o.search = (what) => list(() => {
      const hits = [];
      let code = 0;
      for (let i = r.a; i < r.b; i++) {
        if (/fldCharType="begin"/.test(T[i].xml || '')) code++;
        if (/fldCharType="separate"/.test(T[i].xml || '')) code--;
        if (!code && T[i].c === what) hits.push(i);
      }
      return hits.map((i) => range(() => [i, i + 1]));
    });
    o.insertOoxml = (xml, where) => {
      if (where !== 'Replace') throw new Error('only Replace');
      const made = range(() => {
        const news = read(elems(flatBody(xml)), new FlatPackage(xml));
        // A bookmark lives once in a document.
        news.forEach((n) => { const m = /<w:bookmarkStart[^>]*w:name="([^"]+)"/.exec(n.xml || ''); if (m) doc.names = (doc.names || []).concat(m[1]); });
        const at = r.a;
        if (news[news.length - 1].k === 'p' && T[r.b] && T[r.b].k === 'p' && options.neat) news.pop(); // Word sometimes leaves it out
        doc.log.push('insert');
        splice(at, r.b - r.a, news);
        const end = at + news.length;
        return [at, news[news.length - 1].k === 'p' ? end - 1 : end];
      });
      return made;
    };
    o.getBookmarks = () => result(() => T.slice(paraStart(r.a), paraEnd(r.b)).map((t) => (/<w:bookmarkStart[^>]*w:name="([^"]+)"/.exec(t.xml || '') || [])[1]).filter(Boolean));
    o.insertBookmark = (name) => later(() => { const id = 5000 + T.length; splice(r.a, 0, [{ k: 'x', xml: `<w:bookmarkStart w:id="${id}" w:name="${name}"/>` }, { k: 'x', xml: `<w:bookmarkEnd w:id="${id}"/>` }]); });
    Object.defineProperty(o, 'paragraphs', { get: () => {
      const l = list(() => paragraphsIn(r.a, r.b).map(([s, e]) => paragraph(() => [s, e])));
      l.getFirst = () => paragraph(() => paragraphsIn(r.a, r.b)[0]);
      l.getLast = () => paragraph(() => paragraphsIn(r.a, r.b).pop());
      return l;
    } });
    Object.defineProperty(o, 'parentBody', { get: () => bodyOf() });
    return o;
  }
  function paragraph(place) {
    const p = range(place), at = p.getRange;
    p.getRange = (where) => (where === 'Content' ? range(() => [p.a, p.b]) : where === 'Whole' ? range(() => [p.a, p.b + 1]) : at(where));
    p.getNextOrNullObject = () => paragraph(() => { const e = p.b + 1; return e < T.length && T[e] ? [T[e].k === 'open' || T[e].k === 'close' ? e + 1 : e, paraEnd(e)] : null; });
    p.insertParagraph = (text, where) => paragraph(() => { if (where !== 'After') throw new Error(where); splice(p.b + 1, 0, [{ k: 'p', ppr: '' }]); return [p.b + 1, p.b + 1]; });
    Object.defineProperty(p, 'alignment', { set: (v) => later(() => { T[p.b].ppr = '<w:pPr><w:jc w:val="center"/></w:pPr>'; doc.alignment = v; }) });
    return p;
  }
  const bodyOf = () => { const b = range(() => [0, T.length]); lazy(b, 'type', () => options.story || 'MainDoc'); return b; };
  const document = { getSelection: () => range(() => doc.sel || [0, 0]),
    deleteBookmark: (name) => later(() => {
      const i = T.findIndex((t) => (t.xml || '').includes(`w:name="${name}"`));
      if (i < 0) return;
      const id = /w:id="(\d+)"/.exec(T[i].xml)[1], j = T.findIndex((t) => /bookmarkEnd/.test(t.xml || '') && t.xml.includes(`w:id="${id}"`));
      splice(j, 1, []);
      splice(i, 1, []);
    }),
    getBookmarkRange: (name) => range(() => { const i = T.findIndex((t) => (t.xml || '').includes(`w:name="${name}"`)); return i < 0 ? null : [i, i]; }) };
  Object.defineProperty(document, 'body', { get: bodyOf });
  const context = { sync, document, trackedObjects: { add() {}, remove() {} }, application: { createDocument: (data) => ({ open: () => later(() => { doc.opened = data; }) }) } };
  document.context = context;
  doc.Word = { run: async (a, b) => { const out = await (b || a)(context); await sync(); return out; } };
  doc.Office = { onReady: () => Promise.resolve({ host: 'Word', platform: 'Mac' }),
    actions: { made: {}, associate(name, f) { this.made[name] = f; } }, addin: { showAsTaskpane: () => { doc.shown = true; return Promise.resolve(); } },
    context: { ui: { openBrowserWindow: (url) => { doc.browser = url; } }, requirements: { isSetSupported: (set, v) => +v.split('.')[1] <= (options.api || 9) },
      document: { getFileAsync: (type, o, f) => f({ status: 'succeeded', value: { sliceCount: 2, closeAsync() { doc.closed = true; }, getSliceAsync: (i, g) => g({ status: 'succeeded', value: { data: (doc.file || [1, 2, 3, 4]).slice(...(i ? [2] : [0, 2])) } }) } }) } } };
  /** What a reader sees: equations as ∎, tables between ▦ and ▪, paragraph marks as ¶. */
  doc.shownText = () => {
    let code = 0, s = '';
    T.forEach((t) => {
      if (/fldCharType="begin"/.test(t.xml || '')) code++;
      if (/fldCharType="separate"/.test(t.xml || '')) code--;
      if (!code) s += { c: t.c, eq: '∎', p: '¶', open: '▦', close: '▪', x: '' }[t.k];
    });
    return s;
  };
  /** Cursor or selection by its place in shownText(). */
  doc.select = (from, to = from) => {
    const at = (n) => { let code = 0, k = 0, i = 0; for (; i < T.length; i++) { const x = T[i].xml || ''; if (/"begin"/.test(x)) code++; if (/"separate"/.test(x)) code--; if (!code && T[i].k !== 'x') { if (k === n) return i; k++; } } return i; };
    doc.sel = [at(from), at(to)];
  };
  doc.cursor = () => { const mark = T.slice(0, doc.sel[0]).filter((t) => t.k !== 'x').length; return mark; };
  doc.xml = () => pack(T);
  return doc;
}
