"""
Validate a sections file — the original or the enriched one.

  python validate.py                      # the original (assets/quran_memorization_sections.json)
  python validate.py path/to/file.json    # any file with the same structure

Checks:
  1. every section id is unique, and has the form "<surah>.<n>" with the right surah
  2. inside each surah, from/to run 1..ayah_count with no gap and no overlap
  3. each surah's ayah_count matches the reference text (surah_meta.json)
  4. the ayat add up to 6236 (and total_sections matches the sections found)
  5. every flow.next and related[].id points at an id that exists;
     flow.next is the very next section of the same surah; the last section
     of a surah has no flow
  6. for enriched sections: fawasil.endings has one entry per ayah, and
     keys.first_word / keys.last_word are really the first / last word of
     the section in quran_text.json
Exit code 0 when clean, 1 when anything failed.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT = os.path.join(ROOT, 'assets', 'quran_memorization_sections.json')

sys.path.insert(0, HERE)
from quran_words import words_of  # noqa: E402


def main(path):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    meta_path = os.path.join(HERE, 'surah_meta.json')
    text_path = os.path.join(HERE, 'quran_text.json')
    meta = json.load(open(meta_path, encoding='utf-8')) if os.path.exists(meta_path) else None
    text = json.load(open(text_path, encoding='utf-8')) if os.path.exists(text_path) else None

    errors, warnings = [], []
    ids, order = set(), []
    total_ayat = 0
    n_sections = 0

    for s in data['surahs']:
        sn = s['surah_number']
        secs = s['sections']
        n_sections += len(secs)
        if meta and meta[str(sn)]['ayah_count'] != s['ayah_count']:
            errors.append(f'{sn}: ayah_count {s["ayah_count"]} != reference {meta[str(sn)]["ayah_count"]}')
        expect = 1
        for i, sec in enumerate(secs):
            sid = sec['id']
            if sid in ids:
                errors.append(f'{sid}: duplicate id')
            ids.add(sid)
            order.append(sid)
            if sid.split('.')[0] != str(sn):
                errors.append(f'{sid}: id is not in surah {sn}')
            if sec['from'] != expect:
                kind = 'gap' if sec['from'] > expect else 'overlap'
                errors.append(f'{sid}: {kind} — starts at {sec["from"]}, expected {expect}')
            if sec['to'] < sec['from']:
                errors.append(f'{sid}: to < from')
            if sec.get('ayah_count') is not None and sec['ayah_count'] != sec['to'] - sec['from'] + 1:
                errors.append(f'{sid}: ayah_count {sec["ayah_count"]} != to-from+1')
            expect = sec['to'] + 1
        if expect - 1 != s['ayah_count']:
            errors.append(f'{sn}: sections end at {expect - 1}, surah has {s["ayah_count"]}')
        total_ayat += s['ayah_count']

    if total_ayat != 6236:
        errors.append(f'total ayat {total_ayat} != 6236')
    if data.get('total_sections') is not None and data['total_sections'] != n_sections:
        errors.append(f'total_sections {data["total_sections"]} != {n_sections} found')

    # links and enrichment
    enriched = 0
    for s in data['surahs']:
        secs = s['sections']
        for i, sec in enumerate(secs):
            sid = sec['id']
            flow = sec.get('flow')
            last = i == len(secs) - 1
            if flow is not None:
                if last:
                    errors.append(f'{sid}: last section of the surah has a flow')
                elif flow.get('next') != secs[i + 1]['id']:
                    errors.append(f'{sid}: flow.next {flow.get("next")} is not the next section {secs[i + 1]["id"]}')
                if flow.get('next') not in ids:
                    errors.append(f'{sid}: flow.next {flow.get("next")} does not exist')
                if flow.get('type') not in ('تمهيد', 'تفصيل', 'تعقيب', 'مقابلة', 'انتقال', 'استدلال'):
                    errors.append(f'{sid}: flow.type {flow.get("type")!r} not allowed')
            for r in sec.get('related') or []:
                if r['id'] not in ids:
                    errors.append(f'{sid}: related {r["id"]} does not exist')
            if 'fawasil' in sec:
                enriched += 1
                if len(sec['fawasil']['endings']) != sec['to'] - sec['from'] + 1:
                    errors.append(f'{sid}: fawasil.endings has {len(sec["fawasil"]["endings"])} entries for {sec["to"] - sec["from"] + 1} ayat')
            if 'keys' in sec and text:
                first = words_of(text[f'{s["surah_number"]}:{sec["from"]}'])[0]
                last_w = words_of(text[f'{s["surah_number"]}:{sec["to"]}'])[-1]
                if sec['keys']['first_word'] != first or sec['keys']['last_word'] != last_w:
                    errors.append(f'{sid}: keys do not match quran_text.json')
            for d in sec.get('duas') or []:
                if not sec['from'] <= d['ayah'] <= sec['to']:
                    errors.append(f'{sid}: dua ayah {d["ayah"]} outside {sec["from"]}–{sec["to"]}')

    # related_map.json itself: every id it names must be a real section
    rmap_path = os.path.join(ROOT, 'assets', 'related_map.json')
    if os.path.exists(rmap_path):
        rmap = json.load(open(rmap_path, encoding='utf-8'))
        for theme, tids in rmap['themes'].items():
            for t in tids:
                if t not in ids:
                    errors.append(f'related_map theme «{theme}»: {t} does not exist')
        for k, lst in rmap['related'].items():
            if k not in ids:
                errors.append(f'related_map key {k} does not exist')
            for r in lst:
                if r['id'] not in ids:
                    errors.append(f'related_map {k} → {r["id"]} does not exist')

    print(f'file: {os.path.relpath(path, ROOT)}')
    print(f'surahs: {len(data["surahs"])} · sections: {n_sections} · unique ids: {len(ids)} · ayat: {total_ayat}')
    if enriched:
        print(f'enriched sections: {enriched}')
    for w in warnings:
        print('WARN ', w)
    for e in errors:
        print('ERROR', e)
    print('OK — no errors' if not errors else f'FAILED — {len(errors)} error(s)')
    return 0 if not errors else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT))
