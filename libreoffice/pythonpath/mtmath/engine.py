"""Reading, writing and drawing equations.

The work is done by the Rust library that the Word add-in uses too.  Where it cannot run
(another processor or system), the Python modules it was made from do the same.
Trees of the two are different, so take all of these functions from here."""
import functools
import logging
import os
import struct

try:
    if os.environ.get("BERUMUS_CORE") == "python":       # for tests
        raise ImportError("BERUMUS_CORE=python")
    from .native import (Picture, coloured, command_names, from_latex, from_mathml,
                         read_equation, system_font, to_asciimath, to_latex, to_mathml,
                         to_omml, to_starmath, uncoloured, write_mtef, write_ole)
    CORE, WHY = "rust", ""
except (ImportError, OSError, AttributeError) as e:     # AttributeError: a damaged library
    CORE, WHY = "python", str(e) or type(e).__name__    # the About window shows it
    logging.getLogger("berumus").warning("The Rust library is not used: %s", WHY)
    from .ast import coloured, signs, uncoloured
    from .chars import MAX_SIGNS
    from .files import read_equation
    from .fontdata import system_font
    from .latex import command_names, from_latex, to_latex
    from .errors import LatexError, MtefError
    from .i18n import tr
    from .markup import to_asciimath, to_mathml
    from .mathml import from_mathml
    from .mtef import write_mtef, write_ole
    from .render import Picture
    from .starmath import to_starmath
    to_omml = None                                  # LibreOffice writes Word equations then

    def _careful(work, kind, damaged):
        """The same function, with one kind of error for whatever is wrong in a document."""
        @functools.wraps(work)
        def run(*args, **look):
            try:
                if signs(args) > MAX_SIGNS:
                    raise kind(tr("the equation is too large"))
                answer = work(*args, **look)
                if signs(answer) > MAX_SIGNS:
                    raise kind(tr("the equation is too large"))
                return answer
            except (LatexError, MtefError):
                raise
            except RecursionError:
                raise kind(tr("formula nested too deeply")) from None
            except (ArithmeticError, LookupError, SyntaxError, ValueError, struct.error) as e:
                logging.getLogger("berumus").info("%s: %r", work.__name__, e)
                raise kind(tr(damaged)) from None
        return run

    _DAMAGED = "the equation data is damaged"
    from_latex = _careful(from_latex, LatexError, _DAMAGED)
    from_mathml = _careful(from_mathml, MtefError, "the MathML text is not well formed")
    read_equation, to_asciimath, to_latex, to_mathml, to_starmath, write_mtef, write_ole = (
        _careful(f, MtefError, _DAMAGED) for f in (
            read_equation, to_asciimath, to_latex, to_mathml, to_starmath, write_mtef, write_ole))

__all__ = ["CORE", "WHY", "Picture", "coloured", "command_names", "from_latex", "from_mathml",
           "read_equation", "system_font", "to_asciimath", "to_latex", "to_mathml", "to_omml",
           "to_starmath", "uncoloured", "write_mtef", "write_ole"]
