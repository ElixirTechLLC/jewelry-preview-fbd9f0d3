#!/usr/bin/env python3
"""Rewrites the blurb and desc of every piece in js/catalog.js with scripts/copy_text.py (watches excepted)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from copy_text import plain_copy

path = os.path.join(os.path.dirname(__file__), "..", "js", "catalog.js")
src = open(path, encoding="utf-8").read()
mark = "window.CATALOG = "
head, body = src.split(mark, 1)
items = json.loads(body.rstrip().rstrip(";"))
for p in items:
    plain_copy(p)
open(path, "w", encoding="utf-8").write(head + mark + json.dumps(items, indent=2, ensure_ascii=False) + ";\n")
print(f"rewrote {sum(1 for p in items if p.get('cat') != 'watches')} of {len(items)} pieces")
