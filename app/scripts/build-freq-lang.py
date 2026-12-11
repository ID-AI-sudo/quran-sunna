"""Значения частых слов Корана на en и tr → public/data/morph/freq-lang/<язык>.json (список в порядке freq.json).
Берётся пословный перевод Quran.com (wbw-lang) для слова из примера «сура:аят:слово»; скобки и кавычки убираются.
Запуск (из app): python -X utf8 scripts/build-freq-lang.py
"""
import json
import os
import re

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data')
f = json.load(open(os.path.join(D, 'morph', 'freq.json'), encoding='utf-8'))['w']
cache = {}


def get(lang, s):
    k = (lang, s)
    if k not in cache:
        cache[k] = json.load(open(os.path.join(D, 'wbw-lang', lang, f'{s:03d}.json'), encoding='utf-8'))
    return cache[k]


def clean(g):
    raw = g
    g = re.sub(r'\([^)]*\)', ' ', g)       # (of), (saying)…
    g = re.sub(r'\[[^\]]*\]', ' ', g)
    g = re.sub(r'["“”‘’,;:.!?]+', ' ', g)
    g = re.sub(r'\s+', ' ', g).strip()
    if not g:  # слово целиком в скобках: «(of)», «[from]»
        g = re.sub(r'[()\[\]"“”,;:.!?]+', ' ', raw).strip()
    return g[:1].lower() + g[1:] if g and not g.startswith('Allah') else g


os.makedirs(os.path.join(D, 'morph', 'freq-lang'), exist_ok=True)
for lang in ('en', 'tr'):
    out = []
    for w in f:
        s, a, i = map(int, w[5].split(':'))
        try:
            g = clean(get(lang, s)[a - 1][i - 1])
        except Exception:
            g = ''
        out.append(g)
    json.dump(out, open(os.path.join(D, 'morph', 'freq-lang', f'{lang}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(out), 'пустых', sum(1 for x in out if not x), out[:14])
