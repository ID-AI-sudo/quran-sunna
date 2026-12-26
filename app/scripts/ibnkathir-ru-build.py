import re,sys,html,json,os
D,META,OUT,QDIR=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4]
total={x['id']:x['ayahs'] for x in json.load(open(META,encoding='utf-8'))}
NL=chr(10)
AR=re.compile(r'[\u0600-\u06FF]')
def clean(x):
    x=re.sub(r'<sup[^>]*>.*?</sup>','',x,flags=re.S)
    x=re.sub(r'<br\s*/?>',' ',x)
    x=html.unescape(re.sub(r'<[^>]+>','',x))
    x=x.replace('\xa0',' ')
    return re.sub(r'\s+',' ',x).strip()
def ref(h,sid):
    m=re.search(r'(\d+)\s*[-–]\s*(\d+)\s*/\s*(\d+)\s*»?\s*$',h)
    if m and int(m.group(3))==sid: return (int(m.group(1)),int(m.group(2)))
    m=re.search(r'(\d+)\s*/\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*»?\s*$',h)
    if not m: return None
    a,b,c=int(m.group(1)),int(m.group(2)),m.group(3)
    if c: # S/A-B or A/S-? 
        return (b,int(c)) if a==sid else (a,a)
    if b==sid and a!=sid: return (a,a)
    if a==sid and b!=sid: return (b,b)
    return (a,a)
def stems(x): return {w[:5] for w in re.findall(r'[а-яё]+',x.lower()) if len(w)>3}
KU={}
def guess(h,sid,after):
    if not h.startswith('«'): return None
    if sid not in KU: KU[sid]=[(a['n'],stems(a.get('ku',''))) for a in json.load(open(QDIR+'/%03d.json'%sid,encoding='utf-8'))['ayahs']]
    hs=stems(h)
    if len(hs)<2: return None
    best=max(((len(hs&k)/len(hs),n) for n,k in KU[sid] if n>after),default=(0,0))
    return (best[1],best[1]) if best[0]>=0.6 else None
FAT=[('Бисми Лляхи Ррахмани',1),('Аль-хамду',2),('Ар-рахмани',3),('Малики',4),('Иййяка',5),('Ихдина',6),('Сырата',7)]
res={}; stats=[]
for f in open(D+'/list.txt').read().split():
    sid=int(f.split('-')[0]); T=total[sid]
    s=open(D+'/html/'+f+'.html',encoding='utf-8').read()
    i=s.find('class="tf-sura"'); j=s.find('Слушать суру',i); j=s.rfind('<h3',i,j)
    seg=s[i+len('class="tf-sura">'):j]
    m2=re.search(r'-(\d+)-(\d+)$',f) or re.search(r'-(\d+)()$',f)
    prange=(int(m2.group(1)),int(m2.group(2) or m2.group(1))) if sid==2 and m2 else None
    # blocks
    toks=re.split(r'(<h[234][^>]*>.*?</h[234]>|<p[^>]*>.*?</p>|<li[^>]*>.*?</li>)',seg,flags=re.S)
    secs=[]; cur=None; pre=[]
    def new(a,b):
        global cur
        cur={'from':a,'to':b,'lines':[],'body':0}; secs.append(cur)
    for t in toks:
        if not t.strip(): continue
        hm=re.match(r'<(h[234])',t)
        txt=clean(t)
        if not txt: continue
        if hm:
            if hm.group(1)=='h2' and not secs and not pre and 'Толкование' in txt: continue
            r=None
            if sid==1:
                for k,a in FAT:
                    if txt.startswith(k) or txt.startswith('«'+k): r=(a,a)
            else: r=ref(txt,sid) or guess(txt,sid,cur['to'] if cur else 0)
            if r and prange and not (prange[0]<=r[0]<=prange[1]): r=(prange[0],prange[0]) if not secs else None
            if r: r=(min(r[0],T),min(r[1],T))
            title=re.sub(r'\s*(?:\d+\s*[-–]\s*)?\d+\s*/\s*\d+(?:\s*[-–]\s*\d+)?\s*(»?)\s*$',r'\1',txt)
            if r and not (cur and cur['from']==r[0] and not cur['body']):
                if cur and r[0]<=cur['from']: r=None  # повтор/возврат номера: продолжение раздела
            if r and not (cur and cur['from']==r[0] and not cur['body']):
                new(r[0],r[1])
            if sid==1 and r and txt.startswith('Бисми'): pass
            (cur['lines'] if cur else pre).append('## '+title)
            continue
        isayat="class='ayat'" in t[:40] or 'class="ayat"' in t[:40]
        m=re.match(r'\((\d+)\)\s*﴾',txt)
        if m and sid!=1:
            n=int(m.group(1))
            if cur and (n<=cur['to'] ): pass
            elif cur and not cur['body']: cur['to']=max(cur['to'],n)
            else: new(n,n)
            txt=txt[len(m.group(0))-1:]
        target=cur['lines'] if cur else pre
        target.append(txt)
        if cur and not isayat and not m: cur['body']+=1
    if not secs:
        res.setdefault(sid,{})[str(T)]=NL.join(pre); stats.append((f,'WHOLE',1,T,T,T)); continue
    secs[0]['lines']=pre+secs[0]['lines']
    # merge sections without commentary into next
    merged=[]
    for k,x in enumerate(secs):
        if merged and merged[-1]['body']==0:
            p=merged.pop(); x={'from':p['from'],'to':max(p['to'],x['to']),'lines':p['lines']+x['lines'],'body':x['body']}
        merged.append(x)
    if prange: pend=prange[1]
    else:
        pend=merged[-1]['to']
        if merged[-1]['from']>=T-10 and (len(merged)>1 or T<=12): pend=T
    d=res.setdefault(sid,{})
    for k,x in enumerate(merged):
        nxt=merged[k+1]['from'] if k+1<len(merged) else pend+1
        to=x['to']
        if nxt-1-to<=10: to=nxt-1
        to=max(min(to,T),x['from'])
        key=str(to)
        d[key]=(d.get(key,'')+NL+NL.join(x['lines'])).strip()
        if nxt-1>to and k+1<len(merged): d.setdefault(str(nxt-1),'')  # пропуск: аяты без толкования
    stats.append((f,len(merged),merged[0]['from'],merged[-1]['from'],pend,T))
os.makedirs(OUT,exist_ok=True)
for sid,d in res.items():
    json.dump(d,open(f'{OUT}/{sid:03d}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
with open(D+'/stats.txt','w',encoding='utf-8') as o:
    for x in stats: print(*x,file=o)
