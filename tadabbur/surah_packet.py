"""
Everything needed to write notes/<n>.json, on one page.

  python surah_packet.py 18 19 20    # writes packets/<n>.md

Prints: the surah's meta, how the previous surah ends and the next begins,
every section with its full Uthmani text (numbered ayat), its related_map
links.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)



def main(n: int):
    text = json.load(open(os.path.join(HERE, 'quran_text.json'), encoding='utf-8'))
    meta = json.load(open(os.path.join(HERE, 'surah_meta.json'), encoding='utf-8'))
    src = json.load(open(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'), encoding='utf-8'))
    rmap = json.load(open(os.path.join(ROOT, 'assets', 'related_map.json'), encoding='utf-8'))
    surah = next(s for s in src['surahs'] if s['surah_number'] == n)
    m = meta[str(n)]

    out = [f'# سورة {surah["surah_name"]} ({n}) — {m["place"]} · ترتيب النزول {m["nuzul_order"]} · {surah["ayah_count"]} آية · {len(surah["sections"])} مقطع']
    if n > 1:
        pc = meta[str(n - 1)]['ayah_count']
        out.append(f'\n## آخر السورة السابقة ({n - 1}:{pc})\n{text[f"{n - 1}:{pc}"]}')
    if n < 114:
        out.append(f'\n## أول السورة التالية ({n + 1})')
        for a in range(1, min(4, meta[str(n + 1)]['ayah_count']) + 1):
            out.append(f'{n + 1}:{a} {text[f"{n + 1}:{a}"]}')

    for sec in surah['sections']:
        rel = rmap['related'].get(sec['id'], [])
        themes = sorted({t for r in rel for t in r['themes']})
        out.append(f'\n## {sec["id"]} — {sec["title"]} (الآيات {sec["from"]}–{sec["to"]})')
        if rel:
            out.append(f'related_map: {len(rel)} روابط · المواضيع: {"، ".join(themes)}')
        for a in range(sec['from'], sec['to'] + 1):
            out.append(f'{a}. {text[f"{n}:{a}"]}')

    os.makedirs(os.path.join(HERE, 'packets'), exist_ok=True)
    path = os.path.join(HERE, 'packets', f'{n}.md')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))
    print(path, len(out), 'lines')


if __name__ == '__main__':
    for a in sys.argv[1:]:
        main(int(a))
