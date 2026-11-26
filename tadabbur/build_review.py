"""
A readable review document of everything written, for a person to check.

  python build_review.py            # writes review/مراجعة_التدبر.md

One section per surah: its place / revelation order / thread / how it leads
into the next surah, then every section with its link to the next (and its
type), the fawasil link, entities, duas and the question. Generated from
notes/*.json — edit those, not this file.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def main():
    src = load(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'))
    meta = load(os.path.join(HERE, 'surah_meta.json'))
    out = ['# مراجعة طبقة التدبّر', '',
           'مولَّد من `notes/*.json`. التعديل يكون في ملفات notes، لا هنا.', '',
           '- **المحتوى المكتوب** (المحور، الروابط، الأسئلة، الفواصل، الأعلام، الأدعية): اجتهاد يحتاج مراجعة.', '']
    stats = {'surahs': 0, 'sections': 0, 'duas': 0}
    for s in src['surahs']:
        n = s['surah_number']
        p = os.path.join(HERE, 'notes', f'{n}.json')
        if not os.path.exists(p):
            out += [f'## {n}. سورة {s["surah_name"]} — لم تُكتب بعد', '']
            continue
        notes = load(p)
        m = meta[str(n)]
        stats['surahs'] += 1
        out += [f'## {n}. سورة {s["surah_name"]}',
                f'{m["place"]} · ترتيب النزول {m["nuzul_order"]} · {s["ayah_count"]} آية · {len(s["sections"])} مقطع', '',
                f'**المحور:** {(notes.get("thread") or "—").replace(chr(10), " ")}', '',
                f'**الخاتمة ← افتتاح السورة التالية:** {notes.get("end_to_next_start") or "—"}', '']
        S = notes.get('sections', {})
        for i, sec in enumerate(s['sections']):
            e = S.get(sec['id'], {})
            if len(s['sections']) > 1:
                stats['sections'] += 1
            out.append(f'### {sec["id"]} — {sec["title"]} (الآيات {sec["from"]}–{sec["to"]})')
            f = e.get('flow')
            if f:
                out.append(f'- **الصلة بالتالي ({f.get("type")}):** {f.get("relation")}')
            if e.get('fawasil_link'):
                out.append(f'- **الفواصل:** {e["fawasil_link"]}')
            ent = e.get('entities') or {}
            if ent.get('persons') or ent.get('places'):
                out.append(f'- **الأعلام:** {"، ".join(ent.get("persons") or []) or "—"} · **الأماكن:** {"، ".join(ent.get("places") or []) or "—"}')
            if e.get('duas'):
                stats['duas'] += len(e['duas'])
                out.append('- **الأدعية:** ' + '، '.join(f'آية {d["ayah"]} ({d["theme"]})' for d in e['duas']))
            if e.get('tadabbur_question'):
                out.append(f'- **سؤال التدبّر:** {e["tadabbur_question"]}')
            out.append('')
    out.insert(5, f'**الإحصاء:** {stats["surahs"]} سورة · {stats["sections"]} مقطع مكتوب · {stats["duas"]} دعاء')
    out.insert(6, '')
    os.makedirs(os.path.join(HERE, 'review'), exist_ok=True)
    path = os.path.join(HERE, 'review', 'مراجعة_التدبر.md')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))
    print(path, stats)


if __name__ == '__main__':
    main()
