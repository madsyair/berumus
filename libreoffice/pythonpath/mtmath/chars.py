"""Character knowledge shared by the readers and writers."""

# Adobe Symbol encoding (the font behind MathType's Symbol and Greek styles).
SYMBOL = {}
for _start, _chars in (
        (0x22, "∀"), (0x24, "∃"), (0x27, "∋"), (0x2A, "∗+"), (0x2D, "−"), (0x3C, "<=>"),
        (0x40, "≅ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ"), (0x5C, "∴"), (0x5E, "⊥"),
        (0x61, "αβχδεϕγηιφκλμνοπθρστυϖωξψζ"), (0x7C, "|"), (0x7E, "∼"),
        (0xA1, "ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…"), (0xBF, "↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇"),
        (0xD5, "∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈"), (0xE5, "∑"), (0xF1, "〉∫")):
    for _i, _c in enumerate(_chars):
        SYMBOL.setdefault(_c, _start + _i)
SYMBOL_DECODE = {v: k for k, v in SYMBOL.items()}

# Positions in the MT Extra font.
MTEXTRA = {"∐": 67, "∩": 73, "…": 75, "⋯": 76, "⋮": 77, "⋱": 79, "∪": 85,
           "ℏ": 104, "ℓ": 108, "∓": 109}

# MathType private code points -> Unicode.
PRIVATE = {
    0xE901: "⩲", 0xE902: "⩱", 0xE90B: "⊇", 0xE90C: "⊆", 0xE922: "⋚", 0xE92D: "⋛",
    0xE928: "≲", 0xE929: "≳", 0xE932: "≲", 0xE933: "≳", 0xE93A: "≾", 0xE93B: "≿",
    0xE940: "⪯", 0xE941: "⪰", 0xE98F: "·", 0xEA06: "≰", 0xEA07: "≱", 0xEA0B: "⊉",
    0xEA0C: "⊈", 0xEA32: "⪉", 0xEA33: "⪊", 0xEA34: "≨", 0xEA35: "≩", 0xEA3A: "⋨",
    0xEA3B: "⋩", 0xEA40: "⪵", 0xEA41: "⪶", 0xEA42: "⊈", 0xEA43: "⊉", 0xEA44: "⊊",
    0xEA45: "⊋", 0xED01: "⅁", 0xED03: "ϝ", 0xED10: "ⅆ", 0xED11: "ⅇ", 0xED12: "ⅈ",
    0xED13: "ⅉ", 0xED16: "ⅅ", 0xEC07: "|", 0xEC08: "|", 0xEC09: "‖", 0xEC0A: "‖",
    0xF8F0: "⌊", 0xF8FB: "⌋", 0xF8EE: "⌈", 0xF8F9: "⌉", 0x2329: "⟨", 0x232A: "⟩",
    0x3008: "⟨", 0x3009: "⟩", 0x301A: "⟦", 0x301B: "⟧",
}
SPACES = {0xEF00: 0, 0xEF01: 0, 0xEF02: 3, 0xEF03: 4, 0xEF04: 5, 0xEF05: 18, 0xEF06: 36,
          0xEF07: 3, 0xEF08: 1, 0xA0: 5, 0x20: 5, 0x2002: 9, 0x2003: 18, 0x2004: 6,
          0x2005: 4, 0x2006: 3, 0x2009: 3, 0x200A: 1, 0x200B: 0, 0x202F: 3, 0x205F: 4}

_FRAK = dict(zip("CHIRZ", "ℭℌℑℜℨ"))
_BB = dict(zip("CHNPQRZ", "ℂℍℕℙℚℝℤ"))
_CAL = dict(zip("BEFHILMRego", "ℬℰℱℋℐℒℳℛℯℊℴ"))
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


def alphabet(name, letter):
    """Mathematical variant of a plain letter ('frak', 'bb', 'cal')."""
    special, base = {"frak": (_FRAK, 0x1D504), "bb": (_BB, 0x1D538),
                     "cal": (_CAL, 0x1D49C)}[name]
    if letter in special:
        return special[letter]
    return chr(base + LETTERS.index(letter)) if letter in LETTERS else letter


