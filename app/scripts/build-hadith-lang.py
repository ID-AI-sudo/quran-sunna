"""Хадисы на других языках интерфейса → public/data/hadith-lang/<язык>/ (наложение на public/data/hadith).
   python -X utf8 -I scripts/build-hadith-lang.py           — en, tr, ar
   python -X utf8 -I scripts/build-hadith-lang.py en        — только английский

Источник переводов — fawazahmed0/hadith-api (Unlicense): eng-/tur-/ara- издания аль-Бухари, Муслима, ан-Навави.
Тексты не меняем: только убираем лишние пробелы и ставим пробел после двоеточия («Narrated X:Allah's…»).
  • en, tr: перевод каждого хадиса по его номеру; названия книг; названия глав — по-арабски, где они есть в нашем
    арабском тексте (у Бухари), иначе только номер главы (русские названия глав в другом языке не показываем).
  • ar: перевод не нужен (показываем арабский текст), но у части хадисов нашего Бухари/Муслима нет арабского текста —
    берём его из ara-изданий; названия книг и глав — по-арабски.
Нумерация: аль-Бухари — общая (совпадает с нашей), Муслим — по Фуаду ‘Абд аль-Баки (у fawaz — arabicnumber в ara-muslim;
«другие версии» хадиса — следующие записи с тем же номером), ан-Навави — по порядку.
Риад ас-Салихин и аш-Шаркаси в fawaz нет — они остаются по-русски (в арабском интерфейсе — арабский текст).
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'public', 'data')
SRC = os.path.join(DATA, 'hadith')
CACHE = os.path.join(os.environ.get('TEMP', '/tmp'), 'fawaz-hadith')
URL = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/{}.min.json'
ED = {'en': 'eng', 'tr': 'tur', 'ar': 'ara'}
COLS = ['bukhari', 'muslim', 'nawawi']

# названия книг по-турецки (у fawaz в турецких изданиях — английские)
TR_BUKHARI = ['', 'Vahyin Başlangıcı', 'İman', 'İlim', 'Abdest', 'Gusül', 'Hayız', 'Teyemmüm', 'Namaz', 'Namaz Vakitleri', 'Ezan', 'Cuma', 'Korku Namazı', 'İki Bayram', 'Vitir', 'Yağmur Duası (İstiskâ)', 'Güneş Tutulması (Küsûf)', 'Kur’an Okurken Secde', 'Namazı Kısaltma', 'Gece Namazı (Teheccüd)', 'Mekke ve Medine Mescidlerinde Namazın Fazileti', 'Namazdaki Hareketler', 'Namazda Yanılma (Sehiv)', 'Cenazeler', 'Zekât', 'Hac', 'Umre', 'Hacdan Alıkonulan (Muhsar)', 'İhramlıyken Avlanmanın Cezası', 'Medine’nin Faziletleri', 'Oruç', 'Teravih Namazı', 'Kadir Gecesinin Fazileti', 'İtikâf', 'Alışveriş', 'Selem', 'Şufa', 'Kiralama (İcâre)', 'Havale', 'Kefalet', 'Vekâlet', 'Ziraat (Müzâraa)', 'Sulama (Müsâkât)', 'Borç Alma, Borç Ödeme ve Haciz', 'Davalar (Husûmât)', 'Buluntu Mal (Lukata)', 'Zulümler ve Gasp', 'Ortaklık', 'Rehin', 'Köle Azadı', 'Mükâtep', 'Hibe', 'Şahitlikler', 'Barış (Sulh)', 'Şartlar', 'Vasiyetler', 'Cihad ve Siyer', 'Ganimetin Beşte Biri (Humus)', 'Cizye ve Antlaşma', 'Yaratılışın Başlangıcı', 'Peygamberler', 'Menkıbeler', 'Sahabenin Faziletleri', 'Ensarın Menkıbeleri', 'Gazveler (Megâzî)', 'Tefsir', 'Kur’an’ın Faziletleri', 'Nikâh', 'Talâk', 'Nafakalar', 'Yiyecekler', 'Akîka', 'Kesilen Hayvanlar ve Av', 'Kurbanlar', 'İçecekler', 'Hastalar', 'Tıp', 'Giyim', 'Edep', 'İzin İsteme', 'Dualar', 'Rikâk', 'Kader', 'Yeminler ve Adaklar', 'Yemin Keffâretleri', 'Miras (Ferâiz)', 'Hadler', 'Diyetler', 'Mürtedlerin Tövbeye Çağrılması', 'Zorlama (İkrâh)', 'Hileler', 'Rüya Tabiri', 'Fitneler', 'Hükümler (Ahkâm)', 'Temenniler', 'Haber-i Vâhid', 'Kitap ve Sünnete Sarılmak', 'Tevhid']
TR_MUSLIM = ['Mukaddime', 'İman', 'Taharet', 'Hayız', 'Namaz', 'Mescidler ve Namaz Kılınacak Yerler', 'Yolcu Namazı', 'Cuma', 'İki Bayram Namazı', 'Yağmur Duası', 'Güneş Tutulması', 'Cenazeler', 'Zekât', 'Oruç', 'İtikâf', 'Hac', 'Nikâh', 'Süt Emzirme', 'Talâk', 'Liân', 'Köle Azadı', 'Alışveriş', 'Müsâkât', 'Miras (Ferâiz)', 'Hibeler', 'Vasiyet', 'Adak', 'Yeminler', 'Kasâme, Muhâribîn, Kısas ve Diyetler', 'Hadler', 'Yargı (Akdiye)', 'Buluntu Mal (Lukata)', 'Cihad ve Siyer', 'Yönetim (İmâre)', 'Av, Kesilen Hayvanlar ve Yenilenler', 'Kurbanlar', 'İçecekler', 'Giyim ve Süslenme', 'Edep', 'Selâm', 'Sözlerde Edep', 'Şiir', 'Rüya', 'Faziletler', 'Sahabenin Faziletleri', 'İyilik, Akrabalık ve Edep', 'Kader', 'İlim', 'Zikir, Dua, Tövbe ve İstiğfar', 'Rikâk', 'Tövbe', 'Münafıkların Nitelikleri', 'Kıyamet, Cennet ve Cehennem', 'Cennet ve Nimetleri', 'Fitneler ve Kıyamet Alametleri', 'Zühd ve Rekâik', 'Tefsir']
SURAH_WORD = {'en': 'Surah', 'tr': 'Sûresi'}
# служебные книги в начале сборника
FRONT = {'en': {'О сборнике': 'About the collection', 'Вступление': 'Introduction'}, 'tr': {'О сборнике': 'Eser hakkında', 'Вступление': 'Mukaddime'}, 'ar': {'О сборнике': 'عن الكتاب', 'Вступление': 'المقدمة'}}

AR_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')


def edition(name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name + '.json')
    if not os.path.exists(path):
        print('скачиваю', name)
        with urllib.request.urlopen(urllib.request.Request(URL.format(name), headers={'User-Agent': 'Mozilla/5.0'}), timeout=600) as r:
            open(path, 'wb').write(r.read())
    return json.load(open(path, encoding='utf-8'))


def clean(text, lang):
    t = (text or '').replace('‏', '').replace('\r', '')
    if lang != 'ar':
        # «Narrated Abu Huraira:Allah's…», «… reported:The …» — пробел после двоеточия
        t = re.sub(r'(?<=[A-Za-z)\]]):(?=[A-Z"“‘\'])', ': ', t)
    paras = [re.sub(r'[ \t]+', ' ', p).strip() for p in t.split('\n')]
    return '\n\n'.join(p for p in paras if p)


def riyad_en():
    """«Рияд ас-Салихин» по-английски: AhmedBaset/hadith-json (тексты sunnah.com) — у них свой порядок хадисов,
    поэтому каждый наш хадис сопоставлен с их записью по арабскому тексту (riyad-map.json: номер → [индекс, сходство];
    проверено выборочно, совпадения верные и при сходстве 0.15). Нумерация — наша (стандартная, 1–1896)."""
    hj = json.load(open(os.path.join(CACHE, 'hj-riyad.json'), encoding='utf-8'))
    m = json.load(open(os.path.join(CACHE, 'riyad-map.json'), encoding='utf-8'))
    out = {}
    for n, (i, sc) in m.items():
        e = hj['hadiths'][i]['english']
        text = (e.get('narrator', '').strip() + '\n' + e.get('text', '').strip()).strip()
        text = re.sub(r'\s*\.\.$|\n+\s*\.$', '.', text)
        out[n] = [clean(text, 'en')]
    return out, {str(c['id']): c['english'] for c in hj['chapters']}


def numbers(cid, lang):
    """номер хадиса (как в наших файлах) → список текстов: основной и «другие версии»"""
    if cid == 'riyad':
        return riyad_en()
    ed = edition(f'{ED[lang]}-{cid}')
    out = {}
    if cid == 'muslim':
        ara = edition('ara-muslim')
        fuad = {h['hadithnumber']: h.get('arabicnumber') for h in ara['hadiths']}
        for h in ed['hadiths']:
            an = fuad.get(h['hadithnumber'])
            if not an:
                continue
            out.setdefault(str(int(float(an))), []).append(clean(h['text'], lang))
    else:
        for h in ed['hadiths']:
            n = h['hadithnumber']
            n = str(int(n)) if float(n) == int(n) else str(n)
            out.setdefault(n, []).append(clean(h['text'], lang))
    return out, ed['metadata']['sections']


def chapter_prefix(t):
    """«1. Глава: …» → «1. », «Глава 3. …» → «Глава 3. »; без номера — ''"""
    m = re.match(r'^(Глава\s+\d{1,4}\.\s*)', t)
    if m:
        return m.group(1)
    m = re.match(r'^(\d{1,4}\.\s*)', t)
    return m.group(1) if m else ''


def bab_title(ar0):
    """арабское название главы из первого абзаца вступления: «**١- بَابُ …**» → «بَابُ …»"""
    s = ar0.replace('**', '').strip()
    m = re.match(r'^[٠-٩\d]+\s*[-–]\s*(بَابُ?.*|باب.*)$', s)
    return m.group(1).strip() if m and len(m.group(1)) < 300 else ''


def build(lang):
    out_dir = os.path.join(DATA, 'hadith-lang', lang)
    index = json.load(open(os.path.join(SRC, 'index.json'), encoding='utf-8'))
    names = {}
    if lang in SURAH_WORD:
        names = {i + 1: s[0] for i, s in enumerate(json.load(open(os.path.join(DATA, 'surah-names', f'{lang}.json'), encoding='utf-8')))}
    books_out = {}
    for col in index['collections']:
        cid = col['id']
        titles = {}
        # у «Рияд ас-Салихин» есть только английский перевод
        cols = COLS + (['riyad'] if lang == 'en' else [])
        nums, sections = numbers(cid, lang) if cid in cols and lang != 'ar' or cid in COLS else ({}, {})
        for b in col['books']:
            if b['title'] in FRONT[lang]:
                titles[b['n']] = FRONT[lang][b['title']]
            elif cid == 'riyad' and lang == 'en':
                # главы — по-арабски (как у Бухари), английских названий глав в источнике нет
                titles[b['n']] = re.sub(r'^[٠-٩\d]+\s*[-–]\s*', '', b['ar']).strip()
            elif lang == 'ar' or cid not in cols:
                if lang == 'ar' and b.get('ar'):
                    titles[b['n']] = re.sub(r'^[٠-٩\d]+\s*[-–]\s*', '', b['ar']).strip()
            elif b.get('grp'):
                nm = names.get(b['no'], b['no'])
                titles[b['n']] = f'Surah {nm}' if lang == 'en' else f'{nm} Sûresi'
            elif lang == 'tr':
                tr_list = TR_BUKHARI if cid == 'bukhari' else TR_MUSLIM if cid == 'muslim' else []
                if cid == 'nawawi':
                    titles[b['n']] = 'Kırk Hadis'
                elif b['no'] < len(tr_list) and tr_list[b['no']]:
                    titles[b['n']] = tr_list[b['no']] + ('' if cid == 'bukhari' and b['no'] == 1 else ' Kitabı')
            else:
                s = (sections.get(str(b['no'])) or '').strip()
                if cid == 'nawawi':
                    s = 'Forty Hadith of an-Nawawi'
                elif cid == 'bukhari' and s and b['no'] != 1 and not s.startswith('The Book'):
                    s = f'The Book of {s}'
                if s:
                    titles[b['n']] = s
        if lang == 'ar':
            for g in col.get('groups', []):
                if g.get('ar'):
                    titles[f"g{g['g']}"] = re.sub(r'^[٠-٩\d]+\s*[-–]\s*', '', g['ar']).strip()
        elif cid == 'riyad' and lang == 'en':
            for g in col.get('groups', []):
                titles[f"g{g['g']}"] = sections.get(str(g['g']), g['title'])
        elif cid == 'bukhari':
            for g in col.get('groups', []):
                titles[f"g{g['g']}"] = 'The Book of Prophetic Commentary on the Qur’an' if lang == 'en' else 'Tefsir Kitabı'
        books_out[cid] = titles
        if cid not in cols and lang != 'ar':
            continue
        # файлы книг
        hit = miss = 0
        for b in col['books']:
            data = json.load(open(os.path.join(SRC, cid, f"{b['n']}.json"), encoding='utf-8'))
            items = data['items']
            # арабские названия глав (есть у Бухари во вступлениях глав)
            bab = {}
            for it in items:
                if it['ar'] and it['t'] not in bab:
                    tt = bab_title(it['ar'][0])
                    if tt:
                        bab[it['t']] = tt
            t_out, x_out = {}, {}
            cur, k = None, 0
            for i, it in enumerate(items):
                if cid in ('bukhari', 'muslim'):
                    pre = chapter_prefix(it['t'])
                    if pre:
                        t_out[i] = pre + bab.get(it['t'], '')
                    elif lang != 'ar' and it['t']:
                        # заголовки без номера («Глава. Книга …» у Муслима — вступление к книге)
                        t_out[i] = ''
                elif cid == 'nawawi' and lang != 'ar':
                    t_out[i] = f'{i + 1}.'
                elif cid == 'riyad' and lang == 'en':
                    t_out[i] = chapter_prefix(it['t'])
                # номер хадиса и версия
                if cid == 'riyad':
                    rn = re.match(r'^(\d{1,4})\.', it['t'])
                    cur, k = (rn.group(1) if rn else None), 0
                elif cid == 'nawawi':
                    cur, k = str(i + 1), 0
                elif it.get('h'):
                    cur, k = it['h'], 0
                elif it.get('h') == '':
                    k += 1
                else:
                    cur = None
                texts = nums.get(cur, []) if cur else []
                text = texts[k] if k < len(texts) else ''
                if lang == 'ar':
                    if not it['ar'] and text:
                        x_out[i] = text
                elif text:
                    x_out[i] = text
                    hit += 1
                elif it.get('h') is not None or cid == 'nawawi' or cur and cid == 'riyad':
                    miss += 1
            if lang == 'ar' and cid not in COLS:
                t_out = {}
            if not t_out and not x_out:
                continue
            path = os.path.join(out_dir, cid, f"{b['n']}.json")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            json.dump({'t': t_out, 'x': x_out}, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        if cid in cols:
            print(f'{lang} {cid}: с переводом {hit}, без перевода {miss}')
    os.makedirs(out_dir, exist_ok=True)
    json.dump({'books': books_out, 'source': 'fawazahmed0/hadith-api (Unlicense)'}, open(os.path.join(out_dir, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))




# ===== «Энциклопедия хадисов» (HadeethEnc.com) на языках: копия на Hugging Face quranlab/hadith (hadeethenc-<язык>) =====
#   python -X utf8 -I scripts/build-hadith-lang.py enc      — en, tr, ar, uz, uk (нужен pip install pyarrow)
# Тексты HadeethEnc можно распространять с указанием источника. Польза (hints) в копии нет — в других языках не показываем.
ENC_LANGS = ['en', 'tr', 'ar', 'uz', 'uk']
HF = 'https://huggingface.co/datasets/quranlab/hadith/resolve/main/hadeethenc-{0}/train-00000-of-00001.parquet'


def enc(lang):
    import pyarrow.parquet as pq
    path = os.path.join(CACHE, f'hadeethenc-{lang}.parquet')
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        print('скачиваю hadeethenc', lang)
        with urllib.request.urlopen(urllib.request.Request(HF.format(lang), headers={'User-Agent': 'Mozilla/5.0'}), timeout=600) as r:
            open(path, 'wb').write(r.read())
    rows = {r['hadeethenc_id']: r for r in pq.read_table(path).to_pylist()}
    topics = json.load(open(os.path.join(SRC, 'topics.json'), encoding='utf-8'))
    chunks = {}
    for hid, (chunk, _) in topics['hadiths'].items():
        r = rows.get(int(hid))
        if not r or not r['text']:
            continue
        sq = lambda s: re.sub(r'[ \t]+', ' ', (s or '').replace('\r', '')).strip()
        chunks.setdefault(chunk, {})[hid] = {
            't': sq(r['title']),
            # в арабском текст хадиса — поле ar, перевода нет
            'ru': '' if lang == 'ar' else sq(r['text']),
            'in': '' if lang == 'ar' else sq(r['intro']),
            'src': sq(r['attribution_text']), 'grade': sq(r['grade']), 'ex': sq(r['explanation']),
        }
    out = os.path.join(DATA, 'hadith-lang', lang, 'enc')
    os.makedirs(out, exist_ok=True)
    for chunk, d in chunks.items():
        json.dump(d, open(os.path.join(out, f'{chunk}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    # заголовки хадисов для списков тем (в topics.json — по-русски)
    titles = {hid: d['t'] for c in chunks.values() for hid, d in c.items()}
    json.dump(titles, open(os.path.join(out, 'titles.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    # названия тем: scripts/hadith-topics-lang.tsv (переведены вручную; для uz, uk — русские)
    import csv
    tsv = os.path.join(ROOT, 'scripts', 'hadith-topics-lang.tsv')
    names = {r['id']: r[lang] for r in csv.DictReader(open(tsv, encoding='utf-8'), delimiter='	')} if lang in ('en', 'tr', 'ar') else {}
    json.dump({'titles': titles, 'topics': names}, open(os.path.join(out, 'titles.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'enc {lang}: {sum(len(d) for d in chunks.values())} из {len(topics["hadiths"])}')


if __name__ == '__main__':
    if sys.argv[1:2] == ['enc']:
        for lang in (sys.argv[2:] or ENC_LANGS):
            enc(lang)
    else:
        for lang in (sys.argv[1:] or ['en', 'tr', 'ar']):
            build(lang)
