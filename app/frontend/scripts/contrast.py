"""Verify design tokens: text pairs >= 4.5:1, UI borders/controls >= 3:1.
Reads the :root / dark blocks from src/styles.css tokens section. Run: uv run python scripts/contrast.py"""
import re, sys, pathlib
css = (pathlib.Path(__file__).parent.parent / "src" / "tokens.css").read_text()

def block(sel_start):
    i = css.index(sel_start); j = css.index("}", i)
    return dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{6})", css[i:j]))

light = block(":root {")
dark = block(':root[data-theme="dark"] {')

def lum(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    c = [x/12.92 if x <= .03928 else ((x+.055)/1.055)**2.4 for x in c]
    return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la+.05)/(lb+.05)

TEXT = [  # (fg, bg)
 ("text","bg"),("text","surface"),("text","surface-2"),("text-muted","bg"),("text-muted","surface"),("text-muted","surface-2"),
 ("accent-text","bg"),("accent-text","surface"),("accent-text","accent-soft"),("on-accent","accent"),
 ("success-text","success-soft"),("warn-text","warn-soft"),("danger-text","danger-soft"),("info-text","info-soft"),
 ("success-text","surface"),("warn-text","surface"),("danger-text","surface"),("info-text","surface"),
 ("text","accent-soft"),("text","success-soft"),("text","danger-soft"),("text","warn-soft"),
 ("on-success","success"),("on-danger","danger"),("on-warn","warn"),
]
UI = [("border-strong","bg"),("border-strong","surface"),("accent","surface"),("accent","bg"),("success","surface"),("warn","surface"),("danger","surface"),("info","surface"),("focus","surface"),("focus","bg"),("bar-track-edge","surface"),("bar-fill","bar-track")]
bad = 0
for name, t in (("light", light), ("dark", dark)):
    print(f"== {name}")
    for kind, pairs, need in (("text", TEXT, 4.5), ("ui", UI, 3.0)):
        for f, b in pairs:
            if f not in t or b not in t: print("  missing", f, b); bad += 1; continue
            r = cr(t[f], t[b]); ok = r >= need
            bad += not ok
            print(f"  {'OK ' if ok else 'FAIL'} {kind:4} {f:14} on {b:13} {r:5.2f} (need {need})")
print("FAILURES:", bad); sys.exit(1 if bad else 0)
