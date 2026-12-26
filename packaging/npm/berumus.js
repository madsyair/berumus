#!/usr/bin/env node
// Installs or removes Berumus:  npx berumus install word | libreoffice
// It fetches the installer from the GitHub release named in release.json, checks its SHA-256 and runs it.  Nothing runs
// when the npm package itself is installed: since npm 12 such scripts are off by default.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const release = JSON.parse(readFileSync(new URL('release.json', import.meta.url), 'utf8'));
const page = 'https://github.com/madsyair/berumus';
const indonesian = Intl.DateTimeFormat().resolvedOptions().locale.startsWith('id');
const say = (english, id) => (indonesian ? id : english);
class Stop extends Error {}
const stop = (english, id) => { throw new Stop(say(english, id)); };

const programs = {
  word: { title: 'Berumus', msi: 'Berumus-Word.msi', upgrade: '{5B0B4C0E-6C0B-4B7F-9B59-2B1C6B0C7A11}', key: 'Berumus', process: 'WINWORD.EXE' },
  libreoffice: { title: 'Berumus for LibreOffice', msi: 'Berumus-LibreOffice.msi', upgrade: '{0E7D3C52-93D4-4B0C-8B0A-61F3E3A4D8C2}', key: 'Berumus-LibreOffice', process: 'soffice.bin' },
};
const extension = 'org.mtmath.libreoffice';

