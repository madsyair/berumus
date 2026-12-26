"""The name of the product, kept in one place.

To rename: change NAME, run tools/make_menu.py and adapt the two README files."""

NAME = "Berumus"
SITE = "https://github.com/madsyair/berumus"


def folder():
    """Where the extension is installed."""
    import os
    return os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def version():
    import os
    from xml.etree import ElementTree
    root = ElementTree.parse(os.path.join(folder(), "description.xml")).getroot()
    return root.find("{http://openoffice.org/extensions/description/2006}version").get("value")
