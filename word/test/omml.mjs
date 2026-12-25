import fs from 'fs';
import { fromLatex, toLatex } from '../src/core.js';
import { toOmml, fromOmml } from '../src/core.js';
import { fragment } from '../src/xml.js';
const ref = JSON.parse(fs.readFileSync(new URL('ref.json', import.meta.url)));
let bad = 0;
for (const [s, l] of ref) {
  if (l === null) continue;
  try { const x = toOmml(fromLatex(s)); const b = toLatex(fromOmml(fragment(x)));
    if (b !== l) { bad++; console.log(s.padEnd(40), '|', l, '|', b); } } catch (e) { bad++; console.log(s, e.stack); }
}
console.log(bad, 'of', ref.length);