const run = (command, args, options) => spawnSync(command, args, { stdio: 'inherit', ...options });
const read = (command, args) => run(command, args, { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' });
const works = (command, args) => read(command, args).status === 0;

/** Runs FILE => JOB with the checked file of the release, and deletes it afterwards. */
async function withFile(name, job) {
  const url = `${release.base}/${name}`;
  console.log(say(`Downloading ${name} …`, `Mengunduh ${name} …`));
  let data;
  try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
    data = Buffer.from(await answer.arrayBuffer());
  } catch (e) {
    const why = e.cause?.code ?? e.message;
    stop(`The download failed (${why}). Check the internet connection, or download it yourself:\n${url}`,
      `Unduhan gagal (${why}). Periksa sambungan internet, atau unduh sendiri:\n${url}`);
  }
  if (createHash('sha256').update(data).digest('hex') !== release.files[name])
    stop('The downloaded file is not the one of the release, so it was not run. Try again later.',
      'Berkas yang diunduh tidak sama dengan berkas rilis, jadi tidak dijalankan. Coba lagi nanti.');
  const folder = mkdtempSync(join(tmpdir(), 'berumus-'));
  chmodSync(folder, 0o755); // apt reads the file as a user of its own
  try {
    writeFileSync(join(folder, name), data);
    return job(join(folder, name));
  } finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

function mustBeClosed(what) {
  const open = process.platform === 'win32'
    ? read('tasklist', ['/FI', `IMAGENAME eq ${programs[what].process}`, '/NH']).stdout?.includes(programs[what].process)
    : what === 'libreoffice' && works('pgrep', ['-f', 'soffice.bin|LibreOffice.app/Contents/MacOS/soffice']);
  if (!open) return;
  if (what === 'word') stop('Word is still open. Close it, then run this again.', 'Word masih terbuka. Tutup dahulu, lalu jalankan lagi.');
  stop('LibreOffice is still open. Close it, also its icon near the clock, then run this again.',
    'LibreOffice masih terbuka. Tutup dahulu, termasuk ikonnya di dekat jam, lalu jalankan lagi.');
}

// ---------------------------------------------------------------- Windows

const failed = code => stop(`The installer stopped with code ${code}. Help: ${page}#install`, `Pemasang berhenti dengan kode ${code}. Bantuan: ${page}/blob/main/README.id.md#cara-memasang`);

function msi(...args) {
  const { status, error } = run('msiexec', [...args, '/passive', '/norestart']);
  if (status === 0 || status === 3010) return;
  if (error?.code === 'UNKNOWN' || status === 1625 || status === 4551)
    stop(`Windows blocked the installer, probably by Smart App Control: ${page}#if-windows-blocks-the-installation-smart-app-control`,
      `Windows memblokir pemasang, mungkin oleh Smart App Control: ${page}/blob/main/README.id.md#jika-pemasangan-diblokir-windows-smart-app-control`);
  failed(status ?? error?.code);
}

const powershell = script => (read('powershell', ['-NoProfile', '-NonInteractive', '-Command', script]).stdout ?? '').trim();

const windows = {
  install(what) {
    if (what === 'libreoffice' && !powershell("foreach ($h in 'HKCU','HKLM') { foreach ($p in 'SOFTWARE','SOFTWARE\\WOW6432Node') { (Get-ItemProperty \"${h}:\\$p\\LibreOffice\\UNO\\InstallPath\" -ErrorAction SilentlyContinue).'(default)' } }"))
      noLibreOffice();
    return withFile(programs[what].msi, file => msi('/i', file));
  },
  uninstall(what) {
    const { upgrade, key } = programs[what];
    const codes = powershell(`(New-Object -ComObject WindowsInstaller.Installer).RelatedProducts('${upgrade}') | ForEach-Object { $_ }`).split(/\s+/).filter(Boolean);
    for (const code of codes) msi('/x', code);
    // installed with the .exe
    const exe = join(process.env.LOCALAPPDATA ?? '', 'Programs', key, 'Uninstall.exe');
    if (existsSync(exe)) {
      const { status } = run(exe, ['/S']);
      if (status) failed(status);
    } else if (!codes.length) notInstalled();
  },
};

// ---------------------------------------------------------------- LibreOffice on Linux and the Mac

function noLibreOffice() {
  stop('LibreOffice was not found. Install LibreOffice 7.4 or later first.', 'LibreOffice tidak ditemukan. Pasang LibreOffice 7.4 atau yang lebih baru lebih dahulu.');
}
function notInstalled() {
  stop('Berumus is not installed here.', 'Berumus tidak terpasang di sini.');
}
const asRoot = (...command) => {
  const { status } = process.getuid() === 0 ? run(command[0], command.slice(1)) : run('sudo', command);
  if (status !== 0) failed(status);
};
const unopkg = () => ['unopkg', '/Applications/LibreOffice.app/Contents/MacOS/unopkg'].find(command => works(command, ['--version']));
const isDebian = () => works('dpkg-query', ['-W', 'libreoffice-writer']);
const debInstalled = () => read('dpkg-query', ['-W', '-f', '${db:Status-Status}', 'berumus-libreoffice']).stdout === 'installed';

const office = {
  install() {
    if (isDebian()) return withFile(Object.keys(release.files).find(name => name.endsWith('.deb')), file => asRoot('apt-get', 'install', file));
    const tool = unopkg();
    if (!tool) {
      const url = `${release.base}/berumus-libreoffice.oxt`;
      stop(`LibreOffice was not found, or it comes from Snap or Flatpak. In that case download this file and add it with Tools > Extension Manager > Add:\n${url}`,
        `LibreOffice tidak ditemukan, atau berasal dari Snap atau Flatpak. Untuk Snap atau Flatpak, unduh berkas ini lalu tambahkan lewat Tools > Extension Manager > Add:\n${url}`);
    }
    return withFile('berumus-libreoffice.oxt', file => {
      const { status } = run(tool, ['add', '--force', '--suppress-license', file]);
      if (status !== 0) failed(status);
    });
  },
  uninstall() {
    if (debInstalled()) return asRoot('apt-get', 'remove', 'berumus-libreoffice');
    const tool = unopkg();
    if (!tool || !read(tool, ['list']).stdout?.includes(extension)) notInstalled();
    const { status } = run(tool, ['remove', extension]);
    if (status !== 0) failed(status);
  },
};

// ---------------------------------------------------------------- Word on the Mac: a web add-in, as in word/mac/install.sh

const data = join(homedir(), 'Library/Containers/com.microsoft.Word/Data');
const manifest = join(data, 'Documents/wef/berumus.xml');
const mac = {
  async install() {
    if (!existsSync(data)) stop('Word was not found, or has never been opened. Open Word once, then run this again.', 'Word tidak ditemukan atau belum pernah dibuka. Buka Word sekali, lalu jalankan lagi.');
    const answer = await fetch('https://madsyair.github.io/berumus/word-mac/manifest.xml').catch(() => null);
    const text = answer?.ok ? await answer.text() : '';
    if (!text.includes('<OfficeApp')) stop('The download failed. Check the internet connection.', 'Unduhan gagal. Periksa sambungan internet.');
    try {
      mkdirSync(join(data, 'Documents/wef'), { recursive: true });
      writeFileSync(manifest, text);
    } catch (e) {
      stop(`macOS did not allow it (${e.code}). Allow Terminal in System Settings > Privacy & Security > App Management, then run this again.`,
        `macOS tidak mengizinkan (${e.code}). Izinkan Terminal di System Settings > Privacy & Security > App Management, lalu jalankan lagi.`);
    }
  },
  uninstall() {
    if (!existsSync(manifest)) notInstalled();
    rmSync(manifest);
  },
};

// ----------------------------------------------------------------

const done = {
  install: {
    win32: { word: ['Done. Open Word and choose the Berumus tab.', 'Selesai. Buka Word dan pilih tab Berumus.'] },
    darwin: { word: ['Done. Quit Word (Command+Q), open it again, then choose Home > Add-ins > Berumus.', 'Selesai. Tutup Word (Command+Q), buka lagi, lalu pilih Home > Add-ins > Berumus.'] },
    libreoffice: ['Done. Open LibreOffice Writer; Berumus is in the menu bar.', 'Selesai. Buka LibreOffice Writer; Berumus ada di bilah menu.'],
  },
  uninstall: ['Berumus was removed. Equations in your documents stay.', 'Berumus sudah dihapus. Persamaan di dokumen Anda tetap ada.'],
};

const help = () => say(`Berumus: equation editor for Microsoft Word and LibreOffice

  npx berumus install word            Word ${release.word}, on Windows or the Mac
  npx berumus install libreoffice     LibreOffice ${release.libreoffice}, on Windows, Linux or the Mac
  npx berumus uninstall word
  npx berumus uninstall libreoffice

${page}`, `Berumus: editor persamaan untuk Microsoft Word dan LibreOffice

  npx berumus install word            Word ${release.word}, di Windows atau Mac
  npx berumus install libreoffice     LibreOffice ${release.libreoffice}, di Windows, Linux, atau Mac
  npx berumus uninstall word
  npx berumus uninstall libreoffice

${page}`);

const [action, what, ...rest] = process.argv.slice(2);
try {
  if (!['install', 'uninstall'].includes(action) || !Object.hasOwn(programs, what ?? '') || rest.length) {
    console.log(help());
    process.exitCode = !action || ['help', '--help', '-h', 'version', '--version', '-v'].includes(action) ? 0 : 2;
  } else {
    const system = process.platform;
    const way = system === 'win32' ? windows : what === 'libreoffice' ? office : system === 'darwin' ? mac : null;
    if (!way) stop('Microsoft Word does not exist for this system. Use: npx berumus install libreoffice', 'Microsoft Word tidak ada untuk sistem ini. Gunakan: npx berumus install libreoffice');
    mustBeClosed(what);
    await way[action](what);
    const text = action === 'uninstall' ? done.uninstall : done.install[system]?.[what] ?? done.install.libreoffice;
    console.log(say(...text));
  }
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.error(e.message);
  process.exitCode = 1;
}
