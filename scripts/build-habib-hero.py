"""
The two layers of the moving cover on the page of «الحبيب… كأنك تراه», from
«assets/habib.jpg»: the land (habib-hero.webp), clear where its sky was and
melting away down its lower part as every cover does (MELT_STOPS in
src/components/Playlist.tsx), and the sky alone (habib-hero-sky.webp), carried
on down behind the hills. src/components/HabibScene.tsx moves them.

    python scripts/build-habib-hero.py
"""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
# The middle of the picture, in the cover's own shape.
LEFT, W, H = 188, 968, 756
# The sky's picture ends behind the land, where the land is still whole.
SKY_H = 330
# The top of the hills and of the cave's mountain, as [across, down] in the original, traced by hand.
SKYLINE = [
    (188, 278), (222, 275), (252, 264), (278, 270), (305, 258), (346, 246), (375, 246),
    (418, 268), (465, 283), (496, 280), (530, 295), (565, 284), (602, 292), (640, 304),
    (668, 299), (690, 305), (728, 302), (759, 290), (790, 284), (850, 288), (862, 262), (885, 238),
    (905, 222), (925, 226), (942, 205), (965, 190), (985, 178), (990, 160), (1012, 138),
    (1045, 116), (1075, 104), (1110, 98), (1130, 91), (1156, 103),
]
SOFT = 6
MELT = [(0, 1), (0.42, 1), (0.56, 0.9), (0.68, 0.68), (0.79, 0.42), (0.89, 0.18), (0.96, 0.05), (1, 0)]


def between(points, x):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return points[-1][1]


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


art = Image.open(ASSETS / 'habib.jpg').convert('RGB').crop((LEFT, 0, LEFT + W, H))
melt = [between(MELT, y / (H - 1)) for y in range(H)]
alpha = Image.new('L', (W, H))
sky = art.crop((0, 0, W, SKY_H))
a, src, out = alpha.load(), art.load(), sky.load()
for x in range(W):
    top = between(SKYLINE, x + LEFT)
    for y in range(H):
        a[x, y] = round(255 * melt[y] * smooth((y - top + SOFT) / SOFT))
    # Below the hills' line, the sky seen well clear of it, turned over.
    last = int(min(between(SKYLINE, min(LEFT + W, max(LEFT, x + LEFT + d))) for d in range(-16, 17, 4))) - SOFT - 8
    for y in range(last + 1, SKY_H):
        k = (y - last) % (2 * last)
        out[x, y] = src[x, last - k if k <= last else k - last]
land = art.copy()
land.putalpha(alpha)
land.save(ASSETS / 'habib-hero.webp', quality=86, method=6)
sky.save(ASSETS / 'habib-hero-sky.webp', quality=86, method=6)
print('built habib-hero.webp habib-hero-sky.webp')
