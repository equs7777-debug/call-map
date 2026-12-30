# 공개 지도 자료(OpenStreetMap)로 주소·건물·자전거 검색 자료를 만들고 화면에 검색 기능을 붙인다
import osmium,pyproj,shapely,numpy as np,json,re,sys,os,collections
from shapely.geometry import Polygon
pbf,site=sys.argv[1:3]
PJ=pyproj.Transformer.from_crs(4326,5179,always_xy=True)
KEYS=('building','amenity','shop','office','tourism','leisure','healthcare','craft','historic','public_transport','landuse','place','aeroway','club','man_made')
A=[];bikes=[]
for o in osmium.FileProcessor(pbf).with_locations('flex_mem').with_areas():
    t=o.tags
    if not len(t) or o.is_way() or o.is_relation(): continue
    n=t.get('name:ko') or t.get('name') or '';hn=t.get('addr:housenumber')
    keep=n and any(k in t for k in KEYS);bk=t.get('amenity')=='bicycle_rental'
    if not(keep or hn or bk): continue
    if o.is_node():
        if t.get('highway') or t.get('railway'): continue
        lo,la=o.location.lon,o.location.lat
    else:
        try: P=[(p.lon,p.lat) for p in next(iter(o.outer_rings()))]
        except Exception: continue
        X=[p[0] for p in P];Y=[p[1] for p in P];lo=(min(X)+max(X))/2;la=(min(Y)+max(Y))/2
    if bk: bikes.append((n,str(dict(t)),lo,la));continue
    k=next((k for k in KEYS if k in t and k!='building'),'building' if 'building' in t else '')
    A.append((n if keep else '',t.get('addr:street') or t.get('addr:place') or '',hn or '',k+'='+t.get(k,''),t.get('building',''),lo,la))
def xy(L):
    x,y=PJ.transform([a[-2] for a in L],[a[-1] for a in L]);return [(round((p-7e5)/10,1),round((q-13e5)/10,1)) for p,q in zip(x,y)]
