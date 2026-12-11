"""Азкары на других языках → public/data/azkar-<язык>.json (наложение на azkar.json).
   python -I scripts/build-azkar-lang.py en
   python -I scripts/build-azkar-lang.py ar
После пересборки en — python -X utf8 scripts/azkar-additions.py (правки вечерних переводов).

Из той же базы my-prayers/muslim-data (Apache-2.0), что и русский перевод: названия групп и глав, перевод и источник
каждого азкара. Арабский текст, повторы и аудио берутся из azkar.json — здесь только переводы.
Есть языки: en, ar (и fa, ckb — нам не нужны). Для арабского перевод не нужен (его поле в базе повторяет арабский текст):
берём только названия групп и глав и источники. Для остальных языков интерфейса азкары показываются по-русски.
"""
import json, os, re, sqlite3, sys, tempfile, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_URL = 'https://raw.githubusercontent.com/my-prayers/muslim-data-android/main/muslim-data/src/main/assets/database/muslim_db_v2.5.1.db'


def main():
    lang = sys.argv[1] if len(sys.argv) > 1 else 'en'
    db_path = os.path.join(tempfile.gettempdir(), 'muslim_db.db')
    if not os.path.exists(db_path):
        with urllib.request.urlopen(urllib.request.Request(DB_URL, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120) as r:
            open(db_path, 'wb').write(r.read())
    c = sqlite3.connect(db_path)
    q = lambda sql, *a: c.execute(sql, a).fetchall()
    clean = lambda x: re.sub(r'\s+', ' ', (x or '').replace('ـ', '')).strip()  # без растяжек «ـ»
    cats = {str(i): clean(n) for i, n in q('select category_id, category_name from azkar_category_translation where language=?', lang)}
    chapters = {str(i): clean(n) for i, n in q('select chapter_id, chapter_name from azkar_chapter_translation where language=?', lang)}
    items = {}
    for iid, tr in q('select item_id, item_translation from azkar_item_translation where language=?', lang):
        ref = q('select t.reference from azkar_reference r join azkar_reference_translation t on t.reference_id=r._id where r.item_id=? and t.language=?', iid, lang)
        items[str(iid)] = {'tr': '' if lang == 'ar' else (tr or '').strip(), 'ref': ref[0][0].strip() if ref else ''}
    out = os.path.join(ROOT, 'public', 'data', f'azkar-{lang}.json')
    json.dump({'categories': cats, 'chapters': chapters, 'items': items, 'source': 'my-prayers/muslim-data-android (Apache-2.0)'},
              open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{lang}: групп {len(cats)}, глав {len(chapters)}, азкаров {len(items)}')


if __name__ == '__main__':
    main()
