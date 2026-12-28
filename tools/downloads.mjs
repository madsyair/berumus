// Adds today's download counts of the GitHub releases to a daily record.
//   node tools/downloads.mjs folder [releases.json]
// Writes folder/downloads.csv (one line a day; a second run on the same day replaces it) and folder/README.md.
// With releases.json, an answer of GitHub's releases API, nothing is fetched; for tests, as is TODAY=2026-12-31.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repository = 'madsyair/berumus';
const [folder, saved] = process.argv.slice(2);
if (!folder) throw new Error('usage: node tools/downloads.mjs folder [releases.json]');

async function fetchReleases() {
  const headers = { 'User-Agent': 'downloads', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const all = [];
  for (let page = 1; ; page++) {
    const answer = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100&page=${page}`, { headers });
    if (!answer.ok) throw new Error(`releases: HTTP ${answer.status}`);
    const part = await answer.json();
    all.push(...part);
    if (part.length < 100) return all;
  }
}

const releases = (saved ? JSON.parse(readFileSync(saved, 'utf8')) : await fetchReleases()).filter((r) => !r.draft);
if (!releases.length) throw new Error('no releases in the answer');

// The columns of the record, in this order.  A file that fits none of them is counted under "other".
const kinds = [
  ['word_exe', 'Word .exe', /^Berumus-Word-Setup\.exe$/],
  ['word_msi', 'Word .msi', /^Berumus-Word\.msi$/],
  ['libreoffice_exe', 'LibreOffice .exe', /^Berumus-LibreOffice-Setup\.exe$/],
  ['libreoffice_msi', 'LibreOffice .msi', /^Berumus-LibreOffice\.msi$/],
  ['libreoffice_deb', 'LibreOffice .deb', /^berumus-libreoffice_.*\.deb$/],
  ['libreoffice_oxt', 'LibreOffice .oxt', /^berumus-libreoffice\.oxt$/],
  ['other', 'Other / Lainnya', /./],
];
const count = (list) => {
  const sums = kinds.map(() => 0);
  for (const { name, download_count } of list.flatMap((r) => r.assets)) sums[kinds.findIndex(([, , fits]) => fits.test(name))] += download_count;
  return [sums.reduce((a, b) => a + b), ...sums];
};

const today = process.env.TODAY ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const file = join(folder, 'downloads.csv');
const header = ['date', 'total', ...kinds.map(([id]) => id)].join(',');
const [first, ...lines] = existsSync(file) ? readFileSync(file, 'utf8').trim().split(/\r?\n/) : [header];
if (first !== header) throw new Error(`${file} has other columns: ${first}`);
const days = lines.map((l) => l.split(',')).filter(([date]) => date !== today);
days.push([today, ...count(releases)]);
days.sort((a, b) => (a[0] < b[0] ? -1 : 1));

const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map((_, i) => (i ? '--:' : '---'))), ...rows.map(row)].join('\n');
const names = kinds.map(([, name]) => name);
const recent = days.map(([date, total, ...rest], i) => [date, total, i ? `${total - days[i - 1][1]}` : '', ...rest]).slice(-60).reverse();

mkdirSync(folder, { recursive: true });
writeFileSync(file, [header, ...days.map((d) => d.join(','))].join('\n') + '\n');
writeFileSync(join(folder, 'README.md'), `# Downloads of Berumus / Unduhan Berumus

Written once a day by [a workflow](https://github.com/${repository}/blob/main/.github/workflows/downloads.yml). All days are in [downloads.csv](downloads.csv).
Ditulis sekali sehari secara otomatis. Semua hari ada di [downloads.csv](downloads.csv).

These are downloads, not people: repeated downloads, bots and tests count too. Not counted: the branch \`download\` and the pane for Word on the Mac.
Ini jumlah unduhan, bukan jumlah orang: unduhan berulang, bot, dan uji ikut terhitung. Yang tidak terhitung: cabang \`download\` dan panel Word di Mac.

## Per day / Per hari

Totals up to that day; "New" is the difference from the line before it. The last 60 lines.
Jumlah sampai hari itu; "Baru" adalah selisih dari catatan sebelumnya. 60 catatan terakhir.

${table(['Date / Tanggal', 'Total', 'New / Baru', ...names], recent)}

## Per version / Per versi (${today})

${table(['Version / Versi', 'Total', ...names], releases.map((r) => [r.tag_name, ...count([r])]))}
`);
console.log(`${today}: ${days.at(-1)[1]} downloads, ${days.length} days on record`);
