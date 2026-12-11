"""Учителя и ученики передатчиков — по цепочкам «Сахихов» аль-Бухари и Муслима и хадисов ан-Навави / «Рияда».
В цепочке первым стоит составитель, дальше — тот, от кого он передал, и так до сподвижника. Для звена i:
  учитель — звено i+1 (от него передано), ученик — звено i−1 (он передал от этого человека).
Пишет public/data/narrators/rel-N.json (шарды по 200 номеров, как n-N.json): {id: {t: [[id, раз], …], s: [[id, раз], …]}}.
Запуск (из app): python -X utf8 scripts/narrators/build_rel.py
"""
import collections
import glob
import json
import os

ND = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'narrators')
TOP = 8

# звенья без названного передатчика («تعليق» — составитель привёл сообщение без цепочки)
skip = set()
for f in glob.glob(os.path.join(ND, 'n-*.json')):
    for k, v in json.load(open(f, encoding='utf-8')).items():
        if 'تعليق' in v['n']:
            skip.add(int(k))

chains = []
for cid in ('bukhari', 'muslim'):
    chains += list(json.load(open(os.path.join(ND, f'chains-{cid}.json'), encoding='utf-8')).values())
for cid in ('nawawi', 'riyad'):
    chains += [v[2] for v in json.load(open(os.path.join(ND, f'links-{cid}.json'), encoding='utf-8')).values() if v and v[2]]

teach = collections.defaultdict(collections.Counter)
stud = collections.defaultdict(collections.Counter)
for ch in chains:
    ch = [x for x in ch if x not in skip]
    for i, x in enumerate(ch):
        if i + 1 < len(ch):
            teach[x][ch[i + 1]] += 1
        if i - 1 >= 0:
            stud[x][ch[i - 1]] += 1

ids = set(teach) | set(stud)
shards = collections.defaultdict(dict)
for i in ids:
    t = [[a, n] for a, n in teach[i].most_common(TOP)]
    s = [[a, n] for a, n in stud[i].most_common(TOP)]
    if t or s:
        shards[i // 200][i] = {'t': t, 's': s}
for old in glob.glob(os.path.join(ND, 'rel-*.json')):
    os.remove(old)
for sh, d in shards.items():
    json.dump(d, open(os.path.join(ND, f'rel-{sh}.json'), 'w', encoding='utf-8'), separators=(',', ':'))
tot = sum(os.path.getsize(f) for f in glob.glob(os.path.join(ND, 'rel-*.json')))
print(f'цепочек {len(chains)}, передатчиков со связями {len(ids)}, файлов {len(shards)}, {tot // 1024} КБ')
