import { fromLatex, toLatex, commands } from '../src/core.js'; import { toOmml, fromOmml } from '../src/core.js'; import { writeOle, parseOle } from '../src/core.js'; import { fragment } from '../src/xml.js';
const O = (t, l) => { const x = toOmml(t, l).replace('<m:oMath>', '<m:oMath xmlns:m="m" xmlns:w="w">'); return fromOmml(fragment(x)); };
for (const l of ['{\\large x}+1+y', 'a+b+x^{\\Large 2}', 'x_{\\small i}+y+z', '\\mathbf{x2}+\\boldsymbol{\\alpha}', '{\\large a+\\frac{b}{c}}+d+e+f+g', '\\sum_{i=1}^{n}{\\Large x_i}+a+b+c', '\\sqrt[\\large 3]{x}+a+b', '\\mathit{ab}+\\mathrm{d}x'])
  { const t = fromLatex(l), a = toLatex(t); console.log(l, ' | ', a, ' | word', toLatex(O(t, { size: 12 })) === a || toLatex(O(t, { size: 12 })), '| mt', toLatex(parseOle(writeOle(t, true, 12))) === a || toLatex(parseOle(writeOle(t, true, 12)))); }
let bad = [];
for (const c of commands()) { const t = fromLatex('a\\' + c + ' b'), a = toLatex(t); let w, m; try { w = toLatex(O(t)); } catch (e) { w = 'ERR ' + e.message; } try { m = toLatex(parseOle(writeOle(t, true, 12))); } catch (e) { m = 'ERR ' + e.message; } if (w !== a || m !== a) bad.push([c, a, w, m].join('  ')); }
console.log(commands().length, 'commands,', bad.length, 'not kept\n' + bad.join('\n'));
