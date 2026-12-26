// After a GitHub release: writes packaging/npm/release.json and the winget manifests in packaging/winget.
//   node packaging/prepare.mjs word-1.7.1-libreoffice-0.9.1
// Needs msiinfo (Ubuntu: apt install msitools).  FILES=folder takes the files from there instead of from the release, and
// BASE=address says where they will be served; both are for the tests.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const page = 'https://github.com/madsyair/berumus';
const tag = process.argv[2];
const [, word, libreoffice] = /^word-([\d.]+)-libreoffice-([\d.]+)$/.exec(tag ?? '') ?? [];
if (!word) throw new Error('usage: node packaging/prepare.mjs word-X-libreoffice-Y');
const base = process.env.BASE ?? `${page}/releases/download/${tag}`;

const names = ['Berumus-Word.msi', 'Berumus-LibreOffice.msi', `berumus-libreoffice_${libreoffice}_all.deb`, 'berumus-libreoffice.oxt'];
const folder = process.env.FILES ?? mkdtempSync(join(tmpdir(), 'berumus-release-'));
const files = {};
let date = new Date().toISOString();
if (!process.env.FILES) {
  const answer = await fetch(`https://api.github.com/repos/madsyair/berumus/releases/tags/${tag}`, { headers: { 'User-Agent': 'packaging' } });
  if (answer.ok) date = (await answer.json()).published_at;
}
for (const name of names) {
  if (!process.env.FILES) {
    const answer = await fetch(`${base}/${name}`);
    if (!answer.ok) throw new Error(`${name}: HTTP ${answer.status}`);
    writeFileSync(join(folder, name), Buffer.from(await answer.arrayBuffer()));
  }
  files[name] = createHash('sha256').update(readFileSync(join(folder, name))).digest('hex');
}
const property = (file, name) => new RegExp(`^${name}\\t(.*?)\\r?$`, 'm').exec(execFileSync('msiinfo', ['export', join(folder, file), 'Property'], { encoding: 'utf8' }))[1];

writeFileSync(join(here, 'npm/release.json'), JSON.stringify({ base, word, libreoffice, files }, null, 2) + '\n');

const packages = [
  {
    id: 'madsyair.Berumus', version: word, file: 'Berumus-Word.msi', architecture: 'x86', dependency: 'Microsoft.EdgeWebView2Runtime',
    name: 'Berumus', moniker: 'berumus', tags: ['equation', 'latex', 'math', 'mathml', 'mathtype', 'microsoft-word', 'word-add-in'],
    en: ['Equation editor for Microsoft Word', 'Berumus adds a tab with an equation editor to Word 2019 and Microsoft 365. It opens, edits and writes MathType equations, converts from and to LaTeX, MathML and Word equations, numbers equations, and reads them from pictures on your own computer. Close Word before installing.'],
    id_: ['Editor persamaan untuk Microsoft Word', 'Berumus menambahkan tab dengan editor persamaan ke Word 2019 dan Microsoft 365. Berumus membuka, menyunting, dan menulis persamaan MathType, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, menomori persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri. Tutup Word sebelum memasang.'],
  },
  {
    id: 'madsyair.Berumus.LibreOffice', version: libreoffice, file: 'Berumus-LibreOffice.msi', architecture: 'x64', dependency: 'TheDocumentFoundation.LibreOffice',
    name: 'Berumus for LibreOffice', moniker: 'berumus-libreoffice', tags: ['equation', 'latex', 'libreoffice', 'libreoffice-extension', 'math', 'mathml', 'mathtype'],
    en: ['Equation editor for LibreOffice Writer', 'Berumus adds a menu with an equation editor to LibreOffice Writer 7.4 or later. It opens, edits and writes MathType equations, converts from and to LaTeX, MathML and Word equations, numbers equations, and reads them from pictures on your own computer. Close LibreOffice before installing.'],
    id_: ['Editor persamaan untuk LibreOffice Writer', 'Berumus menambahkan menu dengan editor persamaan ke LibreOffice Writer 7.4 atau yang lebih baru. Berumus membuka, menyunting, dan menulis persamaan MathType, mengonversi dari dan ke LaTeX, MathML, dan persamaan Word, menomori persamaan, serta membaca persamaan dari gambar di komputer Anda sendiri. Tutup LibreOffice sebelum memasang.'],
  },
];

rmSync(join(here, 'winget/manifests'), { recursive: true, force: true });
for (const p of packages) {
  const publisher = property(p.file, 'Manufacturer'), code = property(p.file, 'ProductCode'), upgrade = property(p.file, 'UpgradeCode');
  if (property(p.file, 'ProductVersion') !== p.version || property(p.file, 'ProductName') !== p.name) throw new Error(`${p.file} is not ${p.name} ${p.version}`);
  const out = join(here, 'winget/manifests', p.id[0].toLowerCase(), ...p.id.split('.'), p.version);
  mkdirSync(out, { recursive: true });
  const write = (suffix, type, body) => writeFileSync(join(out, `${p.id}${suffix}.yaml`),
    `# yaml-language-server: $schema=https://aka.ms/winget-manifest.${type}.1.12.0.schema.json\n\nPackageIdentifier: ${p.id}\nPackageVersion: ${p.version}\n${body}ManifestType: ${type}\nManifestVersion: 1.12.0\n`);
  write('', 'version', 'DefaultLocale: en-US\n');
  // No Scope: the MSI is per user, but Windows lists it under HKLM, so winget would take it for one of the machine and refuse upgrades.
  write('.installer', 'installer', `Platform:
- Windows.Desktop
MinimumOSVersion: 10.0.17763.0
InstallerType: wix
UpgradeBehavior: install
ReleaseDate: ${date.slice(0, 10)}
Dependencies:
  PackageDependencies:
  - PackageIdentifier: ${p.dependency}
Installers:
- Architecture: ${p.architecture}
  InstallerUrl: ${base}/${p.file}
  InstallerSha256: ${files[p.file].toUpperCase()}
  ProductCode: '${code}'
  AppsAndFeaturesEntries:
  - DisplayName: ${p.name}
    Publisher: ${publisher}
    ProductCode: '${code}'
    UpgradeCode: '${upgrade}'
    InstallerType: wix
`);
  write('.locale.en-US', 'defaultLocale', `PackageLocale: en-US
Publisher: ${publisher}
PublisherUrl: https://github.com/madsyair
PublisherSupportUrl: ${page}/issues
Author: ${publisher}
PackageName: ${p.name}
PackageUrl: ${page}
License: MIT
LicenseUrl: ${page}/blob/main/LICENSE
Copyright: Copyright (c) 2026 ${publisher}
ShortDescription: ${p.en[0]}
Description: ${p.en[1]}
Moniker: ${p.moniker}
Tags:
${p.tags.map(t => `- ${t}\n`).join('')}ReleaseNotesUrl: ${page}/releases/tag/${tag}
`);
  write('.locale.id-ID', 'locale', `PackageLocale: id-ID
ShortDescription: ${p.id_[0]}
Description: ${p.id_[1]}
`);
  console.log(`${p.id} ${p.version}`);
}
if (!process.env.FILES) rmSync(folder, { recursive: true });
