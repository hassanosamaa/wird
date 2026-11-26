"""
Stage 0: build the reference files from the raw Quran.com API downloads.

  raw/verses_uthmani.json  <- https://api.quran.com/api/v4/quran/verses/uthmani
  raw/chapters.json        <- https://api.quran.com/api/v4/chapters?language=ar

Writes:
  quran_text.json  {"18:1": "<Uthmani text>", ...}   (6236 entries)
  surah_meta.json  {"18": {"name_ar", "place": "مكية|مدنية", "nuzul_order", "ayah_count"}, ...}

No Quran text is typed by hand anywhere in this pipeline: every word the
enriched file shows is read out of quran_text.json.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    with open(os.path.join(HERE, 'raw', 'verses_uthmani.json'), encoding='utf-8') as f:
        verses = json.load(f)['verses']
    with open(os.path.join(HERE, 'raw', 'chapters.json'), encoding='utf-8') as f:
        chapters = json.load(f)['chapters']

    text = {v['verse_key']: v['text_uthmani'] for v in verses}
    assert len(text) == 6236, len(text)

    meta = {}
    for c in chapters:
        meta[str(c['id'])] = {
            'name_ar': c['name_arabic'],
            'place': 'مكية' if c['revelation_place'] == 'makkah' else 'مدنية',
            'nuzul_order': c['revelation_order'],
            'ayah_count': c['verses_count'],
        }
    assert len(meta) == 114

    with open(os.path.join(HERE, 'quran_text.json'), 'w', encoding='utf-8') as f:
        json.dump(text, f, ensure_ascii=False, indent=0)
    with open(os.path.join(HERE, 'surah_meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print('quran_text.json:', len(text), 'ayat')
    print('surah_meta.json:', len(meta), 'surahs')


if __name__ == '__main__':
    main()
