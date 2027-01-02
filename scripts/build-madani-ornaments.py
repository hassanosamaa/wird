"""Takes the drawings in assets/madani into the app, as the paths they are.

    python scripts/build-madani-ornaments.py

Each drawing is one path in one ink, so only the path is kept and the app gives
it the theme's colour. The opening pages' frame is large, and apart: it is read
only when one of those two pages is.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# What MadaniOrnaments.tsx takes each drawing's size to be.
SIZES = {
    'page-corner': '0 0 400 400',
    'page-edge': '0 0 400 100',
    'surah-frame': '0 0 2000 200',
    'opening-frame': '0 0 1400 2400',
}


def path(name):
    with open(os.path.join(ROOT, 'assets', 'madani', name + '.svg'), encoding='utf8') as f:
        svg = f.read()
    box = re.search(r'viewBox="([^"]+)"', svg).group(1)
    found = re.findall(r'<path[^>]*?\sd="([^"]+)"', svg)
    if box != SIZES[name] or len(found) != 1:
        raise SystemExit(f'{name}: expected one path in {SIZES[name]}, found {len(found)} in {box}')
    return found[0]


def write(name, data):
    with open(os.path.join(ROOT, 'src', 'data', name), 'w', encoding='utf8', newline='\n') as f:
        json.dump(data, f, separators=(',', ':'))


write('madani-ornaments.json', {
    'corner': path('page-corner'), 'edge': path('page-edge'), 'surah': path('surah-frame'),
})
write('madani-opening.json', {'frame': path('opening-frame')})
