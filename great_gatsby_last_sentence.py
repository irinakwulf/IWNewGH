"""Print the final sentence of *The Great Gatsby* to standard output.

The sentence is carried as a literal in this module. The script reads no file, no
network resource and no third-party package, so it prints the same line whatever the
working directory and whether or not the novel is present on the machine. Importing
the module defines the names below and prints nothing; only running it prints.
"""

from __future__ import annotations

import sys

__all__ = ["LAST_SENTENCE", "main"]

# The novel's closing sentence, reproduced character for character: two commas, one
# terminal period, no quotation marks, and none of the matter that follows it in a
# printed edition.
LAST_SENTENCE = (
    "So we beat on, boats against the current, borne back ceaselessly into the past."
)


def main() -> int:
    """Write the sentence and one line terminator to standard output; return 0."""
    print(LAST_SENTENCE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
