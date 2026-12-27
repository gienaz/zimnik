"""Fit the shared cab-side and bonnet panels to the supplied scan.

Source: "Abandoned Soviet Car — IZH-2715" by Mikhail Volkov (@mgv).
https://sketchfab.com/3d-models/abandoned-soviet-car-izh-2715-b97884f0730d42a68c1a6a9a9874159d
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Changes: measure rim symmetry, remove roll/pitch and sample both halves of
selected panels. No ground, van cargo body, wreck deformation or tyre sag.
Rebuild the 13-column half bonnet and door skin table with Python + numpy:
    python tools/scan-profile.py [path/to/abandoned-soviet-car-izh-2715.zip]
The original mesh and image files are neither extracted nor shipped.
"""
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
import json
import sys

import numpy as np


def load_points(path):
    with ZipFile(path) as outer:
        with ZipFile(BytesIO(outer.read("source/Pirozhok-200k-4t.zip"))) as inner:
            obj = inner.read(next(n for n in inner.namelist() if n.lower().endswith(".obj")))
    return np.loadtxt([s[2:] for s in obj.splitlines() if s.startswith(b"v ")])[:, :3].T


def rim_center(x, y, lateral, guess):
    # A rim's axial depth is almost constant on concentric circles, unlike a
    # perished tyre. Fit the innermost 246 scan mm, clipping outliers at 30 mm.
    use = (abs(x-guess) < .312) & (y < -.109) & (y > -.63) & (lateral > .61)
    xs, ys, zs = x[use], y[use], lateral[use]
    candidates = []
    for tx in np.arange(guess-.06, guess+.06, .004):
        for ty in np.arange(-.49, -.38, .004):
            radius = np.hypot(xs-tx, ys-ty)
            valid = radius < .246
            ring = (radius[valid]*66).astype(int)
            mean = np.bincount(ring, zs[valid]) / np.maximum(1, np.bincount(ring))
            error = np.minimum((zs[valid] - mean[ring])**2, .03**2)
            candidates.append((np.mean(error), tx, ty))
    return np.round(min(candidates)[1:], 3)


def aligned_points(path):
    # Scan +X toward bumper, +Y up, +Z passenger. Rear axle then front axle.
    x, y, z = load_points(path)
    lateral = z + 4.55
    rims = np.array([[rim_center(x, y, sign*lateral, guess)
                      for sign in (1, -1)] for guess in (-1.12, 1.508)])
    rear, front = rims.mean(axis=1)
    center, height = rims.mean(axis=(0, 1))
    scale = 2.4 / (front[0] - rear[0])
    slope = (rear[1] - front[1]) / (front[0] - rear[0])
    roll = (rims[:, 1, 1] - rims[:, 0, 1]).mean() / 1.5
    print("Scan hubs [rear, front] x [right, left], scale:", rims, scale)
    return (abs(lateral)*scale,
            .311 + (y-height+slope*(x-center)+roll*lateral)*scale,
            (center-x)*scale)


def sample(path):
    x, y, z = aligned_points(path)
    # Keep the original grille crease and cowl. Retarget by changing span
    # from the derelict's short nose to the white pickup's undamaged panels.
    transverse = np.array([0, 71, 141, 212, 283, 353, 424, 494, 565, 610, 662, 701, 722])
    hood = []
    for depth in [-1750, -1710, -1660, -1570, -1440, -1270, -1100, -970]:
        stripe = (abs(z-depth/1000) < .022) & (y > .65)
        samples = [np.percentile(y[stripe & (abs(x-a/1000) < .016)], 90)
                   for a in transverse]
        # Relative to the intact central shoulder at |x|=212 mm.
        hood.append(np.rint((np.array(samples) - samples[3])*1000).astype(int).tolist())

    # Door sides stay below the handle and above the detached rocker.
    door = []
    for height in (335, 400, 440, 520, 600, 740, 800):
        stripe = (abs(y-height/1000) < .013) & (x > .66) & (z > -.59) & (z < -.12)
        door.append(int(round(np.median(x[stripe])*1000)))
    return dict(halfSpanMM=transverse.tolist(), hoodOffsetMM=hood, doorHalfWidthMM=door)


if __name__ == "__main__":
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home()/"Downloads"/"abandoned-soviet-car-izh-2715.zip"
    result = sample(path)
    out = Path(__file__).resolve().parents[1]/"src"/"pickup"/"scan-profile.json"
    out.write_text(json.dumps(result, ensure_ascii=False) + "\n", encoding="utf-8")
    print(out.name, result)
