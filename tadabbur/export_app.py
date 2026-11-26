"""
Export the slice of the enriched file the app shows, into assets/.

  python export_app.py

Writes assets/tadabbur_flow.json:
  {
    "surahs": {
      "18": {
        "place": "مكية", "nuzul_order": 69,          <- surah_meta.json, all 114
        "thread": "...",                              <- reviewed surahs only
      }
    },
    "sections": { "18.1": { "next": "18.2", "relation": "...", "type": "تفصيل",
                            "question": "..." }, ... }
  }

Place and revelation order come from the reference data for every surah. The
written layer — thread, links, causes of revelation, questions — goes out
only for surahs that have been enriched and reviewed.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'quran_sections_enriched.json')
META = os.path.join(HERE, 'surah_meta.json')
OUT = os.path.join(ROOT, 'assets', 'tadabbur_flow.json')


def main():
    with open(SRC, encoding='utf-8') as f:
        data = json.load(f)
    with open(META, encoding='utf-8') as f:
        meta = json.load(f)

    # How many similar-ayat entries touch each section, for the map's chip.
    sim_count = {}
    sim_path = os.path.join(HERE, 'indexes', 'mutashabihat_index.json')
    if os.path.exists(sim_path):
        with open(sim_path, encoding='utf-8') as f:
            sim = json.load(f)
        for p in sim['similar']:
            for sid in {p['a']['section'], p['b']['section']}:
                sim_count[sid] = sim_count.get(sid, 0) + 1
        for g in sim['identical']:
            for sid in {r['section'] for r in g['ayat']}:
                sim_count[sid] = sim_count.get(sid, 0) + 1

    surahs, sections = {}, {}
    for s in data['surahs']:
        sn = str(s['surah_number'])
        entry = {'place': meta[sn]['place'], 'nuzul_order': meta[sn]['nuzul_order']}
        if s.get('thread'):
            entry['thread'] = s['thread']
        surahs[sn] = entry

        for sec in s['sections']:
            e = {}
            flow = sec.get('flow')
            if flow and flow.get('relation'):
                e.update({'next': flow['next'], 'relation': flow['relation'], 'type': flow['type']})
            if sec.get('tadabbur_question'):
                e['question'] = sec['tadabbur_question']
            if sim_count.get(sec['id']):
                e['similar'] = sim_count[sec['id']]
            if e:
                sections[sec['id']] = e

    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'surahs': surahs, 'sections': sections}, f, ensure_ascii=False, indent=1)
    # The six indexes go to the app as they are, minified.
    idx_out = os.path.join(ROOT, 'assets', 'tadabbur_indexes')
    os.makedirs(idx_out, exist_ok=True)
    for name in sorted(os.listdir(os.path.join(HERE, 'indexes'))):
        if name.endswith('.json') and not name.startswith('khatma_plan_'):
            with open(os.path.join(HERE, 'indexes', name), encoding='utf-8') as f:
                idx = json.load(f)
            with open(os.path.join(idx_out, name), 'w', encoding='utf-8') as f:
                json.dump(idx, f, ensure_ascii=False, separators=(',', ':'))
    print('indexes →', os.path.relpath(idx_out, ROOT), sorted(os.listdir(idx_out)))
    written = sum(1 for v in surahs.values() if 'thread' in v)
    print(f'{os.path.relpath(OUT, ROOT)}: {len(surahs)} surahs (place/order), '
          f'{written} with written layer, {len(sections)} section entries')


if __name__ == '__main__':
    main()
