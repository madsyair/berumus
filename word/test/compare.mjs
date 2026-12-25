import fs from 'fs';
import { fromLatex, toLatex } from '../src/core.js';
import { writeOle, parseOle } from '../src/core.js';
const ref = JSON.parse(fs.readFileSync(new URL('ref.json', import.meta.url)));
let bad = 0;
for (const [s, l, o, b] of ref) {
  try {
    const t = fromLatex(s), ole = writeOle(t, true);
    const got = [toLatex(t), Buffer.from(ole).toString('hex'), toLatex(parseOle(ole))];
    [l, o, b].forEach((x, i) => { if (x !== got[i]) { bad++; console.log(s, i, i === 1 ? '' : [x, got[i]]); } });
  } catch (e) { if (l !== null || !e.isEq) { bad++; console.log('ERR', s, e.stack.slice(0, 300)); } }
}
console.log(ref.length, 'checked', bad, 'differences');
