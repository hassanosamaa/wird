"""
Build quran_sections_enriched.json from the original sections file.

  python enrich.py            # every surah that has a notes/<n>.json

What is computed here (never typed by hand):
  place              from surah_meta.json (Quran.com chapters API)
  nuzul_order        from surah_meta.json
  related            merged as-is from assets/related_map.json
  fawasil.endings    the last word of each ayah, from quran_text.json
  keys               first word of the section's first ayah, last word of its last
  flow.next          the next section id in the same surah

What comes from notes/<surah>.json (written per surah, reviewed by a person):
  thread, end_to_next_start, and per section:
  flow.relation, flow.type, fawasil.link, entities, duas, tadabbur_question

The original id/from/to/title/ayah_count are copied untouched. Surahs with
no notes file yet are copied unchanged. The file is written after each surah.
"""
import copy
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from quran_words import words_of  # noqa: E402

SRC = os.path.join(ROOT, 'assets', 'quran_memorization_sections.json')
RMAP = os.path.join(ROOT, 'assets', 'related_map.json')
OUT = os.path.join(HERE, 'quran_sections_enriched.json')

SECTION_KEYS = ('flow', 'related', 'place', 'fawasil',
                'entities', 'duas', 'tadabbur_question', 'keys')


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def save(data):
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


def enrich_surah(surah, notes, text, meta, rmap):
    sn = surah['surah_number']
    m = meta[str(sn)]
    surah['thread'] = notes.get('thread')
    surah['nuzul_order'] = m['nuzul_order']
    surah['end_to_next_start'] = notes.get('end_to_next_start')

    secs = surah['sections']
    if len(secs) == 1:
        # One-section surahs carry only the surah-level fields.
        return
    for i, sec in enumerate(secs):
        n = notes['sections'].get(sec['id'], {})
        ayat = [text[f'{sn}:{a}'] for a in range(sec['from'], sec['to'] + 1)]

        if i < len(secs) - 1:
            f = n.get('flow') or {}
            sec['flow'] = {
                'next': secs[i + 1]['id'],
                'relation': f.get('relation'),
                'type': f.get('type'),
            }
        sec['related'] = rmap['related'].get(sec['id'], [])
        sec['place'] = m['place']
        sec['fawasil'] = {
            'endings': [words_of(a)[-1] for a in ayat],
            'link': n.get('fawasil_link'),
        }
        sec['entities'] = n.get('entities') or {'persons': [], 'places': []}
        sec['duas'] = n.get('duas') or []
        sec['tadabbur_question'] = n.get('tadabbur_question')
        sec['keys'] = {
            'first_word': words_of(ayat[0])[0],
            'last_word': words_of(ayat[-1])[-1],
        }
        # Field order: the original fields first, then the new ones.
        for k in SECTION_KEYS:
            if k in sec:
                sec[k] = sec.pop(k)


def main():
    data = copy.deepcopy(load(SRC))
    text = load(os.path.join(HERE, 'quran_text.json'))
    meta = load(os.path.join(HERE, 'surah_meta.json'))
    rmap = load(RMAP)

    notes_dir = os.path.join(HERE, 'notes')
    done = []
    for surah in data['surahs']:
        p = os.path.join(notes_dir, f'{surah["surah_number"]}.json')
        if not os.path.exists(p):
            continue
        enrich_surah(surah, load(p), text, meta, rmap)
        save(data)  # after each surah
        done.append(surah['surah_number'])
    save(data)
    print('enriched surahs:', done)


if __name__ == '__main__':
    main()
