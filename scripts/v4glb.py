# The v4 draft enclosure as a GLB for the site's 3D views (site/img/shell-v4.glb). An appearance model, not production
# CAD: every dimension comes from v4.py in openride-notes/enclosure-v3 (V4_DIR= to point elsewhere). Needs CadQuery and
# trimesh (openride's .toolchain CAD venv):
#   . ../openride/.toolchain/env.sh && "$CAD_VENV/Scripts/python" scripts/v4glb.py site/img/shell-v4.glb
# Parts (node names the page uses): front_shell, back_cover, band (the chin light band), mood, glass, screen, key_K1..K4,
# outlet, outlet_holes, als, mount, usb_cap, screws, and the inside for the exploded view: board, led_0..led_11
# (left to right, the firmware's 12 logical light positions), battery, lcm, gnss (the ceramic patch) with gnss_carrier and gnss_ipex. mm in, metres out; x right, y up,
# z toward the viewer.
import sys, os, math
V4 = os.environ.get("V4_DIR") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../openride-notes/enclosure-v3/v4")
sys.path.insert(0, V4); sys.path.insert(0, os.path.dirname(os.path.normpath(V4)))
import v4
from gen import rrect_pts, offset_closed
import cadquery as cq
import numpy as np
import trimesh

out = sys.argv[1]
W, T, YT, YB, Y_A = v4.W, v4.T, v4.YT, v4.YB, v4.Y_A
BIG = 400.0


def clean(pts):
    o = []
    for p in pts:
        if not o or math.dist(p, o[-1]) > 1e-3: o.append((float(p[0]), float(p[1])))
    if math.dist(o[0], o[-1]) < 1e-3: o.pop()
    return o


def prism(pts, z0, z1):
    return cq.Workplane("XY").workplane(offset=z0).polyline(clean(pts)).close().extrude(z1 - z0)


def box(x0, y0, z0, x1, y1, z1):
    return cq.Workplane("XY").box(x1 - x0, y1 - y0, z1 - z0, centered=False).translate((x0, y0, z0))


def disc(x, y, r, z0, z1):
    return cq.Workplane("XY").workplane(offset=z0).center(x, y).circle(r).extrude(z1 - z0)


_, full, _ = v4.outline()
prof, zb = v4.side_profile()
side = cq.Workplane("YZ").polyline(clean([(y, z) for z, y in prof])).close().extrude(W + 5, both=True)
outer = prism(full, 0, T).intersect(side)

band_zone = box(-BIG, -BIG, v4.Z_BLK, BIG, Y_A, BIG)
band = outer.intersect(band_zone)
back_cover = outer.intersect(box(-BIG, -BIG, -1, BIG, BIG, v4.BACK))
front = outer.cut(box(-BIG, -BIG, -1, BIG, BIG, v4.BACK)).cut(band_zone)
# hollow: 2 mm walls, front wall 1.8 (the mood piece and the glass sit in pockets in it); open onto the band's top face
cav = prism(offset_closed(full, v4.SIDE_WALL), v4.BACK - 0.01, T - 1.8).intersect(box(-BIG, Y_A, -1, BIG, YT - v4.TOP_WALL, BIG))
front = front.cut(cav)
G, O = v4.GLASS, v4.OPEN
c = v4.POCKET_CLR
front = front.cut(prism(rrect_pts(G[0] - c, G[1] - c, G[2] + c, G[3] + c, 0.5), T - 1.8 - 0.01, T - v4.LIP))
front = front.cut(prism(rrect_pts(*O, 0.6), T - v4.LIP - 0.01, T + 1))
# the opening's edge, broken by EDGE_R as in the drawing
e = v4.EDGE_R
for k, d in ((1.0, 0.25), (0.5, 0.5)):   # two steps read as a broken edge
    front = front.cut(prism(rrect_pts(O[0] - e * k, O[1] - e * k, O[2] + e * k, O[3] + e * k, 0.6 + 0.8 * k), T - d, T + 1))
mood_p = v4.mood_poly()
front = front.cut(prism(offset_closed(mood_p, -0.15), T - 1.2, T + 1))
mood = prism(mood_p, T - 1.2, T - 0.05)
# ambient light window on the centre line under the screen
ax, ay = v4.ALS
front = front.cut(disc(ax, ay, 1.0, T - 0.8, T + 1))
als = disc(ax, ay, 1.0, T - 0.8, T - 0.6)

glass = prism(rrect_pts(*G, 0.5), v4.Z_GLASS1 - v4.TP_T, v4.Z_GLASS1)
AA = v4.AA
screen = prism(rrect_pts(*AA, 0.3), v4.Z_GLASS1, v4.Z_GLASS1 + 0.02)


def stadium_x(x0, x1, y, z, ln, d):   # a 12 x 6 key or grille on a side wall, x0..x1 across the wall
    return cq.Workplane("YZ").workplane(offset=x0).center(y, z).slot2D(ln, d, 0).extrude(x1 - x0)


keys = {}
for name, (sx, yk) in v4.KEYS.items():
    x0, x1 = (W - 0.3, W + 1.0) if sx > 0 else (-W - 1.0, -W + 0.3)
    keys["key_" + name] = stadium_x(x0, x1, yk, v4.KEY_Z, 12, 6)
