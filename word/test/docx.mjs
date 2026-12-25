import fs from 'fs';
import * as D from '../src/docx.js';
const P = 'test/samples/';
const open = (f) => new D.ZipPackage(new Uint8Array(fs.readFileSync(f)));
fs.mkdirSync('./out', { recursive: true });
const save = (p, n) => fs.writeFileSync('./out/' + n, p.save());
for (const f of ['contoh-mathtype', 'contoh-nomor-mathtype']) {
  let p = open(P + f + '.docx'); console.log(f, D.mathtypeToWord(p)); save(p, f + '-word.docx');
  console.log(D.listEquations(p));
  p = open(P + f + '.docx'); console.log(D.equationsToLatex(p)); save(p, f + '-latex.docx');
  p = open('./out/' + f + '-latex.docx'); console.log('back', D.latexToWord(p)); save(p, f + '-back.docx');
  console.log('num', D.numberAll(p)); save(p, f + '-num.docx'); console.log(D.listEquations(p));
}
