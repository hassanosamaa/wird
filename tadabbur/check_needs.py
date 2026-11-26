"""
Check indexes/needs_index.json.

  python check_needs.py

- the nine states are present, each with 5–10 entries
- every entry names a real section id and gives a one-line `why`
- no section twice under the same state
- every «quote» in a `why` is found in the Quran text (as check_notes.py)
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from check_notes import quote_ok  # noqa: E402

STATES = ['حزن', 'قلق', 'ذنب وتوبة', 'ضيق رزق', 'خوف', 'شكر', 'صبر', 'مرض', 'فقد']
QUOTE = re.compile(r'«([^»]+)»')


def main():
    src = json.load(open(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'), encoding='utf-8'))
    ids = {sec['id'] for s in src['surahs'] for sec in s['sections']}
    d = json.load(open(os.path.join(HERE, 'indexes', 'needs_index.json'), encoding='utf-8'))
    errs = []
    states = d.get('states', {})
    for st in STATES:
        rows = states.get(st)
        if rows is None:
            errs.append(f'state «{st}» missing')
            continue
        if not 5 <= len(rows) <= 10:
            errs.append(f'«{st}»: {len(rows)} entries (need 5–10)')
        seen = set()
        for r in rows:
            sid = r.get('section')
            if sid not in ids:
                errs.append(f'«{st}»: section {sid} does not exist')
            if sid in seen:
                errs.append(f'«{st}»: {sid} twice')
            seen.add(sid)
            why = r.get('why') or ''
            if not why or '\n' in why:
                errs.append(f'«{st}» {sid}: why missing or multi-line')
            for q in QUOTE.findall(why):
                surah = int(str(sid).split('.')[0]) if sid in ids else 1
                if not quote_ok(q, surah):
                    errs.append(f'«{st}» {sid}: quote not in Quran text: «{q}»')
    for st in states:
        if st not in STATES:
            errs.append(f'unexpected state «{st}»')
    for e in errs:
        print('ERROR', e)
    print('needs_index: ' + ('OK' if not errs else f'{len(errs)} problem(s)'))
    return 1 if errs else 0


if __name__ == '__main__':
    sys.exit(main())
