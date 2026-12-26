# База городов для времени намаза: из GeoNames cities15000 (CC BY 4.0, geonames.org).
# python scripts/cities-build.py <cities15000.txt> public/data/cities.json <ru_names.tsv>
# ru_names.tsv — строки alternateNamesV2 с языком ru для этих городов (id, lang, name, preferred, short, colloquial, historic)
import sys, json, re
src, out = sys.argv[1], sys.argv[2]
RU = {}
for l in open(sys.argv[3], encoding='utf-8'):
    gid, lang, nm, pref, short, coll, hist = (l.rstrip('\n').split('\t') + [''] * 7)[:7]
    if lang != 'ru' or coll == '1' or hist == '1': continue
    score = (pref == '1') * 2 + (short != '1')
    if gid not in RU or score > RU[gid][0]: RU[gid] = (score, nm)
CIS = {'KZ','RU','UZ','KG','TJ','TM','AZ','BY','UA','GE','AM','MD'}
tzs, tzi, rows = [], {}, []
for line in open(src, encoding='utf-8'):
    f = line.rstrip('\n').split('\t')
    name, ascii_, alts, lat, lon, fcl, fcode, cc, pop, tz = f[1], f[2], f[3], float(f[4]), float(f[5]), f[6], f[7], f[8], int(f[14] or 0), f[17]
    if not (pop >= 40000 or (cc in CIS and pop >= 15000) or fcode == 'PPLC'): continue
    ru = RU[f[0]][1] if f[0] in RU else ''
    if tz not in tzi: tzi[tz] = len(tzs); tzs.append(tz)
    rows.append([ru if ru != name else '', name, cc, round(lat, 3), round(lon, 3), tzi[tz], pop // 1000])
rows.sort(key=lambda r: -r[6])
json.dump({'src': 'GeoNames (CC BY 4.0)', 'tz': tzs, 'c': rows}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows))
