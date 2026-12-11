"""Заучивание хадисов на других языках → public/data/hifz-lang/<язык>/<подборка>.json (+ озвучка audio/<подборка>/<номер>.mp3/.json)

   python -X utf8 -I scripts/build-hifz-lang.py            — тексты en, tr, ar
   python -X utf8 -I scripts/build-hifz-lang.py --audio    — и озвучка en, tr (pip install edge-tts)

Состав подборок — как в русской (public/data/hifz/*.json, scripts/build-hifz.py).
Тексты:
  • en — «40 ан-Навави»: fawazahmed0 eng-nawawi; «Рияд ас-Салихин»: тот же английский, что в разделе «Хадисы»
    (public/data/hadith-lang/en/riyad, scripts/build-hadith-lang.py);
  • tr — «40 ан-Навави»: tur-nawawi; турецкого «Рияд ас-Салихин» нет — эта подборка остаётся русской;
  • ar — арабский текст из наших данных (тот же, что показан в «Хадисах»). Озвучки нет: синтез речи ошибается в огласовках,
    а готовых записей с разбивкой по хадисам в открытом доступе не нашли.
Названия, подсказки «о чём хадис» — scripts/hifz-lang.tsv (переведены вручную); передатчики и источники — словари ниже.
Озвучка — нейронные голоса Microsoft (edge-tts), как и русская; время слов — для озвучки частей длинного хадиса.
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
CACHE = os.path.join(os.environ.get('TEMP', '/tmp'), 'fawaz-hadith')
sys.path.insert(0, os.path.join(ROOT, 'scripts'))

VOICES = {'en': 'en-GB-RyanNeural', 'tr': 'tr-TR-AhmetNeural'}
PBUH = {'en': 'peace and blessings be upon him', 'tr': 'sallallahu aleyhi ve sellem'}

BY = {  # передатчики: en, tr, ar
    'Абу Зарр аль-Гифари': ("Abu Dharr al-Ghifari", 'Ebû Zer el-Gıfârî', 'أبو ذر الغفاري'),
    'Абу Зарр и Му‘аз ибн Джабаль': ("Abu Dharr and Mu'adh ibn Jabal", 'Ebû Zer ve Muâz b. Cebel', 'أبو ذر ومعاذ بن جبل'),
    'Абу Малик аль-Аш‘ари': ("Abu Malik al-Ash'ari", "Ebû Mâlik el-Eş'arî", 'أبو مالك الأشعري'),
    'Абу Мас‘уд аль-Бадри': ("Abu Mas'ud al-Badri", "Ebû Mes'ûd el-Bedrî", 'أبو مسعود البدري'),
    'Абу Са‘ид аль-Худри': ("Abu Sa'id al-Khudri", "Ebû Saîd el-Hudrî", 'أبو سعيد الخدري'),
    'Абу Са‘лаба аль-Хушани': ("Abu Tha'laba al-Khushani", "Ebû Sa'lebe el-Huşenî", 'أبو ثعلبة الخشني'),
    'Абу Хурайра': ('Abu Hurayrah', 'Ebû Hüreyre', 'أبو هريرة'),
    'Анас ибн Малик': ('Anas ibn Malik', 'Enes b. Mâlik', 'أنس بن مالك'),
    'Джабир ибн ‘Абдуллах': ("Jabir ibn 'Abdullah", 'Câbir b. Abdullah', 'جابر بن عبد الله'),
    'Му‘аз ибн Джабаль': ("Mu'adh ibn Jabal", 'Muâz b. Cebel', 'معاذ بن جبل'),
    'Сахль ибн Са‘д': ("Sahl ibn Sa'd", "Sehl b. Sa'd", 'سهل بن سعد'),
    'Суфьян ибн ‘Абдуллах ас-Сакафи': ("Sufyan ibn 'Abdullah ath-Thaqafi", 'Süfyân b. Abdullah es-Sekafî', 'سفيان بن عبد الله الثقفي'),
    'Тамим ад-Дари': ('Tamim ad-Dari', 'Temîm ed-Dârî', 'تميم الداري'),
    'Шаддад ибн Аус': ('Shaddad ibn Aws', 'Şeddâd b. Evs', 'شداد بن أوس'),
    'аль-Хасан ибн ‘Али': ("Al-Hasan ibn 'Ali", 'Hasan b. Ali', 'الحسن بن علي'),
    'аль-‘Ирбад ибн Сария': ("Al-'Irbad ibn Sariyah", 'İrbâz b. Sâriye', 'العرباض بن سارية'),
    'ан-Наввас ибн Сам‘ан и Вабиса ибн Ма‘бад': ("An-Nawwas ibn Sam'an and Wabisah ibn Ma'bad", "Nevvâs b. Sem'ân ve Vâbisa b. Ma'bed", 'النواس بن سمعان ووابصة بن معبد'),
    'ан-Ну‘ман ибн Башир': ("An-Nu'man ibn Bashir", "Nu'mân b. Beşîr", 'النعمان بن بشير'),
    '‘Абдуллах ибн Мас‘уд': ("'Abdullah ibn Mas'ud", "Abdullah b. Mes'ûd", 'عبد الله بن مسعود'),
    '‘Абдуллах ибн ‘Аббас': ("'Abdullah ibn 'Abbas", 'Abdullah b. Abbas', 'عبد الله بن عباس'),
    '‘Абдуллах ибн ‘Амр': ("'Abdullah ibn 'Amr", 'Abdullah b. Amr', 'عبد الله بن عمرو'),
    '‘Абдуллах ибн ‘Умар': ("'Abdullah ibn 'Umar", 'Abdullah b. Ömer', 'عبد الله بن عمر'),
    '‘Абдуллах ибн ‘Умар и ‘Аиша': ("'Abdullah ibn 'Umar and 'A'ishah", 'Abdullah b. Ömer ve Âişe', 'عبد الله بن عمر وعائشة'),
    '‘Аиша': ("'A'ishah", 'Âişe', 'عائشة'),
    '‘Умар ибн аль-Хаттаб': ("'Umar ibn al-Khattab", 'Ömer b. el-Hattâb', 'عمر بن الخطاب'),
    'Абу Муса аль-Аш‘ари': ("Abu Musa al-Ash'ari", "Ebû Mûsâ el-Eş'arî", 'أبو موسى الأشعري'),
    'Абу Умама': ('Abu Umamah', 'Ebû Ümâme', 'أبو أمامة'),
    'Джарир ибн ‘Абдуллах': ("Jarir ibn 'Abdullah", 'Cerîr b. Abdullah', 'جرير بن عبد الله'),
    'Му‘авия': ("Mu'awiyah", 'Muâviye', 'معاوية'),
    'Сухайб ибн Синан': ('Suhayb ibn Sinan', 'Suheyb b. Sinân', 'صهيب بن سنان'),
    'Хузайфа': ('Hudhayfah', 'Huzeyfe', 'حذيفة'),
    '‘Ади ибн Хатим': ("'Adi ibn Hatim", 'Adî b. Hâtim', 'عدي بن حاتم'),
}
SRC = {  # где приводится
    'аль-Бухари': ('al-Bukhari', 'Buhârî', 'البخاري'), 'Муслим': ('Muslim', 'Müslim', 'مسلم'),
    'Абу Дауд': ('Abu Dawud', 'Ebû Dâvûd', 'أبو داود'), 'ат-Тирмизи': ('at-Tirmidhi', 'Tirmizî', 'الترمذي'),
    'ан-Насаи': ("an-Nasa'i", 'Nesâî', 'النسائي'), 'Ибн Маджах': ('Ibn Majah', 'İbn Mâce', 'ابن ماجه'),
    'ад-Даракутни': ('ad-Daraqutni', 'Dârekutnî', 'الدارقطني'), 'аль-Байхаки': ('al-Bayhaqi', 'Beyhakî', 'البيهقي'),
    'Ахмад': ('Ahmad', 'Ahmed', 'أحمد'), 'ад-Дарими': ('ad-Darimi', 'Dârimî', 'الدارمي'),
    'ан-Навави, «аль-Худжа»': ('an-Nawawi, "al-Hujjah"', 'Nevevî, "el-Hucce"', 'النووي، «الحجة»'),
}
LI = {'en': 0, 'tr': 1, 'ar': 2}


def src_of(s, lang):
    if s in SRC:
        return SRC[s][LI[lang]]
    sep = '؛ ' if lang == 'ar' else '; '
    return sep.join(('، ' if lang == 'ar' else ', ').join(SRC[x.strip()][LI[lang]] for x in part.split(',')) for part in s.split(';'))


def split_intro(text):
    """«Narrated X: …», «On the authority of X, who said: …» → вводные слова и сам текст"""
    m = re.match(r'^(.{8,260}?:)\s*(?=\S)', text, re.S)
    if m and '"' not in m.group(1) and '“' not in m.group(1) and '«' not in m.group(1):
        return m.group(1).replace('\n', ' ').strip(), text[m.end():].strip()
    return '', text.strip()


def texts(lang, set_id):
    """номер → текст перевода"""
    if set_id == 'nawawi':
        ed = json.load(open(os.path.join(CACHE, f"{'eng' if lang == 'en' else 'tur'}-nawawi.json"), encoding='utf-8'))
        return {str(h['hadithnumber']): h['text'] for h in ed['hadiths']}
    return riyad_en()


def riyad_en():
    hj = json.load(open(os.path.join(CACHE, 'hj-riyad.json'), encoding='utf-8'))
    m = json.load(open(os.path.join(CACHE, 'riyad-map.json'), encoding='utf-8'))
    out = {}
    for n, (i, _) in m.items():
        e = hj['hadiths'][i]['english']
        t = (e.get('narrator', '').strip() + '\n' + e.get('text', '').strip()).strip()
        out[n] = re.sub(r'\s*\.\.$|\n+\s*\.$', '.', t)
    return out


TAIL_NOTE = re.compile(r'related|narrated|hadeeth|hadith|chain|Bukhari|Muslim|Tirmidhi|Kitab|Nawawi|Daraqut|Baihaq|Majah', re.I)


def strip_tail(t):
    """убрать в конце ссылки «[Al-Bukhari] [Muslim]» и пометки об оценке («A hasan hadeeth related by…») — источник показан отдельно"""
    def brackets(x):
        while True:
            y = re.sub(r'\s*\[[^\[\]]{2,120}\]\s*\.?$', '', x).strip()
            if y == x:
                return y
            x = y
    t = brackets(t)
    t = re.sub(r'\s*(?:It was related by|Related by|A hasan|A saheeh|A sahih|Narrated by)[^"“”]*$', '', t).strip()
    q = max(t.rfind('”'), t.rfind('"'), t.rfind('’'))
    if q > 0 and TAIL_NOTE.search(t[q + 1:]) and len(t) - q < 400:
        t = brackets(t[:q + 1])
    return t


def paras(t):
    return [re.sub(r'[ \t]+', ' ', p).strip() for p in re.split(r'\n+', t.replace('‏', '')) if p.strip()]


def build(lang, set_id, meta):
    src = json.load(open(os.path.join(DATA, 'hifz', f'{set_id}.json'), encoding='utf-8'))
    tx = texts(lang, set_id) if lang != 'ar' else {}
    items = []
    for it in src['items']:
        m = meta[(set_id, str(it['id']))]
        if lang == 'ar':
            body = [p.replace('**', '') for p in it['ar']]
            intro = ''
        else:
            raw = tx.get(str(it['id']))
            if not raw:
                raise SystemExit(f'нет текста {lang} {set_id} {it["id"]}')
            ps = paras(re.sub(r'(?<=[A-Za-z)\]]):(?=[A-Z"“‘\'])', ': ', raw))
            # ссылка на источник в конце («[Bukhari & Muslim]») — источник показан отдельно
            ps[-1] = strip_tail(ps[-1])
            ps = [p for p in ps if p]
            if len(ps) > 1 and ps[0].endswith(':') and len(ps[0]) < 260:
                intro, body = ps[0], ps[1:]  # «Abu Hurairah … narrated:» отдельным абзацем
            else:
                intro, first = split_intro(ps[0])
                body = ([first] if first else []) + ps[1:]
            if not body:
                body, intro = [intro], ''
        words = ' '.join(body).split()
        items.append({
            'id': it['id'], 't': m[f't_{lang}'], 'q': m[f'q_{lang}'],
            'by': BY[it['by']][LI[lang]] if it['by'] in BY else it['by'], 'src': src_of(it['src'], lang),
            'intro': intro, 'ru': body, 'start': [0, 0],
            'hint': ' '.join(words[:5]) + '…', 'ar': it['ar'],
        })
    out = os.path.join(DATA, 'hifz-lang', lang)
    os.makedirs(out, exist_ok=True)
    name = {'nawawi': {'en': 'Forty Hadith of an-Nawawi', 'tr': 'Nevevî\'nin Kırk Hadisi', 'ar': 'الأربعون النووية'},
            'riyad': {'en': 'Riyad as-Salihin: essentials', 'ar': 'رياض الصالحين: مختارات'}}[set_id][lang]
    res = {'id': set_id, 'name': name, 'items': items}
    json.dump(res, open(os.path.join(out, f'{set_id}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, set_id, len(items))
    return res


def voice(lang, res, force=False):
    """озвучка как у русской подборки (scripts/build-hifz.py), но своим голосом и в своей папке"""
    import importlib.util
    spec = importlib.util.spec_from_file_location('bh', os.path.join(ROOT, 'scripts', 'build-hifz.py'))
    bh = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bh)
    bh.VOICE = VOICES[lang]
    bh.PBUH = PBUH[lang]
    bh.OUT = os.path.join(DATA, 'hifz-lang', lang)
    # «(ﷺ)», «(ra)» в переводах — словами
    orig = bh.spoken_tokens
    say = {'ﷺ': PBUH[lang], 'ra': 'radıyallahu anh' if lang == 'tr' else 'may Allah be pleased with him'}
    bh.spoken_tokens = lambda toks: [say.get(re.sub(r'[()\[\].,;:]', '', t), x) if re.sub(r'[()\[\].,;:]', '', t) in say else x for t, x in zip(toks, orig(toks))]
    bh.voice(res, force)


if __name__ == '__main__':
    rows = list(csv.DictReader(open(os.path.join(ROOT, 'scripts', 'hifz-lang.tsv'), encoding='utf-8'), delimiter='\t'))
    meta = {(r['set'], r['id']): r for r in rows}
    jobs = [('en', 'nawawi'), ('en', 'riyad'), ('tr', 'nawawi'), ('ar', 'nawawi'), ('ar', 'riyad')]
    built = [(l, build(l, s, meta)) for l, s in jobs]
    if '--audio' in sys.argv:
        for l, res in built:
            if l in VOICES:
                voice(l, res, force='--force' in sys.argv)
