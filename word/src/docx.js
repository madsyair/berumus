// Equations inside Word documents.  Works on a .docx file (zip) and on the "flat" XML that
// Word hands to add-ins; nothing here needs Word itself.
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import { EqError } from './ast.js';
import { parse, serialize, fragment, fragments, attr, elems, child, find, textOf, encode } from './xml.js';
import { toOmml, fromOmml, restyleOmml, fromLatex, toLatex, parseOle, writeOle, dress, coloured, hasFont } from './core.js';
import { wrap, remark, MARKED, OWN_LINE } from './marks.js';
import { toBase64, fromBase64 } from './base64.js';
import { countNumbers, demand, readPoint } from './numbering.js';

const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  m: 'http://schemas.openxmlformats.org/officeDocument/2006/math',
  r: OFFICE_REL,
  v: 'urn:schemas-microsoft-com:vml',
  o: 'urn:schemas-microsoft-com:office:office',
};
export const SEQUENCE = 'Equation';

// ------------------------------------------------------------- packages

/** Parts of a document.  Names have no leading slash. */
class Package {
  constructor() {
    this.docs = {}; // parsed XML parts
    this.counter = 0;
  }

  xml(name) {
    if (!this.docs[name]) {
      const s = this.text(name);
      if (s === null) return null;
      this.docs[name] = parse(s);
    }
    return this.docs[name];
  }

  root(name) { const d = this.xml(name); return d && d.root; }

  relsName(part) { return part.replace(/([^/]+)$/, '_rels/$1.rels'); }

  /** Name of the part a relationship id points to, or null. */
  target(part, id) {
    const rels = this.root(this.relsName(part));
    const rel = rels && elems(rels).filter((r) => attr(r, 'Id') === id)[0];
    if (!rel || attr(rel, 'TargetMode') === 'External') return null;
    const t = attr(rel, 'Target');
    if (t[0] === '/') return t.slice(1);
    const path = part.split('/').slice(0, -1);
    t.split('/').forEach((p) => { if (p === '..') path.pop(); else if (p !== '.') path.push(p); });
    return path.join('/');
  }

  /** The parts that hold text. */
  stories() {
    return this.names().filter((n) =>
      /^word\/(document\d*|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(n));
  }
}

const LARGEST = 256 << 20; // bytes of all parts together, unpacked

export class ZipPackage extends Package {
  constructor(data, largest = LARGEST) {
    super();
    const names = [];
    let total = 0;
    try {
      this.files = unzipSync(data, { filter: (f) => {
        names.push([f.name, f.originalSize]);
        return (total += Math.max(f.size, f.originalSize)) <= largest;
      } });
    } catch (e) {
      throw new EqError('err.notdocx');
    }
    if (total > largest) throw new EqError('err.bigdocx');
    if (names.some(([name, size]) => (this.files[name] || '').length !== size)) throw new EqError('err.notdocx');
    if (!this.files['[Content_Types].xml'] || !this.stories().length) throw new EqError('err.notdocx');
  }

  names() { return Object.keys(this.files); }

  text(name) { return this.files[name] ? strFromU8(this.files[name]).replace(/^\ufeff/, '') : null; }

  bytes(name) { return this.files[name] || null; }

  add(part, folder, base, ext, type, data, relType) {
    let name;
    do { name = 'word/' + folder + '/' + base + (++this.counter) + '.' + ext; } while (this.files[name]);
    this.files[name] = data;
    const types = this.root('[Content_Types].xml');
    if (!elems(types).some((t) => t.name === 'Default' && attr(t, 'Extension').toLowerCase() === ext)) {
      types.kids.unshift(fragment('<Default Extension="' + ext + '" ContentType="' + type + '"/>'));
    }
    const rels = this.relsName(part);
    if (!this.xml(rels)) {
      this.docs[rels] = parse('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Relationships xmlns="' + PKG_REL + '"></Relationships>');
    }
    const root = this.root(rels), used = {};
    elems(root).forEach((r) => { used[attr(r, 'Id')] = true; });
    let id;
    do { id = 'rIdEq' + (++this.counter); } while (used[id]);
    root.kids.push(fragment('<Relationship Id="' + id + '" Type="' + OFFICE_REL + '/' + relType +
      '" Target="' + name.slice(5) + '"/>'));
    return id;
  }

  /** Drop relationships (and their files) that a part no longer uses. */
  prune(part, ids) {
    const rels = this.root(this.relsName(part));
    if (!rels || !ids.length) return;
    const xml = serialize(this.root(part));
    ids.forEach((id) => {
      if (xml.indexOf('"' + id + '"') >= 0) return;
      const file = this.target(part, id);
      rels.kids = rels.kids.filter((r) => typeof r === 'string' || attr(r, 'Id') !== id);
      const shared = !file || this.names().some((n) => /\.rels$/.test(n) && elems(this.root(n)).some((r) =>
        attr(r, 'Target').split('/').pop() === file.split('/').pop()));
      if (!shared) {
        delete this.files[file];
        const types = this.root('[Content_Types].xml');
        types.kids = types.kids.filter((t) => typeof t === 'string' || attr(t, 'PartName') !== '/' + file);
      }
    });
  }