A=[a[:5]+p for a,p in zip(A,xy(A))];bikes=[b[:2]+p for b,p in zip(bikes,xy(bikes))]
# 시군구 경계
AB={c:i for i,c in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/')}
def dec(t):
    o=[];x=y=k=sh=v=0
    for c in t:
        d=AB[c];v+=(d&31)<<sh
        if d&32: sh+=5;continue
        q=-(v>>1) if v&1 else v>>1;v=sh=0
        if k==0: x+=q;k=1
        else: y+=q;k=0;o.append((x,y))
    return o
G=json.load(open(site+'/sgg.json'));P=[];I=[]
for i,g in enumerate(G):
    for r in g[5]:
        for s in r.split(';'):
            q=dec(s)
            if len(q)>3: P.append(Polygon(q).buffer(0));I.append(i)
T=shapely.STRtree(P);I=np.array(I)
def sgg(L):
    r=np.full(len(L),-1);a,b=T.query_nearest(shapely.points(np.array(L,float)),max_distance=300,all_matches=False);r[a]=I[b];return r
# 도로명 주소
def road(s):
    s=re.sub(r'\s+','',re.sub(r'\(.*?\)','',s))
    if not re.search('[가-힣]',s): return ''
    m=re.search(r'([가-힣0-9·A-Za-z]*(?:로|길))$',re.sub(r'[A-Za-z]+-?r?o?$','',s));return m[1] if m else ''
def h(s):
    v=0
    for c in s: v=(v*31+ord(c))%1000003
    return v%40
rows=[]
for a in A:
    s=road(a[1]);m=re.match(r'^(?:지하)?(\d{1,5})(?:-(\d{1,4}))?$',re.sub(r'\s','',a[2]))
    if s and m: rows.append((s,int(m[1]),int(m[2] or 0),a[5],a[6]))
D=collections.defaultdict(lambda:collections.defaultdict(list))
for r,i in zip(rows,sgg([r[3:] for r in rows])):
    if i>=0: D[r[0]][int(i)].append(r[1:])
S=[{} for _ in range(40)]
for n in D:
    o=[]
    for i in sorted(D[n]):
        q=collections.defaultdict(list)
        for a,b,x,y in D[n][i]: q[(a,b)].append((x,y))
        L=np.array([l[2:] for l in D[n][i]]);m=np.median(L,axis=0);cx,cy=map(int,L[np.argmin(np.hypot(*(L-m).T))]);t=[]
        for (a,b),v in sorted(q.items()):
            x,y=np.median(np.array(v),axis=0);t.append(f"{a}{'-'+str(b) if b else ''},{round(x-cx)},{round(y-cy)}")
        o.append([i,cx,cy,';'.join(t)])
    S[h(n)][n]=o
for d in('a','b'): os.makedirs(f'{site}/find/{d}',exist_ok=True)
def save(p,o): json.dump(o,open(f'{site}/{p}','w'),ensure_ascii=False,separators=(',',':'))
for i,s in enumerate(S): save(f'find/a/{i}.json',s)
open(site+'/find/roads.txt','w').write('\n'+'\n'.join(sorted(D))+'\n')
# 건물·가게 이름
DROP=set('amenity=shelter public_transport=stop_position public_transport=platform leisure=playground tourism=information man_made=bridge amenity=recycling amenity=toilets amenity=bench amenity=vending_machine amenity=atm leisure=pitch man_made=pipeline'.split())
BIG=set('tourism=hotel amenity=hospital amenity=school amenity=university amenity=townhall amenity=police shop=mall shop=department_store amenity=courthouse leisure=park'.split())
def b36(v): return ''.join('0123456789abcdefghijklmnopqrstuvwxyz'[v//36**i%36] for i in(3,2,1,0))
seen={};cell=collections.defaultdict(lambda:collections.defaultdict(set))
for n,_,_,k,bd,x,y in A:
    n=re.sub(r'\s+',' ',n).strip()
    if not n or k in DROP or not(0<x<69000 and 0<y<80000): continue
    if re.match(r'^(제?\d{1,4}|[가-하A-Z])\s?동?$',n):
        if bd: c=(int(x)//800,int(y)//800);cell[(c[0]*7+c[1]*13)%20][f'{c[0]}_{c[1]}'].add(f"{re.sub(r'[^0-9]','',n) or n[0]},{round(x)},{round(y)}")
        continue
    if re.match(r'^(상가|정자|관리사무소|경비실|주차장|화장실|.)$',n) or len(n)>40: continue
    x,y=round(x),round(y);c=k.split('=')[0];big=int(bool(bd) and c not in('shop','amenity') or c in('building','landuse','office','aeroway') or k in BIG)
    e=seen.setdefault((n,x//8,y//8),[0,x,y])
    if big>e[0]: e[:]=[1,x,y]
open(site+'/find/names.txt','w').write('\n'+'\n'.join(f'{e[0]}{b36(e[1])}{b36(e[2])}{n}' for n,e in sorted((k[0],e) for k,e in seen.items()))+'\n')
for i in range(20): save(f'find/b/{i}.json',{c:';'.join(sorted(q)) for c,q in cell[i].items()})
# 자전거 대여소
B=[];pos=[b[2:] for b in bikes]
for (n,t,x,y),i in zip(bikes,sgg(pos)):
    s=0 if re.search('따릉이|Seoul Bike|Ttareungi',t) else 1
    if i<0 or s and(G[i][0] in('서울','대전','세종') or '창원' in G[i][1] or re.search('피프틴|Goyang',t)): continue
    if not any(abs(b[2]-x)<1 and abs(b[3]-y)<1 for b in B): B.append([s,re.sub(r'^\d+\.\s*','',n) or G[i][1].split()[0]+' 자전거 대여소',x,y])
save('bike.json',B)
print('도로',len(D),'주소',len(rows),'이름',len(seen),'자전거',len(B))
assert len(rows)>3e5 and len(seen)>3e5 and len(B)>2000
# 화면에 기능 붙이기
p=site+'/index.html';s=open(p).read();J1,J2=open(os.path.dirname(os.path.abspath(__file__))+'/search.js').read().split('\n//--\n')
def R(a,b):
    global s
    assert s.count(a)==1,(a[:50],s.count(a));s=s.replace(a,b)
R('function go(raw){',J1+'\nfunction goDong(raw){')
R("\n$('bar').onsubmit=",'\n'+J2.rstrip()+"\n$('bar').onsubmit=")
R("$('q').onfocus=()=>$('q').select();","$('q').onfocus=()=>{$('q').select();ft('names.txt').catch(()=>{});ft('roads.txt').catch(()=>{})};")
R(' if(v.s>.12)for(const z of Y.sort(',' drawBikes(inn,free,box,dot);\n if(v.s>.12)for(const z of Y.sort(')
R('<p id="dist"></p>','<p id="dist"></p><p id="bk"></p>')
R('focus(z,z.h?1.1:1.5)}','bikeLine();focus(z,z.h?1.1:1.5)}')
R('function show(h){zsel=null;',"function show(h){zsel=null;$('bk').textContent='';")
R("(d?d.sd+' '+d.sg+' '+d.n:'지도 밖');","(d?d.sd+' '+d.sg+' '+d.n:'지도 밖');{const b=bikeOn&&bikeNear(me);if(b)$('msg').textContent+=' · 자전거 '+b.n+' '+km(me,b)+(b.c==null?'':' '+b.c+'대')}")
i=s.index('</div></div>',s.index('<div id="key">'));s=s[:i]+'<button id="bkb" type="button" aria-pressed="true"><b style="background:#b6e34b;color:#14202b">자</b><span></span></button>'+s[i:]
R('#key [hidden]{display:none}','#key [hidden]{display:none}#key #bkb{pointer-events:auto;font-size:14px;min-height:40px;padding:0 12px 0 8px;border:1px solid var(--line);border-radius:11px}#key #bkb span{background:none;padding:0}#bkb[aria-pressed=false]{opacity:.75}#bk{color:#cdef7d!important}#bk:empty{display:none}')
R('if(moved<8&&!P.size&&v.s>.03){',"if(moved<8&&!P.size&&bikeOn&&v.s>=.5){let r=null,m=18;for(const b of BK){const d=Math.hypot(sx(b.x)-e.offsetX,sy(b.y)-e.offsetY);if(d<m){m=d;r=b}}if(r){hits=[];$('msg').textContent='';const s={...v};showBike(r);v=s;paint();return}}if(moved<8&&!P.size&&v.s>.03){")
s=re.sub('(<input id="q"[^>]*placeholder=")[^"]*',r'\1동·역·주소·건물 이름',s);s=re.sub('<title>[^<]*','<title>대리 콜 지도',s)
s=re.sub('<h2>말로 찾기</h2><p>.*?</p>','<h2>찾을 수 있는 것</h2><p>동, 역, 도로명 주소, 건물·아파트·가게 이름을 찾습니다. 지도에 없는 번호는 옆 번호로 어림하고 그렇다고 알려 줍니다. 번지 주소는 동까지만 찾습니다. 오픈스트리트맵에 없는 곳은 빠져 있습니다.</p><h2>공유자전거</h2><p>연두색 동그라미가 대여소입니다. 가까이서는 남은 대수가 나오고, 모르면 자라고 적습니다. 대전과 세종만 남은 대수가 나옵니다. 서울은 위치만, 창원은 1년 전 위치입니다. 자료: OpenStreetMap, CityBikes.</p><h2>말로 찾기</h2><p>노란 마이크를 누르면 바로 듣기 시작합니다. 말을 멈추면 바로 찾습니다.</p>',s)
if 'mic.js' not in s: R('</body></html>','<script src="mic.js"></script></body></html>')
open(p,'w').write(s)
