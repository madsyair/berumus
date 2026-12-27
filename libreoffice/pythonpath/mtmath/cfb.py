"""Minimal read-only OLE2 / Compound File reader (standard library only).

Only what is needed to fetch one named stream out of an embedded object.
Every chain walk is bounded, so a damaged file raises CfbError, never loops.
"""
import struct

MAGIC = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
_MAXREG = 0xFFFFFFFA


class CfbError(ValueError):
    pass


class CompoundFile:
    def __init__(self, data):
        if data[:8] != MAGIC or len(data) < 512:
            raise CfbError("not an OLE compound file")
        self._data = data
        ss, mss = struct.unpack_from("<HH", data, 30)
        if ss not in (9, 12) or mss != 6:
            raise CfbError("unsupported sector size")
        self._ss, self._mss = 1 << ss, 1 << mss
        nfat, dirstart = struct.unpack_from("<II", data, 44)
        self._cutoff, minifat, nmini, difat, ndifat = struct.unpack_from("<5I", data, 56)

        fat_sectors = list(struct.unpack_from("<109I", data, 76))
        per = self._ss // 4
        for _ in range(min(ndifat, len(data) // self._ss + 1)):
            if difat >= _MAXREG:
                break
            entries = struct.unpack("<%dI" % per, self._sector(difat))
            fat_sectors += entries[:-1]
            difat = entries[-1]
        self._fat = []
        # No more of these than the file has sectors.
        for s in [s for s in fat_sectors if s < _MAXREG][:len(data) // self._ss]:
            self._fat += struct.unpack("<%dI" % per, self._sector(s))
        raw = self._chain(minifat) if nmini else b""
        self._minifat = struct.unpack("<%dI" % (len(raw) // 4), raw)
        self._entries = self._read_directory(self._chain(dirstart))
        root = next((e for e in self._entries if e[1] == 5), None)
        self._mini = self._chain(root[2]) if root and root[3] else b""

    def _sector(self, n):
        off = (n + 1) * self._ss
        chunk = self._data[off:off + self._ss]
        if not chunk:
            raise CfbError("sector out of range")
        return chunk.ljust(self._ss, b"\0")

    def _chain(self, start):
        out, seen = [], set()
        while start < _MAXREG:
            if start in seen or start >= len(self._fat):
                raise CfbError("broken sector chain")
            seen.add(start)
            out.append(self._sector(start))
            start = self._fat[start]
        return b"".join(out)

    def _mini_chain(self, start):
        out, seen = [], set()
        while start < _MAXREG:
            if start in seen or start >= len(self._minifat):
                raise CfbError("broken mini sector chain")
            seen.add(start)
            out.append(self._mini[start * self._mss:(start + 1) * self._mss])
            start = self._minifat[start]
        return b"".join(out)

    @staticmethod
    def _read_directory(raw):
        entries = []
        for off in range(0, len(raw) - 127, 128):
            nlen, kind = struct.unpack_from("<HB", raw, off + 64)
            start, size = struct.unpack_from("<II", raw, off + 116)
            name = raw[off:off + max(0, min(nlen, 64) - 2)].decode("utf-16-le", "replace")
            entries.append((name, kind, start, size))
        return entries

    def names(self):
        return [e[0] for e in self._entries if e[1] == 2]

    def read(self, name):
        for ename, kind, start, size in self._entries:
            if kind == 2 and ename.lower() == name.lower():
                data = self._mini_chain(start) if size < self._cutoff else self._chain(start)
                if len(data) < size:
                    raise CfbError("truncated stream")
                return data[:size]
        raise KeyError(name)


def _entry(name, kind, left=-1, right=-1, child=-1, clsid=bytes(16), start=0, size=0):
    raw = name.encode("utf-16-le")
    return (raw.ljust(64, b"\0")
            + struct.pack("<HBBiii", len(raw) + 2 if name else 0, kind, 1, left, right, child)
            + clsid + bytes(20) + struct.pack("<IQ", start, size))


def build_compound(streams, clsid):
    """Compound file (version 3) with small and large streams under the root."""
    end, free, fatsect = 0xFFFFFFFE, 0xFFFFFFFF, 0xFFFFFFFD
    # Directory siblings are ordered by name length, then upper-case name.
    streams = sorted(streams, key=lambda s: (len(s[0]), s[0].upper()))
    mini, minifat, big, where = b"", [], [], []
    for _, data in streams:
        if len(data) < 4096:
            n = (len(data) + 63) // 64
            where.append(len(minifat) if n else end)
            minifat += [len(minifat) + i + 1 for i in range(n - 1)] + ([end] if n else [])
            mini += data.ljust(n * 64, b"\0")
        else:
            where.append(None)
            big.append(data)

    body, fat = [], []

    def add(data):
        """Append data as a sector chain; return its first sector."""
        if not data:
            return end
        first, n = len(fat), (len(data) + 511) // 512
        fat.extend(first + i + 1 for i in range(n - 1))
        fat.append(end)
        body.append(data.ljust(n * 512, b"\0"))
        return first

    ndir = len(streams) + 1
    dir_sectors = (ndir + 3) // 4
    dir_start = add(bytes(dir_sectors * 512))
    minifat += [free] * (-len(minifat) % 128)
    minifat_start = add(struct.pack("<%dI" % len(minifat), *minifat))
    mini_start = add(mini)
    starts = [add(data) if w is None else w for w, (_, data) in zip(where, streams)]

    # Balanced tree over the sorted streams (entry i+1 is stream i).
    links = {}

    def tree(lo, hi):
        if lo > hi:
            return -1
        mid = (lo + hi) // 2
        links[mid] = (tree(lo, mid - 1), tree(mid + 1, hi))
        return mid

    child = tree(1, len(streams))
    entries = _entry("Root Entry", 5, child=child, clsid=clsid, start=mini_start, size=len(mini))
    for i, (name, data) in enumerate(streams, 1):
        entries += _entry(name, 2, *links[i], start=starts[i - 1], size=len(data))
    while len(entries) % 512:
        entries += _entry("", 0)
    body[0] = entries

    nfat = 1
    while nfat * 128 < len(fat) + nfat:
        nfat += 1
    if nfat > 109:
        raise CfbError("equation too large")
    fat_start = len(fat)
    fat += [fatsect] * nfat
    fat += [free] * (nfat * 128 - len(fat))
    header = (MAGIC + bytes(16) + struct.pack("<HHHHH", 0x3E, 3, 0xFFFE, 9, 6) + bytes(6)
              + struct.pack("<9I", 0, nfat, dir_start, 0, 4096,
                            minifat_start, len(minifat) // 128, end, 0)
              + struct.pack("<109I", *[fat_start + i if i < nfat else free
                                       for i in range(109)]))
    return header + b"".join(body) + struct.pack("<%dI" % len(fat), *fat)