ALPHA_OF = {}       # 'ℝ' -> ('bb', 'R')
ALPHA_PUA = {}      # 'ℝ' -> MathType private code
for _name, _pua in (("frak", 0xF000), ("bb", 0xF080), ("cal", 0xF100)):
    for _i, _c in enumerate(LETTERS):
        _u = alphabet(_name, _c)
        ALPHA_OF.setdefault(_u, (_name, _c))
        ALPHA_PUA[_u] = _pua + _i
        PRIVATE[_pua + _i] = _u
for _i in range(10):
    PRIVATE[0xF0C0 + _i] = chr(0x1D7D8 + _i)

GREEK_LC = "αβγδεζηθικλμνξοπρςστυφχψωϑϕϖϱϵ"
GREEK_UC = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩϒ"

RELATIONS = set("=<>≤≥≠≈≡∼≃≅∈∉∋∌⊂⊃⊆⊇⊄⊅⊈⊉⊊⊋∝⊥∥∦∣∤≪≫≺≻≼≽≾≿⊀⊁→←↔⇒⇐⇔↦⟶⟵⟷⟹⟸⟺⟼"
                "≐≜≝≔≕≟≲≳⩽⩾⋚⋛≰≱≨≩⊢⊣⊨≍≬⇌⇋⇄⇆↪↩⇀↽∴∵:")
BINARY = set("+−±∓×⋅÷∗∘∩∪∧∨⊕⊖⊗⊘⊙∖⊎⊔⊓•†‡⋆△▽≀*/·")
OPENERS, CLOSERS = "([{⟨⌊⌈⟦", ")]}⟩⌋⌉⟧"

COLOURS = {"black": "000000", "red": "FF0000", "green": "008000", "blue": "0000FF",
           "cyan": "00FFFF", "magenta": "FF00FF", "yellow": "FFFF00", "white": "FFFFFF",
           "gray": "808080", "orange": "FF8000", "purple": "800080", "brown": "804000",
           "violet": "8000FF", "teal": "008080", "olive": "808000", "darkgray": "404040",
           "lightgray": "BFBFBF", "pink": "FFBFBF", "lime": "BFFF00"}

FUNCTIONS = {"sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "arccot",
             "sinh", "cosh", "tanh", "coth", "sech", "csch", "exp", "ln", "log", "lg", "lim",
             "max", "min", "sup", "inf", "det", "dim", "ker", "deg", "gcd", "lcm", "arg", "hom",
             "mod", "Pr", "tg", "ctg", "sgn", "limsup", "liminf", "arsinh", "arcosh", "artanh"}

# kind -> (MTEF embellishment above, below or None)
ACCENTS = {"dot": (2, 25), "ddot": (3, 26), "dddot": (4, 27), "ddddot": (24, 28),
           "tilde": (8, 30), "hat": (9, None), "bar": (17, 29), "vec": (11, 33),
           "lvec": (12, 34), "lrvec": (13, 35), "harpoon": (14, 36), "lharpoon": (15, 37),
           "arc": (19, 31), "smile": (20, 32), "dbar": (None, None),
           "check": (None, None), "breve": (None, None), "acute": (None, None),
           "grave": (None, None), "ring": (None, None), "joint": (None, None)}


def is_digits(s):
    """Whether a number is one in every format; other signs in it need the form that text has there."""
    return all(c.isnumeric() or c in ".," for c in s)


def padding(rows):
    """Cells that short rows of a table lack."""
    longest = max(map(len, rows), default=0)
    return sum(longest - len(r) for r in rows)


MAX_SIGNS = 30000       # characters and other single signs of one equation
MAX_PADDING = 20000     # limit on the cells that writers add to short rows of tables
MAX_OPERANDS = 40       # how many operators in a row may each hold the next one as their operand
