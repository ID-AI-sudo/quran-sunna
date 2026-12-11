"""99 имён Аллаха на языках интерфейса → public/data/names-lang/<язык>.json: { номер: [транскрипция, значение] }.
   python -X utf8 -I scripts/build-names-lang.py

Значения и транскрипция латиницей — scripts/names-lang.tsv (переведены с русских значений из книги аль-Кахтани
в переводе Э. Кулиева, сверены с принятыми переводами имён). Транскрипция: en, tr, uz — своя латиница; kk, tt, uk — русская
(кириллица, пустое поле). Чеченский — пока русские значения (нужна проверка носителем). Толкования — только по-русски.
"""
import csv, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = list(csv.DictReader(open(os.path.join(ROOT, 'scripts', 'names-lang.tsv'), encoding='utf-8'), delimiter='\t'))
names = json.load(open(os.path.join(ROOT, 'public', 'data', 'names.json'), encoding='utf-8'))['names']
assert len(rows) == 99 and [int(r['n']) for r in rows] == [x['n'] for x in names]
out = os.path.join(ROOT, 'public', 'data', 'names-lang')
os.makedirs(out, exist_ok=True)
for lang in ['en', 'tr', 'kk', 'uz', 'tt', 'uk']:
    lat = {'en': 'lat_en', 'tr': 'lat_tr', 'uz': 'lat_uz'}.get(lang)
    data = {r['n']: [r[lat] if lat else '', r[lang].strip()] for r in rows}
    assert all(v[1] for v in data.values()), lang
    json.dump(data, open(os.path.join(out, f'{lang}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
# арабский: без транскрипции, «значение» — само имя без огласовок
strip = lambda s: ''.join(ch for ch in s if not ('ً' <= ch <= 'ْ' or ch == 'ٰ'))
json.dump({str(x['n']): ['', strip(x['ar'])] for x in names}, open(os.path.join(out, 'ar.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('готово: en, tr, kk, uz, tt, uk, ar')