oy = v4.OUTLET_Y
front = front.cut(stadium_x(W - 0.3, W + 1, oy, v4.KEY_Z, 12, 6))
outlet = stadium_x(W - 0.3, W - 0.1, oy, v4.KEY_Z, 12, 6)
holes = None
for i in range(5):
    for j in range(2):
        h = cq.Workplane("YZ").workplane(offset=W - 0.35).center(oy - 4.0 + 2.0 * i, v4.KEY_Z - 1.3 + 2.6 * j).circle(0.5).extrude(0.3)
        outlet = outlet.cut(cq.Workplane("YZ").workplane(offset=W - 0.2).center(oy - 4.0 + 2.0 * i, v4.KEY_Z - 1.3 + 2.6 * j).circle(0.5).extrude(1))
        holes = h if holes is None else holes.union(h)

# back: Garmin quarter-turn mount, two screws, USB-C plug cover with its tether
my = v4.MOUNT_Y
mount = disc(0, my, 10.0, -2.2, 0.01).union(disc(0, my, 7.0, -4.5, -2.2))
for sx in (-1, 1):
    mount = mount.union(box(min(sx * 5.0, sx * 13.0), my - 4.5, -4.5, max(sx * 5.0, sx * 13.0), my + 4.5, -3.2))
screws = None
for sx in (-1, 1):
    back_cover = back_cover.cut(disc(sx * v4.SCREW[0], v4.SCREW[1], 2.1, -1, 0.6))
    s = disc(sx * v4.SCREW[0], v4.SCREW[1], 1.9, 0.6, 0.75)
    screws = s if screws is None else screws.union(s)
ux, uy = v4.USB
usb = prism(rrect_pts(-v4.CAP_W / 2, uy - v4.CAP_H / 2, v4.CAP_W / 2, uy + v4.CAP_H / 2, 2.5), -0.9, 0.01)
usb = usb.union(box(-1.2, uy - v4.CAP_H / 2 - 4.0, -0.6, 1.2, uy - v4.CAP_H / 2, 0.01))
usb = usb.union(disc(0, uy - v4.CAP_H / 2 - 4.6, 1.1, -0.6, 0.01))

# inside
board = box(-v4.BOARD_HW, v4.BOARD_EDGE, v4.Z_PCB0, v4.BOARD_HW, v4.GFPC[1] - 3.0, v4.Z_PCB1).intersect(cav)   # the chin corners' fillets cut into it
B = v4.BAT
battery = box(B[0], B[1], v4.BACK + v4.FOAM, B[2], B[3], v4.BACK + v4.FOAM + v4.BATT_T)
L = v4.LCM
lcm = box(L[0], L[1], v4.Z_LCM0, L[2], L[3], v4.Z_LCM0 + v4.LCM_T)
# GNSS: Hongxin HXT182122TC-A patch (18x18x2 L5 under 12x12x2 L1) facing out under the mood piece, on a 24x18x0.8
# carrier with its IPEX socket beside the patch (the coax runs down to the board, not modelled)
F = v4.GFPC
gy, gz = (F[1] + F[3]) / 2, T - 1.9
gnss = box(-9, gy - 9, gz - 4.0, 9, gy + 9, gz - 2.0).union(box(-6, gy - 6, gz - 2.0, 6, gy + 6, gz))
gnss_carrier = box(-12, gy - 9, gz - 4.8, 12, gy + 9, gz - 4.0)
gnss_ipex = box(9.5, gy - 1.5, gz - 4.0, 12, gy + 1.5, gz - 2.75)
leds = {f"led_{i}": box(x - 1.0, v4.BOARD_EDGE, 11.2, x + 1.0, v4.BOARD_EDGE + 0.9, 12.0)
        for i, x in enumerate(-W + 6 + k * (2 * W - 12) / 11 for k in range(12))}

LINEN, LINEN_D = "#ece6d8", "#d9d1bf"
parts = [("front_shell", front, LINEN), ("back_cover", back_cover, "#e4ddcd"), ("band", band, "#3d4048"), ("mood", mood, "#b4472a"),
         ("glass", glass, "#0e1013"), ("screen", screen, "#1e2630"), *[(k, v, LINEN_D) for k, v in keys.items()],
         ("outlet", outlet, "#d3cab5"), ("outlet_holes", holes, "#3a3631"), ("als", als, "#2b2f36"), ("mount", mount, LINEN_D),
         ("usb_cap", usb, "#3a3a3a"), ("screws", screws, "#8a8a88"), ("board", board, "#2f6f4f"),
         *[(k, v, "#f0b030") for k, v in leds.items()], ("battery", battery, "#c9b98f"), ("lcm", lcm, "#2a3240"), ("gnss", gnss, "#d8cdb8"), ("gnss_carrier", gnss_carrier, "#2f6f4f"), ("gnss_ipex", gnss_ipex, "#b8b8b4")]

sc = trimesh.Scene()
for name, wp, col in parts:
    v, t = wp.val().tessellate(0.04, 0.2)
    m = trimesh.Trimesh(np.array([(p.x, p.y, p.z) for p in v]) / 1000, np.array(t), process=True)
    rgb = [int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    m.visual = trimesh.visual.TextureVisuals(material=trimesh.visual.material.PBRMaterial(
        name=name, baseColorFactor=[*rgb, 1.0], metallicFactor=0.0, roughnessFactor=0.7))
    sc.add_geometry(m, node_name=name, geom_name=name)
sc.export(out)
back = trimesh.load(out)
assert sorted(back.geometry) == sorted(n for n, _, _ in parts), "GLB parts differ"
bad = [n for n, g in back.geometry.items() if not g.is_watertight]
print(f"{out}: {len(back.geometry)} parts, {os.path.getsize(out) // 1024} KB, bounds mm {np.round(back.bounds * 1000, 2).tolist()}"
      + (f", not closed: {bad}" if bad else ""))
