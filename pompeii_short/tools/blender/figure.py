"""Crouching Pompeii figure, built as a signed distance field so the same shape can be
the hollow, the plaster inside it (cut at any fill level) and the finished cast.
Runs inside Blender (uses its bundled numpy and openvdb)."""
import bpy, numpy as np, openvdb
from mathutils import Vector

VOX = 0.0045
LO = np.array([-0.42, -0.66, -0.03])
HI = np.array([0.42, 0.34, 0.95])


def _grid():
    n = np.ceil((HI - LO) / VOX).astype(int)
    ax = [np.float32(LO[i] + VOX * np.arange(n[i])) for i in range(3)]
    return np.meshgrid(*ax, indexing="ij", sparse=True)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def cap(P, a, b, r1, r2):
    """Tapered capsule from a (radius r1) to b (radius r2)."""
    x, y, z = P
    a = np.float32(a); b = np.float32(b); ba = b - a
    t = ((x - a[0]) * ba[0] + (y - a[1]) * ba[1] + (z - a[2]) * ba[2]) / float(ba @ ba)
    t = np.clip(t, 0, 1)
    d = np.sqrt((x - a[0] - t * ba[0]) ** 2 + (y - a[1] - t * ba[1]) ** 2 + (z - a[2] - t * ba[2]) ** 2)
    return d - (r1 + (r2 - r1) * t)


def ell(P, c, r):
    x, y, z = P
    k = np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)
    return (k - 1) * min(r)


def noise(P, f, seed):
    """Random-lattice value noise (no repeating pattern), range about -1..1, f = cells per metre."""
    rs = np.random.RandomState(seed); dims = []; W = []
    for ax in P:
        v = ax.ravel(); u = (v - v[0]) * f + .37; m = int(u[-1]) + 2
        i = u.astype(int); t = u - i; t = t * t * (3 - 2 * t)
        w = np.zeros((len(v), m), np.float32); w[np.arange(len(v)), i] = 1 - t; w[np.arange(len(v)), i + 1] = t
        W.append(w); dims.append(m)
    g = rs.uniform(-1, 1, dims).astype(np.float32)
    g = np.tensordot(W[0], g, (1, 0)); g = np.tensordot(g, W[1], (1, 1)); g = np.tensordot(g, W[2], (1, 1))
    return g.astype(np.float32)


