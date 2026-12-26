# npm and winget

Both only point to the files of a GitHub release and carry their SHA-256, so a published release must never be changed.

| Folder | Contents |
|---|---|
| `npm` | The npm package `berumus`: a command that downloads, checks and runs the installer |
| `winget` | The manifests of `madsyair.Berumus` (Word) and `madsyair.Berumus.LibreOffice` |

## After each GitHub release

1. `node packaging/prepare.mjs word-X-libreoffice-Y` (needs `msitools`) writes `npm/release.json` and the manifests.
2. Raise `version` in `npm/package.json`; it has its own numbers, because it serves both products.
3. Push. The workflow "npm and winget" installs and removes everything on Windows, Ubuntu and the Mac.
4. npm: `cd packaging/npm && npm publish`, as the owner of the package, with two-factor authentication.
5. winget: for each package a pull request of its own to [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs) with its folder below `winget/manifests`, only that version and nothing else. At the first one Microsoft's bot asks for its Contributor License Agreement, which the owner has to accept personally.
