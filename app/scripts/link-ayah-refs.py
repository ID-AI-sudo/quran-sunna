# Ссылки на аяты в курсе таджвида: «(2:23)» → «([2:23](/read/2?a=23&from=link))», русская цитата аята перед ссылкой — жирным.
# Варианты ответов (opts) не трогаем: нажатие там выбирает ответ. Повторный запуск ничего не меняет.
# Запуск: python -I -X utf8 scripts/link-ayah-refs.py
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'scripts', 'tajweed-src', 'course.json')
COUNT = {int(s['id']): int(s['ayahs']) for s in json.load(open(os.path.join(ROOT, 'public', 'data', 'surahs.json'), encoding='utf8'))}
RX = re.compile(r'(?<![\[\d/=?&.])(\d{1,3}):(\d{1,3})((?:[–-]\d{1,3})?)(?![\d\]:])')
SKIP = {'opts', 'ar', 'wbw', 'w', 'words', 'ref', 'refs', 'src', 'tl'}
n_link = n_bold = 0

def bold_quote(t, pos):
    # «…» прямо перед « (» — цитата аята; уже жирная — не трогаем
    global n_bold
    j = pos
    while j > 0 and t[j - 1] == ' ':
        j -= 1
    if j == 0 or t[j - 1] != '»':
        return t, pos
    depth, k = 0, j - 1
    while k >= 0:
        if t[k] == '»': depth += 1
        elif t[k] == '«':
            depth -= 1
            if depth == 0: break
        k -= 1
    q = t[k + 1:j - 1]
    # только русский перевод аята (от трёх слов): названия сур, арабские слова и транскрипции не выделяем
    if k < 0 or t[max(0, k - 2):k] == '**' or '\n' in t[k:j] or not re.search('[а-яё]', q) or len(q.split()) < 3 or '**' in q:
        return t, pos
    n_bold += 1
    if os.environ.get('SHOW'): print('ЖИРНО:', t[k:j][:90], '|', t[j:j+25].replace(chr(10), ' '))
    t = t[:k] + '**' + t[k:j] + '**' + t[j:]
    return t, pos + 4

def fix(t):
    global n_link
    out, i = '', 0
    for m in RX.finditer(t):
        s, a = int(m[1]), int(m[2])
        if not (1 <= s <= 114 and 1 <= a <= COUNT[s]):
            continue
        out += t[i:m.start()] + f'[{m[0]}](/read/{s}?a={a}&from=link)'
        i = m.end()
        n_link += 1
    t = out + t[i:]
    # жирные цитаты: перед «(…[s:a](…)…)»
    for m in reversed(list(re.finditer(r'\((?:[^()]*?)\[\d{1,3}:\d{1,3}', t))):
        t, _ = bold_quote(t, m.start())
    return t

def walk(o, key=None):
    if isinstance(o, str):
        return o if key in SKIP else fix(o)
    if isinstance(o, list):
        return [walk(x, key) for x in o]
    if isinstance(o, dict):
        return {k: walk(v, k) for k, v in o.items()}
    return o

d = json.load(open(P, encoding='utf8'))
d['modules'] = walk(d['modules'])
json.dump(d, open(P, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('ссылок', n_link, 'жирных цитат', n_bold)
