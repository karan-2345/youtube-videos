"""tools/blender/meshes.py -- bake the figures (signed distance fields from figure.py, the Blender look tests) into
compact meshes for the three.js scene.  Runs with Blender's Python (the `bpy` module from PyPI works):

    python tools/blender/meshes.py        -> assets/mesh/{cast,body,pair}.bin + meshes.json

Each .bin is float32 positions (three.js axes: x, z, -y of Blender), float32 normals, float32 'cloth' (1 on the
tunic, 0 on skin; living figure only), then uint32 indices. Blender's axes: z up, the figure faces -y.
"""
import sys, os, json
import glob; sys.path += glob.glob(os.path.join(sys.prefix, 'lib', 'python3*', 'site-packages', 'bpy', '*', 'python', 'lib', 'python3*', 'site-packages'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import figure as F
from figure import cap, ell, smin, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'mesh')


def roughen(P, d, seed=0):
    d = d + .0042 * noise(P, 13, 1 + seed) + .0026 * noise(P, 38, 2 + seed) + .0016 * noise(P, 85, 5 + seed)
    patch = np.clip(noise(P, 9, 6 + seed) + .1, 0, 1)
    d = d + patch * (np.clip(noise(P, 70, 3 + seed) - .35, 0, 1) * .020 + np.clip(noise(P, 26, 4 + seed) - .40, 0, 1) * .030)
    return np.maximum(d, (.004 - P[2]))


def tunic(P):
    """The cloth shell alone (copied from figure.body) so a vertex can be told cloth or skin."""
    x, y, z = P
    tun = cap(P, (0, .10, .12), (0, .118, .30), .158, .142)
    tun = smin(tun, cap(P, (0, .118, .30), (0, .035, .49), .142, .148), .05)
    for s in (-1, 1):
        tun = smin(tun, cap(P, (s*.085, .04, .115), (s*.118, -.16, .315), .12, .082), .06)
        tun = smin(tun, cap(P, (s*.10, .02, .525), (s*.188, -.085, .465), .075, .066), .045)
    for s in (-1, 1):
        tun = smin(tun, cap(P, (s*.132, -.225, .405), (s*.116, -.285, .235), .076, .072), .05)
    tun = smin(tun, cap(P, (-.11, -.215, .37), (.11, -.215, .37), .05, .05), .07)
    tun = smin(tun, cap(P, (-.06, -.23, .33), (.06, -.23, .24), .05, .045), .06)
    return tun


# ---------------------------------------------------------------- the seated adult with a child on the lap
PAIR_WRIST = (-.115, -.275, .335)       # adult's left wrist: the gold bracelet sits here
PAIR_ELBOW = (-.225, -.14, .31)


def pair(P):
    x, y, z = P
    d = cap(P, (0, .07, .14), (0, .06, .30), .14, .125)                                 # torso, a little bowed
    d = smin(d, cap(P, (0, .06, .30), (0, .0, .47), .125, .132), .05)
    for s in (-1, 1):
        d = smin(d, cap(P, (s*.06, .03, .49), (s*.16, .0, .48), .07, .062), .04)        # shoulders
        d = smin(d, cap(P, (s*.07, .06, .12), (s*.10, .02, .12), .11, .10), .05)        # hips
    d = smin(d, cap(P, (0, .01, .50), (0, -.06, .58), .055, .05), .04)                  # neck
    head = ell(P, (0, -.10, .64), (.074, .096, .102))
    head = smin(head, ell(P, (0, -.15, .60), (.05, .056, .06)), .04)
    head = smin(head, cap(P, (0, -.198, .655), (0, -.21, .625), .009, .016), .015)
    for s in (-1, 1):
        head = smin(head, ell(P, (s*.076, -.09, .63), (.012, .022, .033)), .012)
    hair = ell(P, (0, -.08, .675), (.082, .096, .092)) + .0035 * np.sin(95*x + 30*z) * np.sin(80*y + 20*x)
    d = smin(d, smin(head, hair, .012), .03)
    for s in (-1, 1):                                                                    # thighs forward, knees up
        knee = (s*.14, -.36, .21); ank = (s*.12, -.50, .06)
        d = smin(d, cap(P, (s*.10, .0, .12), knee, .09, .058), .045)
        d = smin(d, cap(P, knee, ank, .055, .034), .03)
        d = smin(d, cap(P, ank, (s*.13, -.63, .03), .036, .026), .03)
        d = smin(d, cap(P, ank, (s*.12, -.47, .03), .03, .032), .02)
    for s, el, wr, hand in ((-1, PAIR_ELBOW, PAIR_WRIST, (-.03, -.30, .345)),
                            (1, (.21, -.11, .30), (.10, -.27, .38), (.02, -.27, .41))):
        sh = (s*.165, .0, .475)
        d = smin(d, cap(P, sh, el, .055, .043), .03)
        d = smin(d, cap(P, el, wr, .044, .028), .025)
        d = smin(d, cap(P, wr, hand, .03, .026), .02)
    tun = cap(P, (0, .07, .13), (0, .062, .30), .162, .148)
    tun = smin(tun, cap(P, (0, .062, .30), (0, .005, .46), .148, .152), .05)
    for s in (-1, 1):
        tun = smin(tun, cap(P, (s*.09, .0, .125), (s*.13, -.30, .19), .115, .08), .06)
        tun = smin(tun, cap(P, (s*.10, .01, .495), (s*.19, -.07, .43), .074, .064), .045)
    ang = np.arctan2(x, y + .02)
    fold = np.sin(ang*13 + 16*z + 2.2*np.sin(9*z + 3*x)) * .0065 + np.sin(ang*23 - 25*z + 3*np.sin(14*z)) * .003
    tun = tun + fold * np.clip((.60 - z) * 4, .25, 1)
    d = smin(d, tun, .006)
    # the child, curled across the lap, head on the adult's left arm (a small child: big head, short limbs)
    c = cap(P, (-.11, -.25, .315), (.08, -.27, .305), .085, .075)
    c = smin(c, ell(P, (-.205, -.245, .37), (.066, .074, .068)), .03)
    c = smin(c, ell(P, (-.215, -.24, .40), (.064, .07, .055)) + .003 * np.sin(120*x + 40*z), .015)   # hair
    c = smin(c, cap(P, (.06, -.25, .31), (.20, -.35, .31), .052, .042), .025)         # thighs over the right leg
    c = smin(c, cap(P, (.20, -.35, .31), (.21, -.44, .19), .038, .03), .02)
    c = smin(c, cap(P, (.06, -.30, .31), (.19, -.40, .335), .05, .04), .025)
    c = smin(c, cap(P, (.19, -.40, .335), (.20, -.48, .22), .036, .028), .02)
    c = smin(c, cap(P, (-.07, -.32, .33), (.02, -.37, .30), .03, .024), .02)          # arm
    c = c + np.sin(ang*17 + 30*z) * .003
    return smin(d, c, .012)


def grid(lo, hi, vox):
    n = np.ceil((np.array(hi) - lo) / vox).astype(int)
    ax = [np.float32(lo[i] + vox * np.arange(n[i])) for i in range(3)]
    return np.meshgrid(*ax, indexing="ij", sparse=True)


def mesh(sdf, lo, vox, name, ratio):
    F.LO = np.array(lo); F.VOX = vox
    ob = F.to_mesh(sdf.astype(np.float32), name)
    mod = ob.modifiers.new("dec", "DECIMATE"); mod.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
    me.calc_loop_triangles()
    nv = len(me.vertices)
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    nm = np.empty(nv * 3, np.float32); me.vertices.foreach_get("normal", nm); nm = nm.reshape(-1, 3)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", tri)
    return co, nm, tri.astype(np.uint32)


def save(name, co, nm, tri, cloth=None):
    to3 = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32)
    if cloth is None: cloth = np.zeros(len(co), np.float32)
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(to3(co).tobytes()); f.write(to3(nm).tobytes()); f.write(cloth.astype(np.float32).tobytes()); f.write(tri.tobytes())
    print(name, len(co), "verts", len(tri) // 3, "tris")
    return {"verts": int(len(co)), "tris": int(len(tri) // 3)}


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    meta = {}
    lo, hi, vox = F.LO.copy(), F.HI.copy(), 0.0045
    P = grid(lo, hi, vox)
    smooth = F.body(P)
    meta["cast"] = save("cast", *mesh(roughen(P, smooth), lo, vox, "cast", 0.32))
    co, nm, tri = mesh(np.maximum(smooth, .004 - P[2]), lo, vox, "body", 0.25)
    cl = (tunic((co[:, 0], co[:, 1], co[:, 2])) < .013).astype(np.float32)
    meta["body"] = save("body", co, nm, tri, cl)
    lo2, hi2 = np.array([-.40, -.70, -.03]), np.array([.40, .32, .82])
    P2 = grid(lo2, hi2, vox)
    meta["pair"] = save("pair", *mesh(roughen(P2, pair(P2), 10), lo2, vox, "pair", 0.32))
    b = lambda p: [p[0], p[2], -p[1]]
    meta["pairWrist"] = b(PAIR_WRIST); meta["pairElbow"] = b(PAIR_ELBOW)
    json.dump(meta, open(os.path.join(OUT, "meshes.json"), "w"), indent=1)


main()
