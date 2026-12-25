"""Write Addons.xcu and Accelerators.xcu from pythonpath/mtmath/menu.py,
and the product name into description.xml."""
import os
import re
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, "pythonpath"))
from mtmath.menu import MENU, SHORTCUTS  # noqa: E402
from mtmath.product import NAME  # noqa: E402

HEAD = ('<?xml version="1.0" encoding="UTF-8"?>\n<oor:component-data '
        'xmlns:oor="http://openoffice.org/2001/registry" '
        'xmlns:xs="http://www.w3.org/2001/XMLSchema" oor:name="%s" '
        'oor:package="org.openoffice.Office">\n')
URL = "service:org.mtmath.Commands?"


def prop(name, value, localised=False):
    return '<prop oor:name="%s" oor:type="xs:string"><value%s>%s</value></prop>\n' % (
        name, ' xml:lang="en-US"' if localised else "", value)


def nodes(items):
    out = ""
    for item in items:
        out += '<node oor:name="%s" oor:op="replace">\n' % item[0]
        if len(item) == 1:
            out += prop("URL", "private:separator")
        elif isinstance(item[2], list):
            out += prop("URL", "") + prop("Title", item[1], True) + \
                '<node oor:name="Submenu">\n%s</node>\n' % nodes(item[2])
        else:
            out += prop("URL", URL + item[2]) + prop("Title", item[1], True) + \
                prop("Target", "_self")
        out += "</node>\n"
    return out


def main():
    with open(os.path.join(HERE, "Addons.xcu"), "w", encoding="utf-8") as f:
        f.write(HEAD % "Addons" + '<node oor:name="AddonUI">\n<node oor:name="OfficeMenuBar">\n'
                '<node oor:name="org.mtmath.menu" oor:op="replace">\n'
                + prop("Title", NAME, True) + prop("Target", "_self")
                + prop("Context", "com.sun.star.text.TextDocument")
                + '<node oor:name="Submenu">\n%s</node>\n</node>\n</node>\n</node>\n'
                  '</oor:component-data>\n' % nodes(MENU))
    keys = "".join('<node oor:name="%s" oor:op="replace">\n%s</node>\n' % (
        key, prop("Command", URL + command, True)) for key, command in SHORTCUTS.items())
    with open(os.path.join(HERE, "Accelerators.xcu"), "w", encoding="utf-8") as f:
        f.write(HEAD % "Accelerators" + '<node oor:name="PrimaryKeys">\n<node oor:name="Modules">\n'
                '<node oor:name="com.sun.star.text.TextDocument" oor:op="fuse">\n'
                + keys + '</node>\n</node>\n</node>\n</oor:component-data>\n')
    path = os.path.join(HERE, "description.xml")
    with open(path, encoding="utf-8") as f:
        text = f.read()
    with open(path, "w", encoding="utf-8") as f:
        f.write(re.sub(r"<display-name>.*?</display-name>",
                       '<display-name><name lang="en">%s</name></display-name>' % NAME, text))


if __name__ == "__main__":
    main()
