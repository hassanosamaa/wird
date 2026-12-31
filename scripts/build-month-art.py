"""The hijri months' pictures: assets/موسم الهجرى/<month>.png -> assets/months/01..12.webp

    python scripts/build-month-art.py [months by number, all by default]

Each is trimmed and stood on the foot of the same square, so every month sits
on one line.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'موسم الهجرى'
OUT = ROOT / 'assets' / 'months'
SIZE = 420
MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
          'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']

OUT.mkdir(exist_ok=True)
for month in [int(a) for a in sys.argv[1:]] or range(1, 13):
    im = Image.open(SRC / f'{MONTHS[month - 1]}.png').convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    k = min(SIZE / im.width, SIZE / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    out.paste(im, ((SIZE - im.width) // 2, SIZE - im.height))
    out.save(OUT / f'{month:02}.webp', quality=86, method=6)
