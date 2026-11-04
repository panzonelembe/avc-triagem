#!/usr/bin/env python3
"""Deriva um export JavaScript float32 sem alterar o export original."""

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend" / "lib" / "stroke-model-export.js"
OUTPUT = ROOT / "frontend" / "lib" / "stroke-model-export-f32.js"
SPLIT = re.compile(
    r"input\[(\d+)\]\s*<\s*([-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?)"
)


def main() -> None:
    if OUTPUT.exists():
        raise FileExistsError(f"Refusing to overwrite existing file: {OUTPUT}")
    source = SOURCE.read_text(encoding="utf-8")
    derived, count = SPLIT.subn(
        lambda match: (
            f"Math.fround(input[{match.group(1)}]) < "
            f"Math.fround({match.group(2)})"
        ),
        source,
    )
    if count == 0:
        raise RuntimeError("No numeric split conditions were found in source export")
    OUTPUT.write_text(derived, encoding="utf-8")
    print(f"Created {OUTPUT.name}; converted {count} split conditions.")


if __name__ == "__main__":
    main()