def body(P):
    x, y, z = P
    # torso
    d = cap(P, (0, .10, .13), (0, .115, .30), .135, .120)
    d = smin(d, cap(P, (0, .115, .30), (0, .03, .50), .122, .135), .05)
    for s in (-1, 1):
        d = smin(d, cap(P, (s*.06, .05, .52), (s*.155, .0, .52), .07, .062), .04)     # shoulders
        d = smin(d, cap(P, (s*.07, .06, .11), (s*.10, .02, .12), .115, .10), .05)      # hips
    d = smin(d, cap(P, (0, .02, .53), (0, -.085, .62), .055, .05), .04)                # neck
    # head, bowed
    head = ell(P, (0, -.14, .695), (.075, .098, .105))
    head = smin(head, ell(P, (0, -.185, .64), (.052, .058, .062)), .04)                # jaw
    head = smin(head, cap(P, (0, -.238, .70), (0, -.252, .668), .009, .016), .015)     # nose
    head = smin(head, cap(P, (-.04, -.222, .725), (.04, -.222, .725), .012, .012), .02) # brow
    for s in (-1, 1):
        head = smin(head, ell(P, (s*.077, -.125, .675), (.012, .022, .033)), .012)     # ears
    hair = ell(P, (0, -.118, .722), (.083, .098, .094)) + .0035 * np.sin(95*x + 30*z) * np.sin(80*y + 20*x)
    head = smin(head, hair, .012)
    d = smin(d, head, .03)
    # legs (right knee a little higher than the left)
    for s, kz, ky in ((-1, .405, -.275), (1, .43, -.25)):
        knee = (s*.135, ky, kz); ank = (s*.105, -.315, .065)
        d = smin(d, cap(P, (s*.095, .03, .125), knee, .092, .058), .045)
        d = smin(d, cap(P, knee, ank, .055, .034), .03)
        d = smin(d, cap(P, (s*.128, ky+.04, kz-.11), (s*.112, -.29, .20), .05, .036), .03)  # calf
        d = smin(d, cap(P, ank, (s*.12, -.46, .028), .036, .026), .03)                  # foot
        d = smin(d, cap(P, ank, (s*.10, -.255, .035), .03, .032), .02)                  # heel
        for i in range(5):                                                              # toes
            tx = s*(.088 + .015*i)
            d = smin(d, cap(P, (tx, -.46, .022), (tx + s*.003, -.50 + .009*i, .016), .012, .010 - .0008*i), .010)
    # arms, hands covering the face
    for s, dz in ((-1, 0.0), (1, -.018)):
        sh = (s*.17, -.005, .505); el = (s*.195, -.215, .41+dz); wr = (s*.072, -.315, .585+dz)
        d = smin(d, cap(P, sh, el, .056, .043), .03)
        d = smin(d, cap(P, el, wr, .045, .028), .025)
        pal = (s*.045, -.298, .652+dz)
        d = smin(d, cap(P, wr, pal, .028, .031), .02)
        for i in range(4):
            ox = s*(.022 + .0165*i)
            k1 = (ox, -.304, .672+dz); k2 = (ox*1.02, -.297, .712+dz - .004*abs(i-1.5)); tip = (ox*.98, -.268, .748+dz - .007*abs(i-1.4))
            d = np.minimum(d, smin(cap(P, k1, k2, .0115, .0102), cap(P, k2, tip, .0102, .0088), .004))
        d = smin(d, cap(P, (s*.07, -.292, .632+dz), (s*.094, -.255, .672+dz), .013, .010), .008)  # thumb
    # tunic: a shell over torso, hips and upper thighs with draped folds, and a cloak edge
    tun = cap(P, (0, .10, .12), (0, .118, .30), .158, .142)
    tun = smin(tun, cap(P, (0, .118, .30), (0, .035, .49), .142, .148), .05)
    for s in (-1, 1):
        tun = smin(tun, cap(P, (s*.085, .04, .115), (s*.118, -.16, .315), .12, .082), .06)
        tun = smin(tun, cap(P, (s*.10, .02, .525), (s*.188, -.085, .465), .075, .066), .045)  # sleeve
    for s in (-1, 1):                                                                   # cloth over knees and shins
        tun = smin(tun, cap(P, (s*.132, -.225, .405), (s*.116, -.285, .235), .076, .072), .05)
    tun = smin(tun, cap(P, (-.11, -.215, .37), (.11, -.215, .37), .05, .05), .07)
    tun = smin(tun, cap(P, (-.06, -.23, .33), (.06, -.23, .24), .05, .045), .06)
    ang = np.arctan2(x, y + .02)
    fold = np.sin(ang*13 + 16*z + 2.2*np.sin(9*z + 3*x)) * .0065 + np.sin(ang*23 - 25*z + 3*np.sin(14*z)) * .003
    sag = np.sin(z*42 + 10*np.abs(x) + 6*np.sin(6*y)) * .0045
    tun = tun + fold * np.clip((.60 - z) * 4, .25, 1) + sag * np.clip((y + .1) * 5, 0, 1)
    d = smin(d, tun, .006)
    return d


def field():
    P = _grid()
    d = body(P)
    d = d + .0042 * noise(P, 13, 1) + .0026 * noise(P, 38, 2) + .0016 * noise(P, 85, 5)      # cast roughness
    patch = np.clip(noise(P, 9, 6) + .1, 0, 1)                                                # damage comes in patches
    d = d + patch * (np.clip(noise(P, 70, 3) - .35, 0, 1) * .020 + np.clip(noise(P, 26, 4) - .40, 0, 1) * .030)
    x, y, z = P
    d = np.maximum(d, (.004 - z))                                    # flat on the floor
    return d.astype(np.float32), P


def to_mesh(sdf, name):
    g = openvdb.FloatGrid(1.0)
    g.copyFromArray(sdf)
    g.transform = openvdb.createLinearTransform(VOX)
    pts, tris, quads = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    me = bpy.data.meshes.new(name)
    pts = np.asarray(pts) + LO
    faces = [tuple(int(i) for i in f) for f in quads] + [tuple(int(i) for i in f) for f in tris]
    me.from_pydata(pts.tolist(), [], faces)
    me.update()
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob
