"""FormulaInk's core library for Python (ctypes, no other packages needed).

    core = Core("/path/libformulaink.so")
    tree = core.call("fromLatex", latex=r"\\frac{1}{2}")
    core.load_font("lm", "/path/latinmodern-math.otf")
    picture = core.call("picture", tree=tree, font="lm", size=12, svg=True)
"""
import base64
import ctypes
import json
import struct


class EquationError(ValueError):
    """key: name of the message; message: English text with %s; arg; position: character, from 1, or None"""

    def __init__(self, key, message, arg=None, position=None):
        super().__init__(message.replace("%s", arg or ""))
        self.key, self.message, self.arg, self.position = key, message, arg, position


class Core:
    def __init__(self, path):
        lib = self._lib = ctypes.CDLL(path)
        lib.fi_call.argtypes = [ctypes.c_char_p, ctypes.c_size_t]
        lib.fi_call.restype = ctypes.c_void_p
        lib.fi_free.argtypes = [ctypes.c_void_p, ctypes.c_size_t]
        lib.fi_free.restype = None
        lib.fi_load_font.argtypes = [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p, ctypes.c_size_t]
        lib.fi_load_font.restype = ctypes.c_int

    def load_font(self, name, path):
        """-> False if the file is not a font with a MATH table"""
        with open(path, "rb") as f:
            data = f.read()
        name = name.encode()
        return bool(self._lib.fi_load_font(name, len(name), data, len(data)))

    def call(self, op, **request):
        """Bytes may be given as data=; answers of toOle, toMtef and picture's wmf are bytes."""
        request["op"] = op
        if isinstance(request.get("data"), (bytes, bytearray)):
            request["data"] = base64.b64encode(request["data"]).decode()
        raw = json.dumps(request).encode()
        p = self._lib.fi_call(raw, len(raw))
        if not p:
            raise MemoryError
        n = struct.unpack("<I", ctypes.string_at(p, 4))[0]
        try:
            answer = json.loads(ctypes.string_at(p + 4, n))
        finally:
            self._lib.fi_free(p, 4 + n)
        if "error" in answer:
            e = answer["error"]
            raise EquationError(e["key"], e["message"], e["arg"], e["position"])
        answer = answer["ok"]
        if op in ("toOle", "toMtef"):
            return base64.b64decode(answer)
        if op == "picture" and "wmf" in answer:
            answer["wmf"] = base64.b64decode(answer["wmf"])
        return answer
