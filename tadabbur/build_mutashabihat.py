"""
فهرس المتشابهات اللفظية — computed from the Quran text alone.

  python build_mutashabihat.py

Writes indexes/mutashabihat_index.json:
  identical  ayat that are word-for-word the same in more than one place
             (after removing vowel marks), grouped
  similar    pairs of different ayat that share most of their words in the
             same order — the ones a memoriser mixes up — with the exact
             words found only in one or the other, in Uthmani script

Nothing here is typed by hand: every word is read from quran_text.json, and
the comparison is mechanical (textnorm.norm on each word, difflib on the
word sequences). Very short ayat (under 4 words) only enter as identical
repeats, since two-word ayat match by accident.
"""
import difflib
import json
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from quran_words import words_of  # noqa: E402
from textnorm import norm  # noqa: E402

MIN_WORDS = 4       # shortest ayah that can enter a "similar" pair
SHINGLE = 3         # candidate pairs must share a run of this many words…
MAX_POSTING = 40    # …that is not one of the Quran's commonest phrases
MIN_RATIO = 0.72    # «قوي»: how alike two ayat must be (difflib ratio on words)
MIN_SHARED = 4      # and the longest common run, in words
PART_RATIO = 0.55   # «جزئي»: long ayat (PART_WORDS+) that share PART_COMMON words
PART_WORDS = 8      #   in order but part ways — the ones that start alike and
PART_COMMON = 6     #   then continue differently


def section_of_map():
    src = json.load(open(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'), encoding='utf-8'))
    m = {}
    for s in src['surahs']:
        for sec in s['sections']:
            for a in range(sec['from'], sec['to'] + 1):
                m[f'{s["surah_number"]}:{a}'] = sec['id']
    return m, {s['surah_number']: s['surah_name'] for s in src['surahs']}


def main():
    text = json.load(open(os.path.join(HERE, 'quran_text.json'), encoding='utf-8'))
    sec_of, names = section_of_map()
    keys = list(text.keys())
    words = {k: words_of(text[k]) for k in keys}
    normw = {k: [norm(w) for w in words[k]] for k in keys}
    joined = {k: ' '.join(normw[k]) for k in keys}

    def ref(k):
        s, a = k.split(':')
        return {'ayah': k, 'surah_name': names[int(s)], 'section': sec_of[k], 'text': text[k].strip()}

    # 1. identical ayat
    groups = defaultdict(list)
    for k in keys:
        groups[joined[k]].append(k)
    identical = [
        {'count': len(v), 'ayat': [ref(k) for k in v]}
        for v in groups.values() if len(v) > 1
    ]
    identical.sort(key=lambda g: -g['count'])
    identical_set = {frozenset(g) for g in (v for v in groups.values() if len(v) > 1)}

    # 2. candidate pairs: share a not-too-common run of SHINGLE words
    posting = defaultdict(set)
    for k in keys:
        w = normw[k]
        if len(w) < MIN_WORDS:
            continue
        for i in range(len(w) - SHINGLE + 1):
            posting[tuple(w[i:i + SHINGLE])].add(k)
    cand = set()
    for ks in posting.values():
        if 1 < len(ks) <= MAX_POSTING:
            ks = sorted(ks, key=keys.index)
            for i in range(len(ks)):
                for j in range(i + 1, len(ks)):
                    cand.add((ks[i], ks[j]))

    similar = []
    for a, b in cand:
        if joined[a] == joined[b]:
            continue  # already in identical
        wa, wb = normw[a], normw[b]
        sm = difflib.SequenceMatcher(None, wa, wb, autojunk=False)
        ratio = sm.ratio()
        longest = sm.find_longest_match(0, len(wa), 0, len(wb)).size
        common = sum(bl.size for bl in sm.get_matching_blocks())
        if ratio >= MIN_RATIO and longest >= MIN_SHARED:
            level = 'قوي'
        elif (ratio >= PART_RATIO and common >= PART_COMMON
              and len(wa) >= PART_WORDS and len(wb) >= PART_WORDS):
            level = 'جزئي'
        else:
            continue
        only_a, only_b = [], []
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag in ('replace', 'delete'):
                only_a.append(' '.join(words[a][i1:i2]))
            if tag in ('replace', 'insert'):
                only_b.append(' '.join(words[b][j1:j2]))
        similar.append({
            'score': round(ratio, 3),
            'level': level,
            'shared_words': common,
            'a': ref(a), 'b': ref(b),
            'only_in_a': only_a, 'only_in_b': only_b,
            'same_surah': a.split(':')[0] == b.split(':')[0],
        })
    order = {k: i for i, k in enumerate(keys)}
    similar.sort(key=lambda p: (order[p['a']['ayah']], order[p['b']['ayah']]))

    # per-ayah lookup: which other ayat each one is confused with
    by_ayah = defaultdict(list)
    for p in similar:
        by_ayah[p['a']['ayah']].append(p['b']['ayah'])
        by_ayah[p['b']['ayah']].append(p['a']['ayah'])
    for g in identical:
        ks = [r['ayah'] for r in g['ayat']]
        for k in ks:
            by_ayah[k] += [x for x in ks if x != k]

    out = {
        'description': 'فهرس المتشابهات اللفظية: آيات متطابقة حرفيًا في أكثر من موضع، وأزواج آيات متقاربة اللفظ مع الكلمات التي تفرق بينها. محسوب آليًا من النص العثماني (Quran.com) دون تدخل يدوي.',
        'method': {
            'identical': 'تطابق كلمات الآيتين بعد حذف الحركات والعلامات',
            'similar_strong': f'«قوي»: نسبة تشابه الكلمات ≥ {MIN_RATIO} وأطول تتابع مشترك ≥ {MIN_SHARED} كلمات، والآية {MIN_WORDS} كلمات فأكثر',
            'similar_partial': f'«جزئي»: نسبة ≥ {PART_RATIO} و{PART_COMMON} كلمات مشتركة بالترتيب على الأقل، وكل آية {PART_WORDS} كلمات فأكثر',
        },
        'counts': {'identical_groups': len(identical), 'similar_pairs': len(similar),
                   'strong': sum(p['level'] == 'قوي' for p in similar),
                   'partial': sum(p['level'] == 'جزئي' for p in similar),
                   'ayat_involved': len(by_ayah)},
        'identical': identical,
        'similar': similar,
        'by_ayah': {k: sorted(set(v), key=order.get) for k, v in sorted(by_ayah.items(), key=lambda kv: order[kv[0]])},
    }
    os.makedirs(os.path.join(HERE, 'indexes'), exist_ok=True)
    path = os.path.join(HERE, 'indexes', 'mutashabihat_index.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(path, out['counts'])


if __name__ == '__main__':
    main()
