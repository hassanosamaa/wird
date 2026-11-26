"""
ترتيب قصص الأنبياء زمنيًا — with the sections that tell each story.

  python build_timeline.py

Writes indexes/timeline_prophets.json.

The order is the one commonly given in the books of qisas al-anbiya; where
scholars differ on a prophet's place in it (Idris, Ayyub, Dhu al-Kifl,
Yunus, Ilyas, al-Yasa', Shu'ayb) the entry says so in `note` rather than
pretending to a certainty the sources don't have.

The sections come from the data, not from memory:
  story     sections of the related_map theme that narrates the story
            («قصة نوح»، «قصة موسى وفرعون»…)
  mentions  every section whose entities name the prophet (or his people,
            e.g. عاد for Hud), from the enriched file
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from textnorm import norm  # noqa: E402

DISPUTED = 'موضعه في الترتيب مختلف فيه بين أهل العلم'

# (name, names that point at him or his people in entities, theme-name prefixes, note)
PROPHETS = [
    ('آدم', ['آدم'], ['قصة آدم'], None),
    ('إدريس', ['إدريس'], [], 'الأكثر أنه قبل نوح؛ ' + DISPUTED),
    ('نوح', ['نوح', 'قوم نوح'], ['قصة نوح'], None),
    ('هود', ['هود', 'عاد', 'قوم هود'], ['قصة هود'], None),
    ('صالح', ['صالح', 'ثمود', 'قوم صالح'], ['قصة صالح'], None),
    ('إبراهيم', ['إبراهيم'], ['قصة إبراهيم', 'ضيوف إبراهيم'], None),
    ('لوط', ['لوط', 'قوم لوط'], ['قصة لوط'], 'معاصر لإبراهيم'),
    ('إسماعيل', ['إسماعيل'], [], 'ابن إبراهيم'),
    ('إسحاق', ['إسحاق'], [], 'ابن إبراهيم'),
    ('يعقوب', ['يعقوب'], [], 'ابن إسحاق'),
    ('يوسف', ['يوسف'], ['قصة يوسف'], 'ابن يعقوب'),
    ('شعيب', ['شعيب', 'مدين', 'أصحاب مدين', 'أصحاب الأيكة'], ['قصة شعيب'], DISPUTED),
    ('أيوب', ['أيوب'], ['أيوب'], DISPUTED),
    ('ذو الكفل', ['ذا الكفل', 'ذو الكفل'], [], 'في نبوته وموضعه خلاف'),
    ('موسى', ['موسى'], ['قصة موسى'], None),
    ('هارون', ['هارون'], [], 'أخو موسى'),
    ('داود', ['داود'], ['داود وسليمان'], None),
    ('سليمان', ['سليمان'], ['داود وسليمان'], 'ابن داود'),
    ('إلياس', ['إلياس', 'إل ياسين'], [], DISPUTED),
    ('اليسع', ['اليسع'], [], DISPUTED),
    ('يونس', ['يونس', 'ذا النون', 'ذو النون', 'صاحب الحوت', 'قوم يونس'], ['يونس'], DISPUTED),
    ('زكريا', ['زكريا'], ['قصة زكريا'], None),
    ('يحيى', ['يحيى'], ['قصة زكريا'], 'ابن زكريا'),
    ('عيسى', ['عيسى', 'المسيح', 'ابن مريم'], ['مريم وعيسى'], 'خاتم أنبياء بني إسرائيل، وبعده محمد ﷺ'),
]


def main():
    data = json.load(open(os.path.join(HERE, 'quran_sections_enriched.json'), encoding='utf-8'))
    rmap = json.load(open(os.path.join(ROOT, 'assets', 'related_map.json'), encoding='utf-8'))
    meta = {}
    mentions_of = {}
    for s in data['surahs']:
        for sec in s['sections']:
            meta[sec['id']] = {'section': sec['id'], 'surah': s['surah_number'], 'surah_name': s['surah_name'],
                               'from': sec['from'], 'to': sec['to'], 'title': sec['title']}
            for p in (sec.get('entities') or {}).get('persons', []):
                mentions_of.setdefault(norm(p), []).append(sec['id'])

    order = {sid: i for i, sid in enumerate(meta)}
    timeline = []
    for i, (name, aliases, theme_prefixes, note) in enumerate(PROPHETS, 1):
        story_themes = [t for t in rmap['themes'] if any(t.startswith(p) for p in theme_prefixes)]
        story = sorted({sid for t in story_themes for sid in rmap['themes'][t]}, key=order.get)
        if name == 'يوسف':
            # related_map has no «قصة يوسف» theme: the whole of surah 12 is his story.
            story = [sid for sid in meta if sid.startswith('12.')]
        ments = sorted({sid for a in aliases for sid in mentions_of.get(norm(a), [])}, key=order.get)
        timeline.append({
            'order': i,
            'prophet': name,
            'note': note,
            'story_themes': story_themes,
            'story': [meta[s] for s in story],
            'mentions': [meta[s] for s in ments if s not in story],
        })

    out = {
        'description': 'ترتيب قصص الأنبياء زمنيًا على الترتيب المشهور في كتب قصص الأنبياء، مع المقاطع التي تحكي قصة كل نبي (من موضوعات related_map) والمقاطع التي تذكره أو تذكر قومه (من حقل entities). ما اختُلف في موضعه منبَّه عليه في note.',
        'timeline': timeline,
    }
    os.makedirs(os.path.join(HERE, 'indexes'), exist_ok=True)
    with open(os.path.join(HERE, 'indexes', 'timeline_prophets.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    for t in timeline:
        print(t['order'], t['prophet'], 'story', len(t['story']), 'mentions', len(t['mentions']), '|', '، '.join(t['story_themes']))


if __name__ == '__main__':
    main()
