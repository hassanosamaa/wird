"""
The indexes built from the enriched file alone — no new writing.

  python build_indexes.py

Writes into indexes/:
  entities_index.json  every person / place named in a section → the sections
  duas_index.json      every supplication by theme → section, ayah, its text
                       (text read from quran_text.json)

Names are grouped by their unvowelled form, so «موسى» and «مُوسَىٰ» meet.
"""
import json
import os
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from textnorm import norm  # noqa: E402

THEME_ORDER = ['هداية', 'مغفرة', 'رزق', 'ذرية', 'كرب', 'غيره']


def main():
    data = json.load(open(os.path.join(HERE, 'quran_sections_enriched.json'), encoding='utf-8'))
    text = json.load(open(os.path.join(HERE, 'quran_text.json'), encoding='utf-8'))

    found = {'persons': defaultdict(list), 'places': defaultdict(list)}
    spelling = {'persons': defaultdict(Counter), 'places': defaultdict(Counter)}
    duas = defaultdict(list)

    for s in data['surahs']:
        for sec in s['sections']:
            where = {'section': sec['id'], 'surah': s['surah_number'], 'surah_name': s['surah_name'],
                     'from': sec['from'], 'to': sec['to'], 'title': sec['title']}
            for kind in ('persons', 'places'):
                for name in (sec.get('entities') or {}).get(kind, []):
                    key = norm(name)
                    if not key:
                        continue
                    spelling[kind][key][name] += 1
                    if not found[kind][key] or found[kind][key][-1]['section'] != sec['id']:
                        found[kind][key].append(where)
            for d in sec.get('duas') or []:
                duas[d['theme']].append({
                    **where, 'ayah': d['ayah'],
                    'text': text[f'{s["surah_number"]}:{d["ayah"]}'].strip(),
                })

    def entity_list(kind):
        rows = [{'name': spelling[kind][k].most_common(1)[0][0], 'count': len(v), 'sections': v}
                for k, v in found[kind].items()]
        return sorted(rows, key=lambda r: (-r['count'], r['name']))

    os.makedirs(os.path.join(HERE, 'indexes'), exist_ok=True)
    ent = {
        'description': 'فهرس الأعلام والأماكن المذكورة صراحة في كل مقطع، وقائمة المقاطع التي ذُكر فيها كل منها. مأخوذ من حقل entities في الملف المُثرى.',
        'persons': entity_list('persons'),
        'places': entity_list('places'),
    }
    with open(os.path.join(HERE, 'indexes', 'entities_index.json'), 'w', encoding='utf-8') as f:
        json.dump(ent, f, ensure_ascii=False, indent=1)

    dua = {
        'description': 'الأدعية القرآنية مصنفة بحسب الموضوع، مع المقطع ورقم الآية ونصها العثماني. مأخوذ من حقل duas في الملف المُثرى.',
        'themes': {t: duas[t] for t in THEME_ORDER if duas.get(t)},
    }
    with open(os.path.join(HERE, 'indexes', 'duas_index.json'), 'w', encoding='utf-8') as f:
        json.dump(dua, f, ensure_ascii=False, indent=1)

    print('entities:', len(ent['persons']), 'persons,', len(ent['places']), 'places')
    print('duas:', {t: len(v) for t, v in dua['themes'].items()})


if __name__ == '__main__':
    main()
