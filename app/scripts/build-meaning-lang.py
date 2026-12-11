"""«Смысл Корана» на других языках → public/data/meaning-lang/en.json и ar.json.
Источник тот же, что у русской версии: тематический указатель QUL (английские названия тем) и онтология понятий
Quranic Arabic Corpus (английские описания) — всё лежит в app/morph-src (в git не входит).

  en.json: { t: { номер темы: название }, c: { номер понятия: { n: название, d: описание } }, cat: { русская категория: английская } }
  ar.json: { t: { номер темы: арабское название }, c: { номер понятия: { n: арабское название } }, cat: { … } }

Запуск (из app): python -I scripts/build-meaning-lang.py
"""
import html
import json
import os
import re
import sqlite3

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DB = os.path.join(ROOT, 'morph-src', 'qul-topics', 'topics.db')
ONT = os.path.join(ROOT, 'morph-src', 'qac-ontology')
OUT = os.path.join(ROOT, 'public', 'data', 'meaning-lang')

CAT_EN = {
    'Люди и народы': 'People and nations', 'Пророки и посланники': 'Prophets and messengers', 'Животные': 'Animals', 'Места': 'Places',
    'Тело человека': 'Human body', 'Растения': 'Plants', 'Вещества': 'Substances', 'Предметы': 'Objects', 'Последняя жизнь': 'The Hereafter',
    'Ложные божества': 'False deities', 'Еда': 'Food', 'Религии и книги': 'Religions and scriptures', 'Другое': 'Other',
    'Места поклонения': 'Places of worship', 'События и дни': 'Events and days', 'Ангелы': 'Angels', 'Небесные тела': 'Celestial bodies',
    'Явления природы': 'Natural phenomena', 'Джинны': 'Jinn',
}
CAT_AR = {
    'Люди и народы': 'الأقوام والشعوب', 'Пророки и посланники': 'الأنبياء والرسل', 'Животные': 'الحيوانات', 'Места': 'الأماكن',
    'Тело человека': 'جسم الإنسان', 'Растения': 'النباتات', 'Вещества': 'المواد', 'Предметы': 'الأشياء', 'Последняя жизнь': 'الآخرة',
    'Ложные божества': 'المعبودات الباطلة', 'Еда': 'الطعام', 'Религии и книги': 'الأديان والكتب', 'Другое': 'أخرى',
    'Места поклонения': 'أماكن العبادة', 'События и дни': 'الأحداث والأيام', 'Ангелы': 'الملائكة', 'Небесные тела': 'الأجرام السماوية',
    'Явления природы': 'الظواهر الطبيعية', 'Джинны': 'الجن',
}

topics = json.load(open(os.path.join(ROOT, 'public', 'data', 'topics.json'), encoding='utf-8'))
ids = {t['i'] for t in topics}
con = sqlite3.connect(DB)
en_t, ar_t = {}, {}
for i, name, ar in con.execute('select topic_id, name, arabic_name from topics'):
    if i in ids:
        en_t[i] = name.strip()
        if ar:
            ar_t[i] = ar.strip()
# опечатки и сокращения в названиях верхнего уровня источника
en_t.update({1882: 'Doctrine and Life', 1884: 'The Unseen World'})
ar_root = {1882: 'العقيدة والحياة', 1883: 'القصص', 1884: 'عالم الغيب'}
ar_t.update(ar_root)
ar_t = {**en_t, **ar_t}  # у большинства тем арабского названия в источнике нет — показываем английское
missing = ids - set(en_t)

concepts = json.load(open(os.path.join(ROOT, 'public', 'data', 'concepts.json'), encoding='utf-8'))


def desc_en(slug: str) -> str:
    """Первое предложение описания понятия на странице корпуса: «… is mentioned by name in the Quran as …»"""
    p = os.path.join(ONT, f'c_{slug}.html')
    if not os.path.exists(p):
        return ''
    s = open(p, encoding='utf-8').read()
    i = s.find('Ontology of Quranic Concepts', s.find('class="content"'))
    if i < 0:
        return ''
    j = s.find('This concept is part of', i)
    if j < 0:
        return ''
    t = html.unescape(re.sub(r'<[^>]+>', ' ', s[i + len('Ontology of Quranic Concepts'):j]))
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'\(\s*[^()\w]*[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s]+\)', '', t)  # арабское написание в скобках
    t = re.sub(r'\s+([.,;:])', r'\1', t)
    t = re.sub(r'\s+', ' ', t).strip()
    return t


en_c, ar_c, nodesc = {}, {}, 0
for c in concepts:
    d = desc_en(c['i'])
    if not d:
        nodesc += 1
    en_c[c['i']] = {'n': c['en'], 'd': d}
    ar_c[c['i']] = {'n': c['ar']}

os.makedirs(OUT, exist_ok=True)
json.dump({'t': en_t, 'c': en_c, 'cat': CAT_EN}, open(os.path.join(OUT, 'en.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump({'t': ar_t, 'c': ar_c, 'cat': CAT_AR}, open(os.path.join(OUT, 'ar.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'тем {len(ids)}: en {len(en_t)}, ar {len(ar_t)}, без перевода {len(missing)}; понятий {len(concepts)}, без описания {nodesc}')
sample = [c for c in concepts][:4]
for c in sample:
    print(c['i'], '|', en_c[c['i']]['d'][:160])
