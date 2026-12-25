"""Starts a LibreOffice of its own (own profile, no window) for the checkers; run with the Python that has uno."""
import os
import signal
import subprocess
import time

import uno
from com.sun.star.beans import PropertyValue


def prop(name, value):
    return PropertyValue(Name=name, Value=value)


class Office:
    def __init__(self, folder):
        self.pipe = "fi%d" % os.getpid()
        self.process = subprocess.Popen(
            ["soffice", "--headless", "--norestore", "--nologo", "-env:UserInstallation=file://%s/profile" % folder,
             "--accept=pipe,name=%s;urp;" % self.pipe], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

    def __enter__(self):
        local = uno.getComponentContext()
        resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
        for _ in range(120):
            try:
                self.ctx = resolver.resolve("uno:pipe,name=%s;urp;StarOffice.ComponentContext" % self.pipe)
                self.desktop = self.service("com.sun.star.frame.Desktop")
                return self
            except Exception:
                time.sleep(.25)
        raise RuntimeError("LibreOffice did not start")

    def service(self, name):
        return self.ctx.ServiceManager.createInstanceWithContext(name, self.ctx)

    def open(self, url, **properties):
        return self.desktop.loadComponentFromURL(url, "_blank", 0, (prop("Hidden", True),) + tuple(prop(k, v) for k, v in properties.items()))

    def __exit__(self, *error):
        try:
            self.desktop.terminate()
        except Exception:
            pass
        try:
            self.process.wait(8 if not error[0] else .3)
        except subprocess.TimeoutExpired:
            pass
        try:                            # the launcher's child too
            os.killpg(self.process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        self.process.wait()
