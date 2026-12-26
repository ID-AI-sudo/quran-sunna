# Где хадис «Энциклопедии» (HadeethEnc) лежит в наших сборниках: ищем его арабский текст (матн) в Бухари, Муслиме,
# «Рияд ас-Салихин», 40 хадисах ан-Навави и Бухари аш-Шаркаси. Результат — public/data/hadith/enc-links.json:
#   { "id энциклопедии": [[сборник, книга, порядковый номер в книге, номер хадиса (может быть пустым)], ...] }
# Запуск: python -I -X utf8 scripts/enc-links.py
import json, glob, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data', 'hadith')
COLS = ['nawawi', 'riyad', 'bukhari', 'sharkasi', 'muslim']
HARAKAT = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')
def norm(s):
    s = HARAKAT.sub('', s)
    s = re.sub('[إأآٱ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    s = re.sub('[^ء-ي ]', ' ', s)
    return s.split()
def shingles(w, n=3):
    return {' '.join(w[i:i + n]) for i in range(len(w) - n + 1)}
def matn(ar):
    # слова Пророка ﷺ в кавычках; если кавычек нет — весь текст
    q = re.findall('«([^»]+)»', ar)
    return ' '.join(q) if q and sum(len(x) for x in q) > 40 else ar

enc = {}
encw = {}
for f in glob.glob(os.path.join(ROOT, 'enc', '*.json')):
    for k, v in json.load(open(f, encoding='utf-8')).items():
        sh = shingles(norm(matn(v.get('ar', ''))))
        if len(sh) >= 4: enc[k] = sh; encw[k] = set(norm(matn(v.get('ar', ''))))
print('энциклопедия:', len(enc))
# обратный индекс: шингл -> хадисы энциклопедии
inv = {}
for k, sh in enc.items():
    for s in sh: inv.setdefault(s, []).append(k)

out = {}
for c in COLS:
    files = sorted(glob.glob(os.path.join(ROOT, c, '*.json')), key=lambda p: int(os.path.basename(p)[:-5]) if os.path.basename(p)[:-5].isdigit() else -1)
    for f in files:
        b = os.path.basename(f)[:-5]
        if not b.isdigit(): continue
        for i, it in enumerate(json.load(open(f, encoding='utf-8')).get('items', [])):
            ru = it.get('ru') or []
            ru = ' '.join(ru) if isinstance(ru, list) else ru
            if len(ru) < 30 or ru.startswith('Перевода нет'): continue  # без перевода — человеку там нечего читать
            if c == 'riyad': no = (re.match(r'\s*(\d+)\s*—', ru) or [None, ''])[1]
            elif c == 'nawawi': no = str(i + 1)
            else: no = str(it.get('h') or '')
            ar = it.get('ar') or []
            ar = ' '.join(ar) if isinstance(ar, list) else ar
            sh = shingles(norm(ar))
            hit = {}
            for s in sh:
                for k in inv.get(s, ()): hit[k] = hit.get(k, 0) + 1
            ws = None
            for k, n in hit.items():
                f1 = n / len(enc[k])
                if f1 < .35: continue
                if ws is None: ws = set(norm(ar))
                f2 = len(encw[k] & ws) / len(encw[k])
                # совпадение: почти весь текст подряд, или большая часть подряд и почти все слова (у сборников бывает другой порядок/вариант)
                ok = f1 >= .6 or (f1 >= .4 and f2 >= .8 and len(enc[k]) >= 8)
                if not ok: continue
                sc = round(f1 + f2, 3)
                lst = out.setdefault(k, [])
                j = next((j for j, x in enumerate(lst) if x[0] == c), None)
                if j is None: lst.append([c, int(b), i, sc, no])
                elif sc > lst[j][3]: lst[j] = [c, int(b), i, sc, no]
print('нашлось:', len(out), {c: sum(1 for v in out.values() if any(x[0] == c for x in v)) for c in COLS})
json.dump({k: [x[:3] + [x[4]] for x in v] for k, v in sorted(out.items(), key=lambda kv: int(kv[0]))}, open(os.path.join(ROOT, 'enc-links.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(out.get('3564'))
