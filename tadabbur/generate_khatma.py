"""
خطة ختمة موضوعية — the mushaf in D days, never cutting a section in two.

  python generate_khatma.py            # 30 days
  python generate_khatma.py 20         # any number of days

Writes indexes/khatma_plan.json (khatma_plan_<D>.json when D ≠ 30).

The 673 sections are kept in mushaf order and split into D consecutive runs.
The split is the one that keeps the days as even as possible: dynamic
programming minimising the sum of squared differences from the ideal day
(6236 / D ayat). A whole section always stays in one day — so a day can run
long when one section is long (al-Baqarah has sections of 20+ ayat).
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main(days: int):
    src = json.load(open(os.path.join(ROOT, 'assets', 'quran_memorization_sections.json'), encoding='utf-8'))
    secs = []
    for s in src['surahs']:
        for sec in s['sections']:
            secs.append({'id': sec['id'], 'surah': s['surah_number'], 'surah_name': s['surah_name'],
                         'from': sec['from'], 'to': sec['to'], 'title': sec['title'],
                         'ayat': sec['to'] - sec['from'] + 1})
    n = len(secs)
    prefix = [0]
    for x in secs:
        prefix.append(prefix[-1] + x['ayat'])
    total = prefix[-1]
    ideal = total / days

    INF = float('inf')
    # cost[d][i]: best cost covering the first i sections in d days
    cost = [[INF] * (n + 1) for _ in range(days + 1)]
    back = [[0] * (n + 1) for _ in range(days + 1)]
    cost[0][0] = 0.0
    for d in range(1, days + 1):
        lo, hi = d, n - (days - d)
        for i in range(lo, hi + 1):
            best, arg = INF, 0
            for j in range(d - 1, i):
                c = cost[d - 1][j]
                if c == INF:
                    continue
                load = prefix[i] - prefix[j]
                v = c + (load - ideal) ** 2
                if v < best:
                    best, arg = v, j
            cost[d][i], back[d][i] = best, arg

    cuts, i = [], n
    for d in range(days, 0, -1):
        j = back[d][i]
        cuts.append((j, i))
        i = j
    cuts.reverse()

    plan = []
    for day, (j, i) in enumerate(cuts, 1):
        part = secs[j:i]
        first, last = part[0], part[-1]
        plan.append({
            'day': day,
            'ayat': prefix[i] - prefix[j],
            'from': {'surah': first['surah'], 'surah_name': first['surah_name'], 'ayah': first['from'], 'section': first['id']},
            'to': {'surah': last['surah'], 'surah_name': last['surah_name'], 'ayah': last['to'], 'section': last['id']},
            'sections': [p['id'] for p in part],
            'themes': [p['title'] for p in part],
        })
    loads = [p['ayat'] for p in plan]
    out = {
        'description': f'خطة ختمة موضوعية في {days} يومًا: المقاطع بترتيب المصحف، لا يُقطع مقطع بين يومين، والأيام متقاربة في عدد الآيات قدر الإمكان.',
        'days': days, 'total_ayat': total, 'ideal_per_day': round(ideal, 1),
        'min_day': min(loads), 'max_day': max(loads),
        'plan': plan,
    }
    os.makedirs(os.path.join(HERE, 'indexes'), exist_ok=True)
    name = 'khatma_plan.json' if days == 30 else f'khatma_plan_{days}.json'
    with open(os.path.join(HERE, 'indexes', name), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(name, f'days={days} ideal={ideal:.1f} min={min(loads)} max={max(loads)}')


if __name__ == '__main__':
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 30)
