"""Equation files: MathType OLE objects and MathType WMF pictures.

MathType stores its MTEF data in WMF pictures as MFCOMMENT escape records
that begin with "AppsMFCC".
"""
import struct

from .cfb import MAGIC
from .errors import MtefError
from .mtef import native_mtef, parse_mtef

_COMMENT = b"AppsMFCC"
_SIGNATURE = b"Design Science, Inc.\0"
_PLACEABLE = b"\xd7\xcd\xc6\x9a"


def extract_mtef(data):
    """MTEF bytes from an OLE object or a WMF picture."""
    if data[:8] == MAGIC:
        return native_mtef(data)
    out, pos, total = b"", 0, None
    while total is None or len(out) < total:
        pos = data.find(_COMMENT, pos)
        if pos < 0:
            break
        head = pos + len(_COMMENT) + 2
        if head + 8 > len(data):
            raise MtefError("damaged MathType data")
        total, size = struct.unpack_from("<II", data, head)
        start = data.find(b"\0", head + 8) + 1
        if not start or size > len(data):
            raise MtefError("damaged MathType data")
        out += data[start:start + size]
        pos = start + size
    if not out:
        raise MtefError("no MathType equation in this file")
    return out[:total]


def read_equation(data):
    return parse_mtef(extract_mtef(data))


def add_mtef_to_wmf(wmf, mtef):
    """WMF picture with the equation embedded, as MathType saves it."""
    offset = 22 if wmf[:4] == _PLACEABLE else 0
    header = bytearray(wmf[offset:offset + 18])
    size, objects, largest = struct.unpack_from("<IHI", header, 6)
    records, limit = b"", 30000
    for i in range(0, len(mtef), limit):
        part = mtef[i:i + limit]
        data = (_COMMENT + struct.pack("<HII", 1, len(mtef), len(part)) + _SIGNATURE + part)
        padded = data + b"\0" * (len(data) % 2)
        words = 5 + len(padded) // 2
        records += struct.pack("<IHHH", words, 0x0626, 15, len(data)) + padded
        largest = max(largest, words)
    struct.pack_into("<IHI", header, 6, size + len(records) // 2, objects, largest)
    return wmf[:offset] + bytes(header) + records + wmf[offset + 18:]
