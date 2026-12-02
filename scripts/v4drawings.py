# The v4 draft enclosure drawings in site/img/: front (screen left dark, the page lays screenshots on it), the same
# front with an empty mood piece, right side, back; transparent background, one scale. front-v4.json: screen, keys and
# the mood piece outline. Drawn by v4.py in openride-notes/enclosure-v3 (V4_DIR= to point elsewhere).
#   python scripts/v4drawings.py site/img
import sys, os, json, re
V4 = os.environ.get("V4_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../openride-notes/enclosure-v3/v4")
sys.path.insert(0, V4); sys.path.insert(0, os.path.dirname(os.path.normpath(V4)))
import v4
from gen import Sheet, P

out = sys.argv[1]
sc, pad = 8.0, 3

def bare(sh):
    s = sh.svg().replace('<rect width="100%" height="100%" fill="#fbfaf7"/>', '')
    return re.sub(r'<text[^>]*>显示区[^<]*</text>', '', s)

# front
w = int(2 * v4.W * sc + 2 * (pad + 2) * sc); h = int((v4.YT - v4.YB) * sc + 2 * pad * sc)
sh = Sheet(w, h); v = (w / 2, pad * sc + v4.YT * sc, sc)
v4.front(sh, v, "s")
open(os.path.join(out, "front-v4.svg"), "w", encoding="utf-8").write(bare(sh))
x0, y1 = P(v, v4.AA[0], v4.AA[1]); x1, y0 = P(v, v4.AA[2], v4.AA[3])
r = lambda a: round(a, 4)
keys = {k: [r(P(v, sx * (v4.W + 0.5), y)[0] / w), r(P(v, 0, y)[1] / h)] for k, (sx, y) in v4.KEYS.items()}
mp = [P(v, *q) for q in v4.mood_poly()]
mx0, mx1 = min(q[0] for q in mp), max(q[0] for q in mp); my0, my1 = min(q[1] for q in mp), max(q[1] for q in mp)
mood = {"x": r(mx0 / w), "y": r(my0 / h), "w": r((mx1 - mx0) / w), "h": r((my1 - my0) / h),
        "path": "M" + " L".join(f"{(a - mx0) / (mx1 - mx0):.4f},{(b - my0) / (my1 - my0):.4f}" for a, b in mp) + " Z"}
json.dump({"w": w, "h": h, "screen": {"x": r(x0 / w), "y": r(y0 / h), "w": r((x1 - x0) / w), "h": r((y1 - y0) / h)}, "keys": keys, "mood": mood},
          open(os.path.join(out, "front-v4.json"), "w"), indent=1)

# the same front with an empty mood piece: the page prints each design on it
v4.retro = lambda sh, view, mp, uid: None
sh = Sheet(w, h); v4.front(sh, v, "b")
open(os.path.join(out, "front-v4-blank.svg"), "w", encoding="utf-8").write(bare(sh))

# side (front to the right) and back, same scale
ws = int((v4.T + 8) * sc + 2 * pad * sc)
sh = Sheet(ws, h); v4.side(sh, (pad * sc + 6 * sc, pad * sc + v4.YT * sc, sc))
open(os.path.join(out, "side-v4.svg"), "w", encoding="utf-8").write(bare(sh))
sh = Sheet(w, h); v4.back(sh, v)
open(os.path.join(out, "back-v4.svg"), "w", encoding="utf-8").write(bare(sh))
print(w, h, ws)
