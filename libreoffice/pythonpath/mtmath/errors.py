"""Errors of the equation readers and writers."""


class LatexError(ValueError):
    pass


class MtefError(ValueError):
    pass


class UnsupportedVersion(MtefError):
    """A MathType format older than the one we read."""
