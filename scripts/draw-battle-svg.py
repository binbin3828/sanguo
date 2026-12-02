#!/usr/bin/env python3
"""Generate and bundle the SVG battle artwork."""

import runpy
from pathlib import Path


if __name__ == "__main__":
    runpy.run_path(str(Path(__file__).with_name("draw-terrain-review.py")), run_name="__main__")
    runpy.run_path(str(Path(__file__).with_name("draw-army-sprite-proposals.py")), run_name="__main__")
    runpy.run_path(str(Path(__file__).with_name("bundle-battle-art.py")), run_name="__main__")