  save() {
    Object.keys(this.docs).forEach((n) => {
      this.files[n] = strToU8(this.docs[n].head + serialize(this.docs[n].root));
    });
    // Word expects the content types first.
    const out = { '[Content_Types].xml': this.files['[Content_Types].xml'] };
    this.names().forEach((n) => { if (n.slice(-1) !== '/') out[n] = this.files[n]; });
    return zipSync(out, { level: 6 });
  }
}

/** The XML that Range.getOoxml() returns. */
export class FlatPackage extends Package {
  constructor(source) {
    super();
    this.parts = {};
    elems(parse(source.replace(/^\ufeff/, '')).root).forEach((p) => {
      this.parts[attr(p, 'pkg:name').replace(/^\//, '')] = p;
    });
  }

  names() { return Object.keys(this.parts); }

  text() { return null; }

  xml(name) {
    const data = this.parts[name] && child(this.parts[name], 'pkg:xmlData');
    return data ? { head: '', root: elems(data)[0] } : null;
  }

  bytes(name) {
    const data = this.parts[name] && child(this.parts[name], 'pkg:binaryData');
    return data ? fromBase64(textOf(data)) : null;
  }
}

/** Markup for Range.insertOoxml().  objects: [{ ole, wmf }] used by the body as rIdOle1, rIdImg1 ... */
export function flatDocument(body, objects) {
  const xmlns = Object.keys(NS).map((k) => ' xmlns:' + k + '="' + NS[k] + '"').join('');
  const part = (name, type, xml) => '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type + '"><pkg:xmlData>' + xml +
    '</pkg:xmlData></pkg:part>';
  const rel = (id, type, target) => '<Relationship Id="' + id + '" Type="' + OFFICE_REL + '/' + type + '" Target="' + target + '"/>';
  const bin = (name, type, data) => '<pkg:part pkg:name="' + name + '" pkg:contentType="' + type +
    '" pkg:compression="store"><pkg:binaryData>' + toBase64(data) + '</pkg:binaryData></pkg:part>';
  const relType = 'application/vnd.openxmlformats-package.relationships+xml';
  let rels = '', files = '';
  (objects || []).forEach((o, i) => {
    const n = i + 1;
    rels += rel('rIdOle' + n, 'oleObject', 'embeddings/oleObject' + n + '.bin') + rel('rIdImg' + n, 'image', 'media/image' + n + '.wmf');
    files += bin('/word/embeddings/oleObject' + n + '.bin', 'application/vnd.openxmlformats-officedocument.oleObject', o.ole) +
      bin('/word/media/image' + n + '.wmf', 'image/x-wmf', o.wmf);
  });
  return '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' +
    part('/_rels/.rels', relType, '<Relationships xmlns="' + PKG_REL + '">' + rel('rId1', 'officeDocument', 'word/document.xml') + '</Relationships>') +
    (rels ? part('/word/_rels/document.xml.rels', relType, '<Relationships xmlns="' + PKG_REL + '">' + rels + '</Relationships>') : '') +
    part('/word/document.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
      '<w:document' + xmlns + '><w:body>' + body + '</w:body></w:document>') + files + '</pkg:package>';
}

// ------------------------------------------------------------- finding things

/** Calls visit(element, parent, ancestors) for every element; visit may change parent.kids.  skip: a name to leave out. */
function walk(e, visit, above, skip) {
  const chain = (above || []).concat([e]);
  elems(e).forEach((k) => {
    if (k.name === skip) return;
    visit(k, e, chain);
    walk(k, visit, chain, skip);
  });
}
const COPY = 'mc:Fallback'; // Word keeps a text box twice, the second time for old versions

function replace(parent, old, news) {
  const i = parent.kids.indexOf(old);
  parent.kids.splice(i, 1, ...news);
}

/** OLE bytes of a MathType or Equation Editor object, else null. */
function objectBytes(pkg, part, object) {
  const ole = find(object, 'o:OLEObject')[0];
  if (!ole || !/^(Equation|MathType)/i.test(attr(ole, 'ProgID') || '')) return null;
  const file = pkg.target(part, attr(ole, 'r:id'));
  return (file && pkg.bytes(file)) || null;
}

const MADE_BY_LIBREOFFICE = /^mtmath:(?:\S* \S* ([0-9A-F]{6}))?[^\n]*\n([^]+)$/i;
const LARGEST_PICTURE = 8 << 20; // a picture of more bytes is no equation
const PICTURES = ['v:imagedata', 'a:blip', 'asvg:svgBlip'];
const pictureId = (e) => attr(e, 'r:id') || attr(e, 'r:embed');

/** Bytes of the equation that MathType and Berumus also keep inside the preview picture, else null.
 *  Word can lose the object and leave that picture, as after a recovery of the document. */
function keptInPicture(pkg, part, e) {
  for (const image of find(e, PICTURES)) {
    const file = pkg.target(part, pictureId(image));
    if (!file || !/\.(wmf|emf)$/i.test(file)) continue;
    const seen = pkg.equationPictures = pkg.equationPictures || new Map(); // many places can share one file
    if (!seen.has(file)) {
      const bytes = pkg.bytes(file);
      seen.set(file, bytes && bytes.length <= LARGEST_PICTURE && holds(bytes, 'AppsMFCC') ? bytes : null);
    }
    if (seen.get(file)) return seen.get(file);
  }
  return null;
}

function holds(bytes, word) {
  const codes = Array.from(word, (c) => c.charCodeAt(0));
  for (let i = bytes.indexOf(codes[0]); i >= 0; i = bytes.indexOf(codes[0], i + 1)) {
    if (codes.every((c, k) => bytes[i + k] === c)) return true;
  }
  return false;
}

/** LaTeX and colour that Berumus for LibreOffice writes in the alternative text of its pictures, else null. */
function keptInWords(e) {
  if (e.name !== 'w:drawing') return null;
  for (const x of find(e, ['wp:docPr', 'pic:cNvPr'])) {
    const m = MADE_BY_LIBREOFFICE.exec(attr(x, 'descr') || '');
    if (m) return { latex: m[2], color: m[1] };
  }
  return null;
}

/** Reads a MathType or Equation Editor object, or a picture that was left of an equation.
 *  -> null when e is neither, else a function that gives the tree or throws */
function equationIn(pkg, part, e) {
  const bytes = objectBytes(pkg, part, e) || keptInPicture(pkg, part, e);
  if (bytes) return () => parseOle(bytes);
  const kept = keptInWords(e);
  return kept && (() => coloured(fromLatex(kept.latex), { color: kept.color === '000000' ? null : kept.color }));
}

const FRAMES = ['w:txbxContent', 'v:group', 'wpg:wgp', 'wpc:wpc'];
/** An embedded object or one picture; not a text box or group, which hold more than an equation. */
export const isObject = (e) => e.name === 'w:object' ||
  (e.name === 'w:pict' || e.name === 'w:drawing') && !find(e, FRAMES).length && find(e, ['v:imagedata', 'a:blip']).length < 2;
const isEquationObject = (e) => isObject(e) && find(e, 'o:OLEObject').some((o) => /^(Equation|MathType)/i.test(attr(o, 'ProgID') || ''));
const LAYOUT = ['w:pPr', 'w:bookmarkStart', 'w:bookmarkEnd', 'w:proofErr', 'w:permStart', 'w:permEnd',
  'w:commentRangeStart', 'w:commentRangeEnd'];
const MARKS = ['w:bookmarkStart', 'w:commentRangeStart', 'w:commentRangeEnd', 'w:commentReference', 'w:footnoteReference', 'w:endnoteReference',
  'w:permStart', 'w:permEnd'];
/** Is something in this equation that a new one in its place would not have?  tracked: also changes to be reviewed */
export const hasMarks = (math, tracked) => find(math, tracked ? MARKS.concat('w:ins', 'w:del', 'w:moveFrom', 'w:moveTo') : MARKS)
  .some((e) => attr(e, 'w:name') !== '_GoBack');
const unmarked = (math) => { if (hasMarks(math, true)) throw new EqError('err.marks'); return math; };
const blank = (k) => k.name === 'w:r' && elems(k).every((x) => x.name === 'w:rPr' || x.name === 'w:lastRenderedPageBreak' ||
  (x.name === 'w:t' && !textOf(x).trim()));

/** The one thing in a paragraph besides white space, or null. */
function only(p) {
  const kids = elems(p).filter((k) => LAYOUT.indexOf(k.name) < 0 && !blank(k));
  return kids.length === 1 ? kids[0] : null;
}

/** The equation element when a paragraph holds just one: m:oMathPara, m:oMath or a run with an object. */
function displayEquation(pkg, part, p) {
  const k = only(p);
  if (!k) return null;
  if (k.name === 'm:oMathPara' || k.name === 'm:oMath') return k;
  if (k.name !== 'w:r') return null;
  const inner = elems(k).filter((x) => x.name !== 'w:rPr');
  return inner.length === 1 && isObject(inner[0]) && equationIn(pkg, part, inner[0]) ? k : null;
}

/** Fields in document order: { code, texts: result w:t elements, first, last (runs), bookmarks }.
 *  Bookmarks: { name, texts, start (the element) }. */
export function fields(root) {
  const out = [], open = [], marks = {};
  let run = null;
  walk(root, (e) => {
    if (e.name === 'w:r') run = e;
    if (e.name === 'w:bookmarkStart') {
      marks[attr(e, 'w:id')] = { name: attr(e, 'w:name'), from: out.length, texts: [], start: e };
    } else if (e.name === 'w:bookmarkEnd') {
      const b = marks[attr(e, 'w:id')];
      if (b) out.slice(b.from).forEach((f) => { if (f.done) f.bookmarks.push(b); });
      delete marks[attr(e, 'w:id')];
    } else if (e.name === 'w:fldSimple') {
      out.push({ code: attr(e, 'w:instr') || '', texts: find(e, 'w:t'), first: e, last: e, bookmarks: [], done: true });
    } else if (e.name === 'w:fldChar') {
      const type = attr(e, 'w:fldCharType');
      if (type === 'begin') {
        const f = { code: '', texts: [], bookmarks: [], codes: [], first: run, last: null, done: false, result: false };
        open.push(f);
        out.push(f);
      } else if (open.length && type === 'separate') open[open.length - 1].result = true;
      else if (open.length) {
        const f = open.pop();
        f.last = run;
        f.done = true;
      }
    } else if (e.name === 'w:instrText' && open.length) {
      const f = open[open.length - 1];
      f.code += textOf(e);
      f.codes.push(e);
    } else if (e.name === 'w:t') {
      open.forEach((f) => { if (f.result) f.texts.push(e); });
      Object.keys(marks).forEach((k) => marks[k].texts.push(e));
    }
  }, null, COPY);
  return out.filter((f) => f.done);
}

/** Headings, points where the numbers were set, and equation numbers (with their field), in order, for countNumbers. */
function numberEvents(pkg, root) {
  const styles = { Heading1: { heading: 1 }, Heading2: { heading: 2 } }, sheet = pkg.root('word/styles.xml');
  const list = (e) => { // numbered by a list?
    const ppr = e && child(e, 'w:pPr'), num = ppr && child(ppr, 'w:numPr'), id = num && child(num, 'w:numId');
    return id ? attr(id, 'w:val') : null;
  };
  if (sheet) {
    elems(sheet).forEach((s) => {
      const n = s.name === 'w:style' && child(s, 'w:name'), m = n && /^heading ([12])$/i.exec(attr(n, 'w:val'));
      if (m) styles[attr(s, 'w:styleId')] = { heading: +m[1], list: list(s) };
    });
  }
  const firsts = fields(root).filter(isNumber), counts = [0, 0, 0], out = [];
  walk(root, (e) => {
    if (e.name === 'w:p') {
      const ppr = child(e, 'w:pPr'), st = ppr && child(ppr, 'w:pStyle'), style = st && styles[attr(st, 'w:val')];
      if (!style || !textOf(e).trim()) return;
      const level = style.heading, id = list(e) === null ? style.list : list(e), kind = id && id !== '0' ? listKind(pkg, id, level) : 'none';
      const listed = kind !== 'none' && kind !== 'bullet';
      if (listed) {
        counts[level]++;
        if (level === 1) counts[2] = 0;
      }
      out.push({ heading: level, text: find(e, 'w:t').map(textOf).join(''), list: listed ? counts[level] : 0, letters: /Letter$/.test(kind) });
    } else if (e.name === 'w:bookmarkStart') {
      const point = readPoint(attr(e, 'w:name'));
      if (point) out.push(point);
    } else if (e.name === 'w:r' || e.name === 'w:fldSimple') {
      firsts.filter((f) => f.first === e).forEach((f) => out.push({ number: true, field: f, start: +(/\\r\s*(\d+)/i.exec(f.code) || [0, 0])[1] }));
    }
  }, null, COPY);
  return out;
}

/** How this list counts: 'decimal', 'upperLetter', 'bullet' ...; 'none' also where the number is not shown. */
function listKind(pkg, id, level) {
  const root = pkg.root('word/numbering.xml');
  const num = root && find(root, 'w:num').filter((n) => attr(n, 'w:numId') === id)[0], ref = num && child(num, 'w:abstractNumId');
  const list = ref && find(root, 'w:abstractNum').filter((n) => attr(n, 'w:abstractNumId') === attr(ref, 'w:val'))[0];
  const lvl = list && find(list, 'w:lvl').filter((l) => attr(l, 'w:ilvl') === '' + (level - 1))[0], kind = lvl && child(lvl, 'w:numFmt');
  const shown = lvl && child(lvl, 'w:lvlText');
  return !kind || (shown && !/%/.test(attr(shown, 'w:val') || '')) ? 'none' : attr(kind, 'w:val');
}

const isNumber = (f) => new RegExp('^\\s*SEQ\\s+"?' + SEQUENCE + '"?(\\s|$)', 'i').test(f.code) && !/\\c\b/i.test(f.code);
const joinText = (texts) => texts.map(textOf).join('');

// ------------------------------------------------------------- equations as elements

/** First equation in a piece of document -> { tree, kind: 'word' | 'mathtype', display } or null.
 *  display is known for Word equations only. */
export function firstEquation(pkg) {
  const part = 'word/document.xml', root = pkg.root(part);
  if (!root) return null;
  let found = null;
  const sizeOf = sizes(pkg);
  walk(root, (e, parent, chain) => {
    if (found) return;
    if (e.name === 'm:oMath') found = { tree: fromOmml(e, textSize(sizeOf, e, parent, chain.filter((c) => c.name === 'w:p').pop())), kind: 'word', display: parent.name === 'm:oMathPara' };
    else if (isObject(e)) {
      const read = equationIn(pkg, part, e);
      if (read) found = { tree: read(), kind: 'mathtype' };
    }
  });
  return found;
}

/** Bytes of the first picture a browser can show, or null. */
export function firstPicture(pkg) {
  const part = 'word/document.xml', root = pkg.root(part);
  let bytes = null;
  if (root) {
    find(root, ['a:blip', 'v:imagedata']).forEach((e) => {
      const file = !bytes && pkg.target(part, attr(e, 'r:embed') || attr(e, 'r:id'));
      if (file && /\.(png|jpe?g|gif|bmp|webp)$/i.test(file)) bytes = pkg.bytes(file);
    });
  }
  return bytes;
}

const SHAPETYPE = '<v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" ' +
  'path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas>' +
  ['if lineDrawn pixelLineWidth 0', 'sum @0 1 0', 'sum 0 0 @1', 'prod @2 1 2', 'prod @3 21600 pixelWidth',
    'prod @3 21600 pixelHeight', 'sum @0 0 1', 'prod @6 1 2', 'prod @7 21600 pixelWidth', 'sum @8 21600 0',
    'prod @7 21600 pixelHeight', 'sum @10 21600 0'].map((f) => '<v:f eqn="' + f + '"/>').join('') +
  '</v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>' +
  '<o:lock v:ext="edit" aspectratio="t"/></v:shapetype>';

/** Run holding a MathType object.  pic: { width, height, descent } in points. */
export function objectRun(pic, ole, img, n) {
  const lower = Math.round(pic.descent * 2), shape = '_x0000_i' + (5000 + n);
  return '<w:r><w:rPr>' + (lower ? '<w:position w:val="' + -lower + '"/>' : '') + '</w:rPr><w:object w:dxaOrig="' +
    Math.round(pic.width * 20) + '" w:dyaOrig="' + Math.round(pic.height * 20) + '">' + SHAPETYPE + '<v:shape id="' + shape +
    '" type="#_x0000_t75" style="width:' + pic.width.toFixed(2) + 'pt;height:' + pic.height.toFixed(2) + 'pt" o:ole="">' +
    '<v:imagedata r:id="' + img + '" o:title=""/></v:shape><o:OLEObject Type="Embed" ProgID="Equation.DSMT4" ShapeID="' + shape +
    '" DrawAspect="Content" ObjectID="_' + (1400000000 + n) + '" r:id="' + ole + '"/></w:object></w:r>';
}

const NONE = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) =>
  '<w:' + s + ' w:val="none" w:sz="0" w:space="0" w:color="auto"/>').join('');

/** Numbered layout: equation in the middle, number at a margin.
 *  A table lets Word draw the equation at full display size. */
export function numberedTable(equation, number, left, width) {
  const w = width || 9026, side = Math.round(w / 10), mid = w - 2 * side;
  const cell = (pct, jc, body) => '<w:tc><w:tcPr><w:tcW w:w="' + pct + '" w:type="pct"/><w:vAlign w:val="center"/></w:tcPr>' +
    '<w:p><w:pPr><w:spacing w:before="60" w:after="60"/><w:ind w:left="0" w:right="0" w:firstLine="0"/><w:jc w:val="' + jc + '"/></w:pPr>' + body + '</w:p></w:tc>';
  return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + NONE + '</w:tblBorders><w:tblLayout w:type="fixed"/>' +
    '<w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="' + side +
    '"/><w:gridCol w:w="' + mid + '"/><w:gridCol w:w="' + side + '"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>' +
    cell(500, 'left', left ? number : '') + cell(4000, 'center', equation) + cell(500, 'right', left ? '' : number) + '</w:tr></w:tbl>';
}

const run = (body) => '<w:r>' + body + '</w:r>';
const text = (s) => (s ? run('<w:t xml:space="preserve">' + encode(s) + '</w:t>') : '');
const field = (code, result) => run('<w:fldChar w:fldCharType="begin"/>') + run('<w:instrText xml:space="preserve"> ' + encode(code) +
  ' </w:instrText>') + run('<w:fldChar w:fldCharType="separate"/>') + run('<w:t>' + encode('' + result) + '</w:t>') +
  run('<w:fldChar w:fldCharType="end"/>');

/** Number formats.  brackets: '()', '[]' or ''; by: 0 through the text, 1 by chapter, 2 by section; separator: '.' or '-'. */
export const PLAIN = { left: false, brackets: '()', by: 0, separator: '.' };
/** The chapter is plain text and the count starts again with \r: Word's own fields for it fail for chapters
 *  without a number, in roman numerals, or set by hand.  Berumus keeps both up to date. */
export const numberCode = (at) => 'SEQ ' + SEQUENCE + ' \\* ARABIC' + (at.start || at.restart ? ' \\r ' + (at.start || 1) : '');

/** "(3)" or "(2.3)" with a bookmark around the number, so that it can be referred to. */
export function numberMarkup(at, bookmark, id, format) {
  const { brackets } = format || PLAIN;
  return text(brackets[0]) + '<w:bookmarkStart w:id="' + id + '" w:name="' + bookmark + '"/>' + text(at.prefix) +
    field(numberCode(at), at.n) + '<w:bookmarkEnd w:id="' + id + '"/>' + text(brackets[1]);
}
export const referenceMarkup = (label, bookmark, format) => {
  const { brackets } = format || PLAIN;
  return text(brackets[0]) + field('REF ' + bookmark + ' \\h', label) + text(brackets[1]);
};
/** A name that can stand in a field as it is; Word allows no other names. */
const isName = (s) => /^[^\s\x00-\x1f!-\/:-@[-^`{-~]+$/.test(s);
export const newBookmark = () => 'Eq_' + Math.floor(Math.random() * 0x7FFFFFFF).toString(36);
const newId = () => 100000 + Math.floor(Math.random() * 1000000000);

/** Number for an equation that comes after everything in pkg. */
export function nextNumber(pkg, format) {
  const root = pkg.root('word/document.xml'), { by, separator } = format || PLAIN;
  return countNumbers((root ? numberEvents(pkg, root) : []).concat([{ number: true }]), by, separator).numbers.pop();
}

const latexIn = (pkg, part, box) => {
  const math = find(box, 'm:oMath')[0], obj = math ? null : find(box, ['w:object', 'w:pict', 'w:drawing'])[0];
  try {
    const read = obj && equationIn(pkg, part, obj);
    return math ? toLatex(fromOmml(math)) : read ? toLatex(read()) : '';
  } catch (e) { return ''; }
};

/** Equations in the text: [{ latex, kind, nth (among those of its kind), number, bookmark }]; number is '' without one. */
export function listEquations(pkg) {
  const part = 'word/document.xml', root = pkg.root(part);
  if (!root) return [];
  const list = fields(root).filter(isNumber), out = [];
  const count = { word: 0, mathtype: 0 };
  let paragraph = -1;
  walk(root, (e, parent, chain) => {
    if (chain.some((c) => c.name === 'w:txbxContent')) return; // Word does not count these
    if (e.name === 'w:p') paragraph++;
    const kind = e.name === 'm:oMath' ? 'word' : isEquationObject(e) ? 'mathtype' : null;
    if (!kind) return;
    const nth = count[kind]++; // as Word counts them, also the damaged ones
    if (kind === 'mathtype' && !equationIn(pkg, part, e)) return;
    const box = chain.filter((c) => c.name === 'w:tr').pop();
    const p = chain.filter((c) => c.name === 'w:p').pop();
    // The number stands in the same paragraph, or in the same row of a numbered layout.
    const f = [p, box].map((b) => b && list.filter((x) => find(b, ['w:r', 'w:fldSimple']).indexOf(x.first) >= 0)[0]).filter(Boolean)[0];
    const marks = f ? f.bookmarks.filter((b) => b.name !== '_GoBack') : [];
    // Rather one with the number alone than one around a sentence.
    const mark = marks.filter((b) => /^((\d+|[A-Z])[.-]){0,2}\d+$/.test(joinText(b.texts))).pop() || marks.pop();
    out.push({ latex: latexIn(pkg, part, { name: '', attrs: [], kids: [e] }), kind, nth, paragraph,
      number: f ? (mark && joinText(mark.texts)) || joinText(f.texts) : '', bookmark: mark && isName(mark.name) ? mark.name : null });
  });
  return out;
}

// ------------------------------------------------------------- font sizes

/** Size of the words next to an equation: the nearest run beside it, otherwise the paragraph's style. */
function textSize(sizeOf, e, parent, p) {
  const at = parent.kids.indexOf(e), runs = parent.kids.map((k, i) => [k, Math.abs(i - at)])
    .filter(([k]) => k.name === 'w:r').sort((a, b) => a[1] - b[1]);
  return sizeOf(runs.length ? child(runs[0][0], 'w:rPr') : null, p);
}

/** Size in points of the text in a run or paragraph. */
function sizes(pkg) {
  const root = pkg.root('word/styles.xml'), styles = {};
  let normal = null, base = 10;
  const sz = (rpr) => { const s = rpr && child(rpr, 'w:sz'); return s ? parseInt(attr(s, 'w:val'), 10) / 2 : null; };
  if (root) {
    elems(root).forEach((s) => {
      if (s.name === 'w:style') {
        styles[attr(s, 'w:styleId')] = s;
        if (attr(s, 'w:default') === '1' && attr(s, 'w:type') === 'paragraph') normal = s;
      } else if (s.name === 'w:docDefaults') base = sz(find(s, 'w:rPr')[0]) || base;
    });
  }
  const ofStyle = (s) => {
    for (let i = 0; s && i < 20; i++) {
      const v = sz(child(s, 'w:rPr'));
      if (v) return v;
      const up = child(s, 'w:basedOn');
      s = up ? styles[attr(up, 'w:val')] : null;
    }
    return null;
  };
  return (rpr, p) => {
    const ppr = p && child(p, 'w:pPr'), ps = ppr && child(ppr, 'w:pStyle'), rs = rpr && child(rpr, 'w:rStyle');
    return sz(rpr) || (rs && ofStyle(styles[attr(rs, 'w:val')])) ||
      ofStyle((ps && styles[attr(ps, 'w:val')]) || normal) || base;
  };
}

/** Look of a new equation: the chosen one, with the size of the text it replaces. */
const lookOf = (rpr, look) => {
  const s = rpr && child(rpr, 'w:sz');
  return Object.assign({}, look, s && !(look && look.size) ? { size: parseInt(attr(s, 'w:val'), 10) / 2 } : {});
};

// ------------------------------------------------------------- whole documents

/** Split the run around one of its kids: [before, after], either may be null. */
function splitRun(r, kid) {
  const i = r.kids.indexOf(kid), rpr = child(r, 'w:rPr');
  const make = (kids) => (kids.some((k) => typeof k !== 'string' && k.name !== 'w:rPr')
    ? { name: r.name, attrs: r.attrs, kids: (rpr && kids[0] !== rpr ? [rpr] : []).concat(kids) } : null);
  return [make(r.kids.slice(0, i)), make(r.kids.slice(i + 1))];
}

/** Ids of the files behind an object or picture. */
const used = (e) => find(e, ['o:OLEObject'].concat(PICTURES)).map(pictureId);

const newResult = () => ({ done: 0, failed: [] });
const fail = (result, what, e) => {
  if (!e.isEq && !/^XML/.test(e.message)) throw e;
  result.failed.push({ what, error: e });
};

function setJustify(p, value) {
  let ppr = child(p, 'w:pPr');
  if (!ppr) {
    ppr = fragment('<w:pPr/>');
    p.kids.unshift(ppr);
  }
  ppr.kids = ppr.kids.filter((k) => typeof k === 'string' || k.name !== 'w:jc');
  const after = ['w:textDirection', 'w:textAlignment', 'w:textboxTightWrap', 'w:outlineLvl', 'w:divId', 'w:cnfStyle',
    'w:rPr', 'w:sectPr', 'w:pPrChange'];
  let i = ppr.kids.findIndex((k) => after.indexOf(k.name) >= 0);
  if (i < 0) i = ppr.kids.length;
  ppr.kids.splice(i, 0, fragment('<w:jc w:val="' + value + '"/>'));
}

function declare(pkg, part) {
  const { root } = pkg.xml(part);
  Object.keys(NS).forEach((k) => {
    if (!root.attrs.some((a) => a[0] === 'xmlns:' + k)) root.attrs.push(['xmlns:' + k, NS[k]]);
  });
}

/** MathType and Equation Editor objects -> Word equations. */
export function mathtypeToWord(pkg, look) {
  const result = newResult();
  pkg.stories().forEach((part) => {
    const jobs = [], root = pkg.root(part);
    walk(root, (e, parent, chain) => {
      if (isObject(e) && parent.name === 'w:r') jobs.push([e, parent, chain]);
    });
    const ids = [];
    jobs.forEach(([obj, r, chain]) => {
      let markup;
      try {
        const read = equationIn(pkg, part, obj);
        if (!read) return;
        markup = toOmml(read(), lookOf(child(r, 'w:rPr'), look));
      } catch (e) {
        fail(result, 'MathType', e);
        return;
      }
      // The run may have been split already by an earlier object in it.
      const holder = chain[chain.indexOf(r) - 1];
      const now = elems(holder).filter((k) => k.kids.indexOf(obj) >= 0)[0];
      const alone = holder.name === 'w:p' && displayEquation(pkg, part, holder) === now;
      const [before, after] = splitRun(now, obj);
      const math = fragment(alone ? '<m:oMathPara>' + markup + '</m:oMathPara>' : markup);
      ids.push(...used(obj));
      replace(holder, now, [before, math, after].filter(Boolean));
      result.done++;
    });
    if (jobs.length) declare(pkg, part);
    pkg.prune(part, ids);
  });
  return result;
}

/** Word equations -> MathType objects.  picture(tree, size, inline, look) -> { wmf, width, height, descent } */
export function wordToMathtype(pkg, picture, look) {
  const result = newResult(), sizeOf = sizes(pkg);
  let n = 0;
  pkg.stories().forEach((part) => {
    const jobs = [];
    walk(pkg.root(part), (e, parent, chain) => {
      if (e.name === 'm:oMathPara' || (e.name === 'm:oMath' && parent.name !== 'm:oMathPara')) jobs.push([e, parent, chain]);
    });
    jobs.forEach(([e, parent, chain]) => {
      const p = chain.filter((c) => c.name === 'w:p').pop(), display = e.name === 'm:oMathPara';
      const runs = [];
      try {
        (display ? elems(e).filter((k) => k.name === 'm:oMath') : [e]).forEach((math) => {
          const own = find(math, 'w:sz').map((x) => parseInt(attr(x, 'w:val'), 10) / 2), text = textSize(sizeOf, e, parent, p);
          const size = own.length && own.indexOf(text) < 0 ? own[0] : text, tree = fromOmml(unmarked(math), size);
          if (!tree.items.length) return;
          runs.push([picture(tree, size, !display, look), writeOle(tree, !display, size)]);
        });
      } catch (err) {
        fail(result, textOf(e).slice(0, 40), err);
        return;
      }
      const news = [];
      runs.forEach(([pic, ole], i) => {
        if (i) news.push(fragment(run('<w:br/>')));
        news.push(fragment(objectRun(pic,
          pkg.add(part, 'embeddings', 'oleObjectEq', 'bin', 'application/vnd.openxmlformats-officedocument.oleObject', ole, 'oleObject'),
          pkg.add(part, 'media', 'imageEq', 'wmf', 'image/x-wmf', pic.wmf, 'image'), ++n)));
        result.done++;
      });
      if (display && p && !find(p, 'w:t').some((t) => textOf(t).trim())) {
        const jc = find(e, 'm:jc')[0], v = jc ? attr(jc, 'm:val') : '';
        setJustify(p, v === 'left' || v === 'right' ? v : 'center');
      }
      replace(parent, e, news);
    });
    if (jobs.length) declare(pkg, part);
  });
  return result;
}

/** Word's typographic characters -> what TeX expects. */
export const cleanLatex = (s) => s.replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u2010-\u2014]/g, '-').replace(/\u00a0/g, ' ');

/** $...$, $$...$$, \(...\), \[...\] in the text -> Word equations, or with picture (see wordToMathtype) equation objects. */
export function latexToWord(pkg, look, picture) {
  const result = newResult(), sizeOf = sizes(pkg);
  pkg.stories().forEach((part) => {
    find(pkg.root(part), 'w:p').forEach((p) => markedFormulas(p, result, (latex, rpr, alone) => {
      const tree = dress(fromLatex(cleanLatex(latex)), look), style = lookOf(rpr, look);
      if (!style.size && JSON.stringify(tree).indexOf('"t":"Size"') >= 0) style.size = sizeOf(rpr, p); // parts are sized in points
      const display = alone && OWN_LINE.test(latex);
      if (picture) {
        const size = style.size || sizeOf(rpr, p), shown = coloured(tree, style), pic = picture(shown, size, !display, look || {});
        if (display) setJustify(p, 'center');
        return fragment(objectRun(pic,
          pkg.add(part, 'embeddings', 'oleObjectEq', 'bin', 'application/vnd.openxmlformats-officedocument.oleObject', writeOle(shown, !display, size), 'oleObject'),
          pkg.add(part, 'media', 'imageEq', 'wmf', 'image/x-wmf', pic.wmf, 'image'), newId()));
      }
      const markup = toOmml(tree, style);
      return fragment(display ? '<m:oMathPara>' + markup + '</m:oMathPara>' : markup);
    }));
    if (result.done) declare(pkg, part);
  });
  return result;
}

/** Change how LaTeX is marked in the text, for example $...$ -> [tex]...[/tex]. */
export function changeMarks(pkg, marks) {
  const result = newResult();
  pkg.stories().forEach((part) => find(pkg.root(part), 'w:p').forEach((p) => markedFormulas(p, result, (latex, rpr) => {
    const { text: s, done } = remark(latex, marks);
    return done ? { name: 'w:r', attrs: [], kids: (rpr ? [rpr] : []).concat(fragment('<w:t xml:space="preserve">' + encode(s) + '</w:t>')) } : null;
  })));
  return result;
}

/** Replace the LaTeX formulas of a paragraph.  make(source, w:rPr, alone) -> element, or null to leave it. */
function markedFormulas(p, result, make) {
  // Characters of the paragraph, each with the place it comes from.
  const units = [];
  let s = '';
  p.kids.forEach((k) => {
    if (typeof k === 'string') return;
    if (k.name === 'w:r') {
      elems(k).forEach((x) => {
        if (x.name === 'w:rPr') return;
        const chars = x.name === 'w:t' ? textOf(x) : { 'w:tab': '\t', 'w:br': '\n', 'w:noBreakHyphen': '-' }[x.name] || '\uFFFC';
        for (let i = 0; i < chars.length; i++) units.push({ run: k, item: x, i });
        s += chars;
      });
    } else if (LAYOUT.indexOf(k.name) < 0) {
      units.push({ run: k, item: k, i: 0 });
      s += '\uFFFC';
    }
  });
  if (!/\$|\\[[(]|\[\/(la)?tex\]/i.test(s)) return;
  const spots = [];
  let m;
  const marked = new RegExp(MARKED.source, MARKED.flags); // own position: make() may use MARKED too
  while ((m = marked.exec(s))) {
    if (m[0].indexOf('\uFFFC') >= 0) continue;
    try {
      const made = make(m[0], child(units[m.index].run, 'w:rPr'), s.trim() === m[0].trim());
      if (!made) continue;
      spots.push([m.index, m.index + m[0].length, made]);
      result.done++;
    } catch (e) { fail(result, m[0], e); }
  }
  if (!spots.length) return;
  const kids = [];
  let u = 0, spot = 0;
  p.kids.forEach((k) => {
    if (typeof k === 'string') return;
    if (k.name !== 'w:r') {
      if (LAYOUT.indexOf(k.name) < 0) u++;
      kids.push(k);
      return;
    }
    const rpr = child(k, 'w:rPr');
    let piece = [];
    const flush = () => {
      if (piece.length) kids.push({ name: 'w:r', attrs: k.attrs, kids: (rpr ? [rpr] : []).concat(piece) });
      piece = [];
    };
    elems(k).forEach((x) => {
      if (x === rpr) return;
      let keep = '';
      const word = () => {
        if (keep) piece.push(fragment('<w:t xml:space="preserve">' + encode(keep) + '</w:t>'));
        keep = '';
      };
      const chars = x.name === 'w:t' ? textOf(x) : null;
      for (let i = 0; i < (chars === null ? 1 : chars.length); i++, u++) {
        while (spot < spots.length && u >= spots[spot][1]) spot++;
        if (spot < spots.length && u >= spots[spot][0]) {
          if (u === spots[spot][0]) {
            word();
            flush();
            kids.push(spots[spot][2]);
          }
        } else if (chars === null) piece.push(x);
        else keep += chars[i];
      }
      word();
    });
    flush();
  });
  p.kids = kids;
}

/** Word equations and MathType objects -> LaTeX text.  only: 'word' or 'mathtype' for just one of them. */
export function equationsToLatex(pkg, marks, only) {
  const result = newResult(), sizeOf = sizes(pkg);
  pkg.stories().forEach((part) => {
    const jobs = [], ids = [];
    walk(pkg.root(part), (e, parent, chain) => {
      const word = e.name === 'm:oMathPara' || (e.name === 'm:oMath' && parent.name !== 'm:oMathPara');
      if (only !== 'mathtype' && word || only !== 'word' && isObject(e) && parent.name === 'w:r') jobs.push([e, parent, chain]);
    });
    jobs.forEach(([e, parent, chain]) => {
      try {
        if (isObject(e)) {
          const read = equationIn(pkg, part, e);
          if (!read) return;
          const latex = toLatex(read()), p = chain.filter((c) => c.name === 'w:p').pop();
          const alone = p && displayEquation(pkg, part, p) === parent;
          ids.push(...used(e));
          replace(parent, e, fragments('<w:t xml:space="preserve">' + encode(wrap(latex, marks, alone)) + '</w:t>'));
          const rpr = child(parent, 'w:rPr'); // the text goes back onto the base line
          if (rpr) rpr.kids = rpr.kids.filter((k) => k.name !== 'w:position');
        } else {
          const display = e.name === 'm:oMathPara';
          const list = display ? elems(e).filter((k) => k.name === 'm:oMath') : [e];
          const size = textSize(sizeOf, e, parent, chain.filter((c) => c.name === 'w:p').pop());
          const s = list.map((x) => toLatex(fromOmml(unmarked(x), size))).filter(Boolean)
            .map((x) => wrap(x, marks, display)).join(' ');
          replace(parent, e, s ? [fragment(text(s))] : []);
        }
        result.done++;
      } catch (err) { fail(result, isObject(e) ? 'MathType' : textOf(e).slice(0, 40), err); }
    });
    pkg.prune(part, ids);
  });
  return result;
}

const FIRST = ['w:pStyle', 'w:keepNext', 'w:keepLines', 'w:pageBreakBefore'];

/** Number every equation that stands on its own line; bring numbers and references up to date. */
export function numberAll(pkg, format) {
  format = format || PLAIN;
  const result = newResult(), part = 'word/document.xml', root = pkg.root(part);
  demand(numberEvents(pkg, root), format);
  const body = child(root, 'w:body');
  const sect = find(body, 'w:sectPr').pop();
  let width = null;
  if (sect) {
    const size = child(sect, 'w:pgSz'), mar = child(sect, 'w:pgMar'), cols = child(sect, 'w:cols');
    const n = cols ? parseInt(attr(cols, 'w:num') || '1', 10) : 1;
    if (size && mar) {
      width = attr(size, 'w:w') - attr(mar, 'w:left') - attr(mar, 'w:right');
      if (n > 1) width = Math.floor((width - (n - 1) * (attr(cols, 'w:space') || 720)) / n);
    }
  }
  let id = newId();
  const place = (parent) => elems(parent).forEach((p) => {
    if (p.name === 'w:sdt' || p.name === 'w:sdtContent') { place(p); return; }
    if (p.name !== 'w:p') return; // equations inside tables keep their layout
    const eq = displayEquation(pkg, part, p);
    if (!eq) return;
    const markup = serialize(eq.name === 'm:oMath' ? { name: 'm:oMathPara', attrs: [], kids: [eq] } : eq);
    const table = fragment(numberedTable('', numberMarkup({ prefix: '', n: 0 }, newBookmark(), id++, format), format.left, width > 0 ? width : null));
    // What marks the paragraph or a place in it goes along, and its properties apart from its place on the line.
    const cell = find(table, 'w:p')[1], layout = child(cell, 'w:pPr');
    p.kids.forEach((k) => {
      if (k === eq) cell.kids.push(fragment(markup));
      else if (LAYOUT.indexOf(k.name) > 0 && k.name !== 'w:proofErr') cell.kids.push(k);
    });
    const ppr = child(p, 'w:pPr'), last = ppr && child(ppr, 'w:sectPr');
    const next = elems(parent)[elems(parent).indexOf(p) + 1];
    const news = [table];
    // A section break, the end of the text and a following table each need a paragraph.
    if (last) news.push({ name: 'w:p', attrs: [], kids: [{ name: 'w:pPr', attrs: [], kids: [last] }] });
    else if (!next || next.name !== 'w:p') news.push(fragment('<w:p/>'));
    if (ppr) layout.kids = elems(ppr).filter((k) => FIRST.indexOf(k.name) >= 0).concat(layout.kids, elems(ppr).filter((k) => k.name === 'w:rPr'));
    replace(parent, p, news);
    result.done++;
  });
  place(body);
  declare(pkg, part);
  refresh(pkg, root, format)();
  return result;
}

/** Take "2." or "2.3." away from the words just before a field.  -> what was there */
function cutPrefix(parent, first, only) {
  const before = parent.kids.slice(0, parent.kids.indexOf(first)).filter((k) => k.name === 'w:r').pop();
  const t = before && elems(before).pop(), m = t && t.name === 'w:t' && /(^|[([{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$/.exec(textOf(t));
  if (!m || (only && m[2] !== only)) return '';
  t.kids = [encode(textOf(t).slice(0, -m[2].length))];
  return m[2];
}

/** Where the number of the chapter begins that Word's own captions have before a number, as { STYLEREF 1 \\s }. - or the number itself. */
function chapterStart(parent, f) {
  const { kids } = parent, all = /\\s\b/i.test(f.code) ? fields(parent).filter((x) => /^\s*STYLEREF\s/i.test(x.code)) : [];
  let start = f.first;
  for (;;) {
    const before = kids.slice(0, kids.indexOf(start)).filter((k) => typeof k !== 'string' && LAYOUT.indexOf(k.name) < 0), sign = before.pop(), last = before.pop();
    const chapter = sign && last && sign.name === 'w:r' && /^\s*[.:\u2013\u2014-]\s*$/.test(find(sign, 'w:t').map(textOf).join('')) &&
      elems(sign).every((x) => x.name === 'w:rPr' || x.name === 'w:t') && all.filter((x) => x.last === last && kids.indexOf(x.first) >= 0)[0];
    if (!chapter) return start;
    start = chapter.first;
  }
}

/** The bookmark that belongs to a number: nothing but the number of the chapter stands before the field in it.
 *  One that a user put around more, such as a sentence, is not ours to change. */
function ownMark(parent, f) {
  return f.bookmarks.filter((b) => {
    const from = parent.kids.indexOf(b.start);
    if (from < 0 || !/^Eq_/.test(b.name)) return false;
    // Up to 1.5.1 the chapter was a field of its own.
    const between = parent.kids.slice(from + 1, parent.kids.indexOf(chapterStart(parent, f))).filter((k) => typeof k !== 'string' && LAYOUT.indexOf(k.name) < 0);
    const inside = { name: '', attrs: [], kids: between };
    return /^\s*((\d{1,6}|[A-Z])[.-]){0,2}\s*$/.test(find(inside, 'w:t').map(textOf).join('')) &&
      between.every((k) => k.name === 'w:r' && elems(k).every((x) => x.name === 'w:rPr' || x.name === 'w:t'));
  })[0];
}

/** References that say "above" or the number of the paragraph, not that of the equation. */
const ELSEWHERE = /\\[pnrw]\b/i;

/** Count the numbers again in this format, or take those that are given, and update what refers to them; add missing bookmarks.
 *  -> to be called at the end: gives the second copies of text boxes the same numbers */
function refresh(pkg, root, format, wanted) {
  const set = (f, v) => f.texts.forEach((t, i) => { t.kids = i ? [] : [encode('' + v)]; });
  const parents = [];
  walk(root, (e, parent) => { if (e.name === 'w:r' || e.name === 'w:fldSimple') parents.push([e, parent]); });
  const parentOf = (e) => parents.filter((x) => x[0] === e)[0][1];
  const events = numberEvents(pkg, root), numbers = wanted || countNumbers(events, format.by, format.separator).numbers, label = {}, old = {};
  const copied = [];
  walk(root, (e) => {
    const boxes = e.name === 'mc:AlternateContent' ? elems(e).map((k) => find(k, 'w:txbxContent')[0]).filter(Boolean) : [];
    if (boxes.length === 2 && serialize(boxes[0]) === serialize(boxes[1])) copied.push(boxes);
  });
  let id = newId();
  events.filter((e) => e.number).forEach(({ field: f }, i) => {
    const at = numbers[i], a = parentOf(f.first), own = ownMark(a, f);
    set(f, at.n);
    if (f.codes) f.codes.forEach((c, k) => { c.kids = k ? [] : [encode(' ' + numberCode(at) + ' ')]; });
    else f.first.attrs.filter((x) => x[0] === 'w:instr').forEach((x) => { x[1] = numberCode(at); });
    let from = a.kids.indexOf(f.first);
    if (own) {
      // Only the number of the chapter stands between the start of the bookmark and the field.
      // Other bookmarks and comments that begin or end there stay.
      const start = a.kids.indexOf(own.start) + 1, there = a.kids.slice(start, from), stay = (k) => LAYOUT.indexOf(k.name) >= 0;
      const first = there.findIndex((k) => typeof k !== 'string' && !stay(k));
      a.kids.splice(start, there.length, ...there.filter(stay));
      from = start + (first < 0 ? there : there.slice(0, first)).filter(stay).length;
    } else if (a === parentOf(f.last)) {
      const start = a.kids.indexOf(chapterStart(a, f));
      a.kids.splice(start, from - start, ...a.kids.slice(start, from).filter((k) => LAYOUT.indexOf(k.name) >= 0));
      const typed = cutPrefix(a, f.first); // as LibreOffice writes it: outside the bookmark, also where it is referred to
      if (typed) f.bookmarks.forEach((b) => { old[b.name] = typed; });
      from = a.kids.indexOf(f.first);
      const name = newBookmark();
      a.kids.splice(from, 0, fragment('<w:bookmarkStart w:id="' + id + '" w:name="' + name + '"/>'));
      a.kids.splice(a.kids.indexOf(f.last) + 1, 0, fragment('<w:bookmarkEnd w:id="' + id++ + '"/>'));
      from++;
    }
    if (at.prefix) a.kids.splice(from, 0, fragment(text(at.prefix)));
  });
  const all = fields(root);
  all.filter(isNumber).forEach((f) => f.bookmarks.forEach((b) => { label[b.name] = joinText(b.texts); }));
  all.forEach((f) => {
    const m = /^\s*REF\s+"?([^\s"]+)/i.exec(f.code);
    if (!m || !label[m[1]] || ELSEWHERE.test(f.code)) return;
    set(f, label[m[1]]);
    if (old[m[1]]) cutPrefix(parentOf(f.first), f.first, old[m[1]]);
  });
  return () => copied.forEach(([from, to]) => { to.kids = fragments(from.kids.map(serialize).join('')); });
}

/** Same font, size and colour for every equation.  MathType objects take the size only. */
export function formatAll(pkg, look, picture) {
  return remakeObjects(pkg, look, picture, false);
}

/** Pictures that were left of equations -> equation objects again. */
export function restorePictures(pkg, picture) {
  return remakeObjects(pkg, {}, picture, true);
}

/** lost: only the pictures without an object, else every equation. */
function remakeObjects(pkg, look, picture, lost) {
  const result = newResult(), sizeOf = sizes(pkg);
  let n = 50000;
  pkg.stories().forEach((part) => {
    const jobs = [], ids = [];
    walk(pkg.root(part), (e, parent, chain) => {
      if (lost) {
        if (isObject(e) && parent.name === 'w:r' && !objectBytes(pkg, part, e)) jobs.push([e, parent, chain]);
      } else if (e.name === 'm:oMath') {
        if (look.letters || look.sup || look.sub) {
          if (hasMarks(e, true)) { fail(result, textOf(e).slice(0, 40), new EqError('err.marks')); return; }
          const old = find(e, 'w:rPr').filter((x) => child(x, 'w:sz') || child(x, 'w:color'))[0];
          const p = chain.filter((c) => c.name === 'w:p').pop();
          const made = toOmml(dress(fromOmml(e, look.size || textSize(sizeOf, e, parent, p)), look), Object.assign(lookOf(old, look), { size: look.size || sizeOf(old, p) }));
          e.kids = fragment(made).kids;
        } else restyleOmml(e, look);
        result.done++;
      } else if (isObject(e) && (look.size || look.letters || look.sup || look.sub || look.color || hasFont(look.font)) && parent.name === 'w:r') jobs.push([e, parent, chain]);
    });
    jobs.forEach(([obj, r, chain]) => {
      try {
        const read = equationIn(pkg, part, obj);
        if (!read) return;
        const tree = coloured(dress(read(), look), look, true), p = chain.filter((c) => c.name === 'w:p').pop();
        const inline = !(p && displayEquation(pkg, part, p) === r), size = look.size || sizeOf(child(r, 'w:rPr'), p), pic = picture(tree, size, inline, look);
        const made = fragment(objectRun(pic,
          pkg.add(part, 'embeddings', 'oleObjectEq', 'bin', 'application/vnd.openxmlformats-officedocument.oleObject', writeOle(tree, inline, size), 'oleObject'),
          pkg.add(part, 'media', 'imageEq', 'wmf', 'image/x-wmf', pic.wmf, 'image'), ++n));
        ids.push(...used(obj));
        const rpr = child(r, 'w:rPr'), lower = child(made, 'w:rPr');
        replace(r, obj, [child(made, 'w:object')]);
        if (rpr) rpr.kids = rpr.kids.filter((k) => k.name !== 'w:position');
        if (!rpr) r.kids.unshift(lower);
        else {
          const after = ['w:sz', 'w:szCs', 'w:highlight', 'w:u', 'w:effect', 'w:bdr', 'w:shd', 'w:fitText', 'w:vertAlign', 'w:rtl', 'w:cs', 'w:em', 'w:lang'];
          const i = rpr.kids.findIndex((k) => after.indexOf(k.name) >= 0);
          rpr.kids.splice(i < 0 ? rpr.kids.length : i, 0, ...lower.kids);
        }
        result.done++;
      } catch (e) { fail(result, 'MathType', e); }
    });
    if (jobs.length) declare(pkg, part);
    pkg.prune(part, ids);
  });
  return result;
}

// ------------------------------------------------------------- numbers of an open document, for Word on the Mac

const OPENERS = '([{<', CLOSERS = ')]}>';

/** The text next to a field or bookmark: { run, text } of the last words before or the first behind, in the same paragraph. */
function beside(parent, e, step) {
  for (let i = parent.kids.indexOf(e) + step; parent.kids[i]; i += step) {
    const k = parent.kids[i];
    if (k.name === 'w:r') {
      const t = elems(k).filter((x) => x.name !== 'w:rPr'), x = step < 0 ? t[t.length - 1] : t[0];
      return x && x.name === 'w:t' && textOf(x) ? x : null;
    }
    if (typeof k !== 'string' && LAYOUT.indexOf(k.name) < 0) return null;
  }
  return null;
}

/** The brackets around the stretch from first to last: "()", "[]", or "" without a pair. */
function around(parent, first, last) {
  const a = beside(parent, first, -1), b = beside(parent, last, 1);
  const open = a ? textOf(a).slice(-1) : '', close = b ? textOf(b)[0] : '';
  return open && close && OPENERS.indexOf(open) >= 0 && OPENERS.indexOf(open) === CLOSERS.indexOf(close) ? open + close : '';
}

function bracket(parent, first, last, brackets) {
  const there = around(parent, first, last);
  if (there === brackets) return;
  if (there) {
    const a = beside(parent, first, -1), b = beside(parent, last, 1);
    a.kids = [encode(textOf(a).slice(0, -1))];
    b.kids = [encode(textOf(b).slice(1))];
  }
  if (!brackets) return;
  parent.kids.splice(parent.kids.indexOf(last) + 1, 0, fragment(text(brackets[1])));
  parent.kids.splice(parent.kids.indexOf(first), 0, fragment(text(brackets[0])));
}

/** Where a number stands: { parent, first, last }, with its bookmark when it has one. */
function stretch(root, f) {
  let parent = null;
  walk(root, (e, p) => { if (e === f.first) parent = p; });
  const own = ownMark(parent, f);
  const end = own && parent.kids.filter((k) => k.name === 'w:bookmarkEnd' && attr(k, 'w:id') === attr(own.start, 'w:id'))[0];
  return end ? { parent, first: own.start, last: end } : { parent, first: chapterStart(parent, f), last: f.last };
}

/** What counts in the open document, as the add-in in Word for Windows tells it (addin/WordDocument.cs). */
export function textEvents(pkg) {
  const root = pkg.root('word/document.xml');
  const heads = [], out = numberEvents(pkg, root);
  walk(root, (e) => { if (e.name === 'w:p') find(e, 'w:bookmarkStart').forEach((b) => { if (readPoint(attr(b, 'w:name'))) heads.push([attr(b, 'w:name'), find(e, 'w:t').map(textOf).join('')]); }); });
  return out.map((e) => {
    if (e.set) {
      const [name, words] = heads.shift();
      return { name, text: words.trim() };
    }
    if (!e.number) return e;
    const { parent, first, last } = stretch(root, e.field);
    let prefix = '';
    if (first !== e.field.first) {
      const kids = parent.kids.slice(parent.kids.indexOf(first), parent.kids.indexOf(e.field.first));
      prefix = kids.map((k) => find({ name: '', attrs: [], kids: [k] }, 'w:t').map(textOf).join('')).join('').trim();
    } else {
      const t = beside(parent, first, -1), m = t && /(?:^|[([{<\s])((?:(?:\d{1,3}|[A-Z])[.-]){1,2})$/.exec(textOf(t));
      if (m) {
        const cut = textOf(t).slice(0, -m[1].length).slice(-1), b = beside(parent, last, 1), close = b ? textOf(b)[0] : '';
        return { number: true, prefix: m[1], start: e.start, brackets: cut && close && OPENERS.indexOf(cut) >= 0 && OPENERS.indexOf(cut) === CLOSERS.indexOf(close) ? cut + close : '' };
      }
    }
    return { number: true, prefix, start: e.start, brackets: around(parent, first, last) };
  });
}

/** Give the numbers of an open document their new form.  wanted: [{ prefix, code }] as from numbering.js.
 *  -> the paragraphs to be replaced: [{ nth (among all paragraphs outside text boxes), text (as it was), xml (of the paragraph) }], or null when
 *  the document holds another count of numbers */
export function renumberText(pkg, wanted, brackets) {
  const root = pkg.root('word/document.xml'), before = [], events = textEvents(pkg).filter((e) => e.number);
  if (events.length !== wanted.length) return null;
  if (!events.length) return [];
  walk(root, (e, parent, chain) => {
    if (e.name === 'w:p' && !chain.some((c) => c.name === 'w:txbxContent')) before.push({ e, xml: serialize(e), text: find(e, 'w:t').map(textOf).join('') });
  });
  let n = 0;
  const finish = refresh(pkg, root, null, wanted.map(({ prefix, code }) => {
    const start = +(/\\r\s*(\d+)/.exec(code) || [0, 0])[1];
    n = start || n + 1;
    return { prefix, start, n };
  }));
  const old = events[0].brackets, all = fields(root);
  all.filter(isNumber).forEach((f) => { const s = stretch(root, f); bracket(s.parent, s.first, s.last, brackets); });
  // References had the brackets of the numbers; where the user took them away they stay away.
  if (old !== brackets) {
    all.filter((f) => /^\s*REF\s+"?Eq_/i.test(f.code) && !ELSEWHERE.test(f.code)).forEach((f) => {
      const s = stretch(root, { first: f.first, last: f.last, bookmarks: [] });
      if (around(s.parent, s.first, s.last) === old) bracket(s.parent, s.first, s.last, brackets);
    });
  }
  finish();
  return before.map(({ e, xml, text: words }, nth) => ({ nth, text: words, xml: serialize(e), same: serialize(e) === xml })).filter((p) => !p.same);
}

/** Attributes that point out of a paragraph, by the name of their element. */
function references(p) {
  const found = {};
  walk(p, (e) => e.attrs.forEach((a) => {
    if (/^r:/.test(a[0]) || (a[0] === 'w:id' && /^w:(footnoteReference|endnoteReference|comment)/.test(e.name))) (found[e.name] = found[e.name] || []).push(a);
  }));
  return found;
}

/** The words of the paragraph in a package, as renumberText gives them. */
export const wordsOf = (source) => find(find(new FlatPackage(source).root('word/document.xml'), 'w:p')[0], 'w:t').map(textOf).join('');

/** The XML of a paragraph with other content, and everything that content needs. */
export function swapParagraph(source, paragraph) {
  const { root } = parse(source.replace(/^\ufeff/, ''));
  const part = elems(root).filter((p) => attr(p, 'pkg:name') === '/word/document.xml')[0];
  const body = child(elems(child(part, 'pkg:xmlData'))[0], 'w:body'), old = find(body, 'w:p')[0], news = fragment(paragraph);
  // Its own ids for pictures, notes, comments and whatever else is kept elsewhere are those of this package, not of the whole document.
  const from = references(old), to = references(news);
  Object.keys(to).concat(Object.keys(from)).forEach((name) => {
    const there = from[name] || [], here = to[name] || [];
    if (there.length === here.length) here.forEach((a, i) => { a[1] = there[i][1]; });
    else if (!/^w:commentRange/.test(name)) throw new EqError('err.changed'); // a comment may begin or end in another paragraph
  });
  const layout = child(old, 'w:pPr');
  news.kids = (layout ? [layout] : []).concat(news.kids.filter((k) => k.name !== 'w:pPr'));
  body.kids = [news];
  return serialize(root);
}

/** Document XML with nothing but its nth equation of a kind, for telling which one it is. */
export function singleEquation(source, kind, nth) {
  const { root } = parse(source.replace(/^\ufeff/, '')), part = elems(root).filter((p) => attr(p, 'pkg:name') === '/word/document.xml')[0];
  const body = child(elems(child(part, 'pkg:xmlData'))[0], 'w:body'), found = [];
  walk(body, (e, parent, chain) => {
    if (!chain.some((c) => c.name === 'w:txbxContent') && (kind === 'word' ? e.name === 'm:oMath' : isEquationObject(e))) found.push(e);
  });
  const e = found[nth];
  body.kids = e ? [{ name: 'w:p', attrs: [], kids: [e.name === 'm:oMath' ? e : { name: 'w:r', attrs: [], kids: [e] }] }] : [];
  return serialize(root);
}

/** Every equation tree in the document, in order. */
export function allEquations(pkg) {
  const out = [];
  pkg.stories().forEach((part) => walk(pkg.root(part), (e) => {
    try {
      if (e.name === 'm:oMath') out.push(fromOmml(e));
      else if (isObject(e)) {
        const read = equationIn(pkg, part, e);
        if (read) out.push(read());
      }
    } catch (err) { if (!err.isEq) throw err; }
  }));
  return out;
}
