import { remark } from '../src/marks.js';
const t='Luas $L=\\pi r^2$ dan harga $5 atau $6. $$x^2$$ lalu \\(a+b\\), \\[c\\] dan [tex]d[/tex].';
for (const m of ['tex','dollar','paren']) console.log(m, remark(t,m));
console.log(remark(remark(t,'tex').text,'dollar'));
