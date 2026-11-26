"""
Check notes/<n>.json before it goes into the enriched file.

  python check_notes.py 18          # one surah
  python check_notes.py all         # every notes file present

Structure
  - surah number matches; thread present; end_to_next_start present (except 114)
  - one-section surahs: surah-level fields only (sections {})
  - no causes of revelation anywhere (removed from the project)
  - every other surah: every section id has an entry; every section but the
    last has flow.relation + flow.type (allowed types); the last has none
  - duas: ayah inside the section, theme from the allowed list
  - entities: lists of strings; tadabbur_question present
  - relation / question / thread lines: no line breaks inside a sentence field

No invention (the rules of the brief)
  - every «quote» in any written field must be found in the Quran text
    (quran_text.json), at either normalisation level (see textnorm.py).
    A quote may use … to skip words.

Exit 0 when clean.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from textnorm import norm, skeleton  # noqa: E402

TYPES = {'تمهيد', 'تفصيل', 'تعقيب', 'مقابلة', 'انتقال', 'استدلال'}
DUA_THEMES = {'رزق', 'هداية', 'ذرية', 'مغفرة', 'كرب', 'غيره'}
QUOTE = re.compile(r'«([^»]+)»')

_cache = {}


def load(p):
    if p not in _cache:
        with open(p, encoding='utf-8') as f:
            _cache[p] = json.load(f)
    return _cache[p]


def quran_corpus():
    if 'q' not in _cache:
        text = load(os.path.join(HERE, 'quran_text.json'))
        joined = ' | '.join(text.values())  # skeleton() drops the spaces, the | keeps ayat apart
        # Both readings of the small letters (see textnorm.py).
        _cache['q'] = (norm(joined), skeleton(joined), norm(joined, True), skeleton(joined, True))
    return _cache['q']


def quote_ok(q, n):
    parts = [p.strip() for p in re.split(r'…|\.\.\.', q) if p.strip()]
    qn, qs, qn2, qs2 = quran_corpus()
    for p in parts:
        a, b = norm(p), skeleton(p)
        if not a:
            continue
        if a in qn or b in qs or a in qn2 or b in qs2:
            continue
        return False
    return True


def strings_in(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from strings_in(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from strings_in(v)


def check(n):
    errors = []
    path = os.path.join(HERE, 'notes', f'{n}.json')
    notes = load(path)
    src = load(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'))
    surah = next(s for s in src['surahs'] if s['surah_number'] == n)
    secs = surah['sections']
    S = notes.get('sections', {})

    if notes.get('surah') != n:
        errors.append(f'surah field {notes.get("surah")} != {n}')
    if not notes.get('thread'):
        errors.append('thread missing')
    if n != 114 and not notes.get('end_to_next_start'):
        errors.append('end_to_next_start missing')

    if len(secs) == 1:
        for sid, e in S.items():
            if e:
                errors.append(f'{sid}: one-section surah must carry no section fields, not {sorted(e)}')
    else:
        ids = [s['id'] for s in secs]
        for sid in S:
            if sid not in ids:
                errors.append(f'{sid}: not a section of surah {n}')
        for i, sec in enumerate(secs):
            sid = sec['id']
            e = S.get(sid)
            if e is None:
                errors.append(f'{sid}: no entry')
                continue
            last = i == len(secs) - 1
            flow = e.get('flow')
            if last and flow:
                errors.append(f'{sid}: last section has a flow')
            if not last:
                if not flow or not flow.get('relation'):
                    errors.append(f'{sid}: flow.relation missing')
                elif '\n' in flow['relation']:
                    errors.append(f'{sid}: flow.relation has a line break')
                if not flow or flow.get('type') not in TYPES:
                    errors.append(f'{sid}: flow.type {flow.get("type") if flow else None!r} not allowed')
            if not e.get('tadabbur_question') or '\n' in e['tadabbur_question']:
                errors.append(f'{sid}: tadabbur_question missing or multi-line')
            ent = e.get('entities', {'persons': [], 'places': []})
            if not isinstance(ent.get('persons'), list) or not isinstance(ent.get('places'), list):
                errors.append(f'{sid}: entities malformed')
            for d in e.get('duas') or []:
                if not sec['from'] <= d.get('ayah', 0) <= sec['to']:
                    errors.append(f'{sid}: dua ayah {d.get("ayah")} outside {sec["from"]}–{sec["to"]}')
                if d.get('theme') not in DUA_THEMES:
                    errors.append(f'{sid}: dua theme {d.get("theme")!r} not allowed')

    for sid, e in S.items():
        if 'asbab_nuzul' in e or 'asbab_source' in e:
            errors.append(f'{sid}: causes of revelation are no longer part of the notes')

    for s in strings_in(notes):
        for q in QUOTE.findall(s):
            if not quote_ok(q, n):
                errors.append(f'quote not found in Quran text: «{q}»')
    return errors


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else 'all'
    nums = (sorted(int(f[:-5]) for f in os.listdir(os.path.join(HERE, 'notes')) if f.endswith('.json'))
            if arg == 'all' else [int(a) for a in sys.argv[1:]])
    bad = 0
    for n in nums:
        errs = check(n)
        if errs:
            bad += 1
            print(f'surah {n}: {len(errs)} problem(s)')
            for e in errs:
                print('   ', e)
    print(f'checked {len(nums)} notes file(s): ' + ('OK' if not bad else f'{bad} with problems'))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
