"""Builds src/data/madani.json: the 604 pages of the Madani mushaf, line by line.

    python scripts/build-madani.py <cache folder>
    python scripts/build-madani.py <cache folder> tajweed

The second builds src/data/madani-tajweed.json, the same mushaf with the
tajweed rules in colour. It is a later print: its lines break elsewhere, and a
few verses fall on the page before or after.

The words and the line each is printed on come from api.quran.com (the 1405H
print, "code_v1"; the coloured one, "code_v2"), and the page fonts are the King
Fahd Complex's own, one a page. Both are kept in the cache folder, so a second run fetches nothing.
Needs fontTools.

A page is { w, b, g, l }:
  w  the width of each line in ems, x1000 (0 where no words are)
  b  the exact size of the page's font file, to know a whole download by
  g  each glyph's own width, for setting the page in larger letters than the
     print's: two characters a glyph, in the order of the lines (see measure)
  l  its lines: null (blank), a surah number (its title), "b" (the basmalah),
     or [surah, ayah, glyphs, ...] with "|" before the verse's number

It stops rather than write anything that does not add up: a verse missing or
out of order, a glyph the page's font lacks, a line of the wrong width.
"""
import json
import os
import sys
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = 'https://verses.quran.foundation/fonts/quran/hafs/'
EDITIONS = {
    'plain': {
        'api': ('https://api.quran.com/api/v4/verses/by_page/{}?words=true'
                '&word_fields=code_v1,line_number,v1_page,text_uthmani&per_page=50&mushaf=2'),
        'font': FONTS + 'v1/ttf/p{}.ttf',
        'code': 'code_v1', 'page': 'v1_page', 'cache': '', 'out': 'madani.json',
    },
    # Only this door of the API knows the lines of this print: /v4 gives the other's.
    'tajweed': {
        'api': ('https://api.quran.com/api/qdc/verses/by_page/{}?words=true'
                '&word_fields=code_v2,line_number,v2_page,text_uthmani&per_page=all&mushaf=19'),
        'font': FONTS + 'v4/colrv1/ttf/p{}.ttf',
        'code': 'code_v2', 'page': 'v2_page', 'cache': '/tajweed', 'out': 'madani-tajweed.json',
    },
}

# Glyphs the source puts at the end of a line that open the next one in print.
# The widths prove it: each pair of lines comes out even once they are moved.
# (page, line): how many glyphs go down.
MOVE_DOWN = {
    'plain': {(177, 11): 1, (443, 12): 1, (454, 11): 1},
    'tajweed': {(254, 6): 1},
}
# The other way about: a line's first glyphs that close the one before.
MOVE_UP = {'plain': {}, 'tajweed': {(92, 13): 1}}


# Printable, and nothing JSON has to escape.
DIGITS = [chr(i) for i in range(35, 127) if chr(i) != '\\']


