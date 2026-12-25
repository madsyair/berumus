// Answers of the Word add-in's JavaScript.  node make_reference.mjs <sumber> <mathjax or -> <out.json>
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const [src, mj, out] = process.argv.slice(2), load = (f) => import(path.resolve(src, 'src', f));
const { fromLatex, toLatex, COMMANDS } = await load('latex.js');
const { fromMathml } = await load('mathml.js'), { toOmml, fromOmml, restyleOmml } = await load('omml.js');
const { fragment, serialize } = await load('xml.js'), { toAsciiMath } = await load('asciimath.js');
const { writeOle, parseOle, writeMtef } = await load('mtef.js'), { setStyle, hasStyle, dress } = await load('look.js');
const ref = JSON.parse(fs.readFileSync(path.resolve(src, 'test/ref.json')));
let list = ref.filter((r) => r[1] !== null).map((r) => r[0]).concat(fs.readFileSync(path.resolve(src, 'test/corpus.txt'), 'utf8').split('\n').filter(Boolean));
let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, base = list.slice(), any = () => base[rnd(base.length)];
for (let i = 0; i < 400; i++) { const a = any(), b = any(), c = any(); list.push([`\\frac{${a}}{${b}}`, `\\left(${a}+${b}\\right)^{${c}}`, `\\sqrt[3]{${a}}_{${b}}`, `\\begin{pmatrix}${a}&${b}\\\\${c}&1\\end{pmatrix}`, `\\overline{${a}}=${b}`, `\\sum_{${a}}^{${b}}${c}`, `{\\large ${a}}+\\mathbf{${b}}`, `\\begin{cases}${a}&x>0\\\\${b}&x\\le 0\\end{cases}`][i % 8]); }
list = list.concat(COMMANDS.map((c) => 'a\\' + c + ' b'));
let tex2mml = null;
if (mj !== '-') { const r = createRequire(import.meta.url); const m = await r(mj).init({ loader: { load: ['input/tex-full'] }, tex: { maxBuffer: 100000, packages: ['base', 'ams', 'boldsymbol', 'color', 'cancel', 'mhchem', 'textmacros', 'unicode', 'newcommand'] } }); tex2mml = (l) => m.tex2mml(l, { display: true }); }
const t = (f) => { try { return f(); } catch (e) { return { error: e.isEq ? e.key || e.message : 'crash ' + e.message }; } };
const rows = list.map((s) => { const r = { src: s }; const tree = r.tree = t(() => fromLatex(s)); if (tree.error) return r;
  r.latex = t(() => toLatex(tree)); r.ole = t(() => Buffer.from(writeOle(tree, true, 12)).toString('hex')); r.oleBack = t(() => parseOle(writeOle(tree, true, 12)));
  r.omml = t(() => toOmml(tree)); r.omml2 = t(() => toOmml(tree, { size: 14, color: 'FF0000', font: 'STIX Two Math' }));
  r.ommlBack = t(() => fromOmml(fragment(toOmml(tree)))); r.ascii = t(() => toAsciiMath(tree));
  r.restyled = t(() => { const f = fragment(toOmml(tree)); const x = restyleOmml(f, { size: 14, color: 'FF0000', font: 'STIX Two Math' }); return typeof x === 'string' ? x : serialize(x || f); });
  r.bold = t(() => setStyle(tree, 'b')); r.has = t(() => ['b', 'i', 'up', 'bb', 'cal'].map((k) => !!hasStyle(tree, k))); r.dress = t(() => dress(tree, { letters: 'up', sup: 0.6, sub: 0.8 }));
  if (tex2mml) { r.mml = t(() => tex2mml(r.latex)); if (typeof r.mml === 'string') r.mmlTree = t(() => fromMathml(r.mml)); }
  return r; });
fs.writeFileSync(out, JSON.stringify(rows)); console.log(rows.length);
