"""Reading, writing and drawing equations.

The work is done by the Rust library that the Word add-in uses too.  Where it cannot run
(another processor or system), the Python modules it was made from do the same.
Trees of the two are different, so take all of these functions from here."""
import os

try:
    if os.environ.get("FORMULAINK_CORE") == "python":       # for tests
        raise ImportError
    from .native import (Picture, coloured, command_names, from_latex, from_mathml,
                         read_equation, system_font, to_asciimath, to_latex, to_mathml,
                         to_omml, to_starmath, uncoloured, write_mtef, write_ole)
    CORE = "rust"
except (ImportError, OSError, AttributeError):      # AttributeError: a damaged library
    from .ast import coloured, uncoloured
    from .files import read_equation
    from .fontdata import system_font
    from .latex import command_names, from_latex, to_latex
    from .markup import to_asciimath, to_mathml
    from .mathml import from_mathml
    from .mtef import write_mtef, write_ole
    from .render import Picture
    from .starmath import to_starmath
    to_omml = None                                  # LibreOffice writes Word equations then
    CORE = "python"

__all__ = ["CORE", "Picture", "coloured", "command_names", "from_latex", "from_mathml",
           "read_equation", "system_font", "to_asciimath", "to_latex", "to_mathml", "to_omml",
           "to_starmath", "uncoloured", "write_mtef", "write_ole"]