def measure(em, joined):
    """A glyph's width in 1/600 em, doubled, and odd if no line may break before it."""
    n = round(em * 600) * 2 + joined
    assert n < len(DIGITS) ** 2, em
    return DIGITS[n // len(DIGITS)] + DIGITS[n % len(DIGITS)]


def letters(text):
    return any('\u0621' <= x <= '\u064a' or x == '\u0671' for x in text)


def fetch(job):
    url, path = job
    if os.path.exists(path) and os.path.getsize(path) > 2000:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r, open(path, 'wb') as f:
        f.write(r.read())


def main(cache, name='plain'):
    ed = EDITIONS[name]
    cache += ed['cache']
    jobs = []
    for p in range(1, 605):
        jobs.append((ed['api'].format(p), f'{cache}/pages/{p}.json'))
        jobs.append((ed['font'].format(p), f'{cache}/fonts/p{p}.ttf'))
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(fetch, jobs))

    with open(f'{ROOT}/src/data/ayahCounts.json', encoding='utf8') as f:
        counts = json.load(f)
    expected = [(s + 1, a + 1) for s, n in enumerate(counts) for a in range(n)]

    seen, pages, words = [], [], 0
    for p in range(1, 605):
        with open(f'{cache}/pages/{p}.json', encoding='utf8') as f:
            verses = json.load(f)['verses']
        font_path = f'{cache}/fonts/p{p}.ttf'
        font = TTFont(font_path, lazy=True)
        cmap, hmtx, upm = font.getBestCmap(), font['hmtx'], font['head'].unitsPerEm

        # Each line as a run of (surah, ayah, glyph, is the verse's number, is it held to the one before).
        lines = {}
        for v in verses:
            s, a = map(int, v['verse_key'].split(':'))
            seen.append((s, a))
            # By its digits as well: the source calls the number of 2:181 a word.
            ends = [w for w in v['words'] if w['char_type_name'] == 'end' or w['text_uthmani'].isdigit()]
            assert len(ends) == 1 and v['words'][-1] is ends[0], (p, s, a)
            for w in v['words']:
                assert w[ed['page']] == p, (p, s, a)
                words += 1
                # Drawn in plain outline too: a phone that cannot colour
                # letters shows those, and no word may be missing there.
                assert any(font['glyf'][cmap[ord(g)]].numberOfContours for g in w[ed['code']]), (p, s, a)
                # A word keeps its pause mark, and the last one the verse's number.
                # Two words the source gives as one may still be parted.
                two = sum(map(letters, w['text_uthmani'].split())) > 1
                held, gap = w is ends[0], False
                for g in w[ed['code']]:
                    assert ord(g) in cmap, (p, s, a, hex(ord(g)))
                    assert g == ' ' or unicodedata.bidirectional(g) in ('AL', ''), hex(ord(g))
                    lines.setdefault(w['line_number'], []).append((s, a, g, w is ends[0], held and not (two and gap)))
                    gap = g == ' '
                    held = held or not gap

        for (mp, ml), n in MOVE_DOWN[name].items():
            if mp == p:
                moved = lines[ml][-n:]
                lines[ml] = lines[ml][:-n]
                lines[ml + 1] = moved + lines[ml + 1]
                while lines[ml][-1][2] == ' ':
                    lines[ml].pop()

        for (mp, ml), n in MOVE_UP[name].items():
            if mp == p:
                lines[ml - 1] += lines[ml][:n]
                lines[ml] = lines[ml][n:]

        # The coloured print numbers its two short opening pages from mid-page.
        if p <= 2 and name == 'tajweed':
            lines = {9 - len(lines) + k: lines[i] for k, i in enumerate(sorted(lines))}

        rows, widths, wide = [], [], ''
        for i in range(1, (8 if p <= 2 else 15) + 1):
            run = lines.pop(i, None)
            if run is None:
                rows.append(None)
                widths.append(0)
                continue
            out = []
            for s, a, g, end, _ in run:
                if not out or out[-3:-1] != [s, a]:
                    out += [s, a, '']
                out[-1] += ('|' if end else '') + g
            rows.append(out)
            widths.append(round(sum(hmtx[cmap[ord(g)]][0] for _, _, g, _, _ in run) / upm * 1000))
            wide += ''.join(measure(hmtx[cmap[ord(g)]][0] / upm, held) for _, _, g, _, held in run if g != ' ')
        assert not lines, (p, 'lines past the page', list(lines))
        pages.append({'w': widths, 'b': os.path.getsize(font_path), 'g': wide, 'l': rows})

    assert seen == expected, 'verses missing or out of order'

    # The titles and basmalahs: the blank lines just before each first verse.
    flat = [(p, i) for p, page in enumerate(pages) for i in range(len(page['l']))]
    at = {k: n for n, k in enumerate(flat)}
    for p, page in enumerate(pages):
        for i, row in enumerate(page['l']):
            if not isinstance(row, list):
                continue
            for s, a in zip(row[0::3], row[1::3]):
                first = a == 1 and (i == 0 or not isinstance(page['l'][i - 1], list) or
                                    (s, 1) not in zip(page['l'][i - 1][0::3], page['l'][i - 1][1::3]))
                if not first:
                    continue
                n = at[(p, i)]
                if s not in (1, 9):
                    bp, bi = flat[n - 1]
                    assert pages[bp]['l'][bi] is None, (s, 'no room for the basmalah')
                    pages[bp]['l'][bi] = 'b'
                    n -= 1
                tp, ti = flat[n - 1]
                assert pages[tp]['l'][ti] is None, (s, 'no room for the title')
                pages[tp]['l'][ti] = s
    titles = [r for page in pages for r in page['l'] if isinstance(r, int)]
    assert titles == list(range(1, 115)), titles
    blank = [(p + 1, i + 1) for p, page in enumerate(pages) for i, r in enumerate(page['l']) if r is None]
    assert not blank, blank

    # Every full line of a page is as wide as the others.
    for p, page in enumerate(pages[2:], 3):
        full = sorted(w for w in page['w'] if w)
        mid = full[len(full) // 2]
        for i, w in enumerate(page['w']):
            assert w <= mid * 1.04, (p, i + 1, w, mid)
            if w and w < mid * 0.94:
                row = page['l'][i]
                print(f'  page {p} line {i + 1}: short, {w / mid:.2f} (ends {row[-3]}:{row[-2]})')

    dest = f'{ROOT}/src/data/{ed["out"]}'
    with open(dest, 'w', encoding='utf8', newline='\n') as f:
        json.dump(pages, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(seen)} verses, {words} words, fonts {sum(x["b"] for x in pages) / 2**20:.0f} MB, '
          f'{os.path.getsize(dest) / 1024:.0f} KB written')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:3])
