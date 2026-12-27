import fs from 'fs';
import { countNumbers, pointName, readPoint, readPrefix } from '../src/numbering.js';
let bad = 0;
const check = (name, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAILED', name, JSON.stringify(a), 'expected', JSON.stringify(b)); } };
for (const c of JSON.parse(fs.readFileSync(new URL('../../harness/samples/numbering.json', import.meta.url)))) {
  const events = c.events.map((e) => (e === 'n' ? { number: true } : Array.isArray(e) ? { heading: e[0], text: e[1], list: e[2] || 0, letters: !!e[3] } : { set: true, chapter: e.chapter ?? null, section: e.section ?? null }));
  check(c.name, countNumbers(events, c.by, '.').numbers.map((x) => x.prefix + x.n), c.labels);
}
check('point', readPoint(pointName(3, null)), { set: true, chapter: 3, section: null });
check('point', readPoint(pointName('B', 2)), { set: true, chapter: 'B', section: 2 });
for (const name of ['Eq_abc', 'EqSet_1234567_x_1', 'EqSet_ab_x_1', 'EqSet__x_1']) check('no point', readPoint(name), null);
check('prefix', ['', '2.', '2-3-', 'A.', 'x'].map((p) => readPrefix(p)).map((r) => r.by + r.separator), ['0.', '1.', '2-', '1.', '0.']);
console.log(bad ? bad + ' failed' : 'numbering all right');
process.exit(bad ? 1 : 0);
