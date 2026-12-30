// 주소·건물 이름 찾기 (find/ 자료: OpenStreetMap)
const FT={},ft=(u,j)=>FT[u]||=fetch('find/'+u).then(r=>{if(!r.ok)throw 0;return j?r.json():r.text()}).catch(e=>{delete FT[u];throw e});
const esc=s=>s.replace(/[\\^$.*+?()[\]{}|]/g,'\\$&'),regOf=d=>[d.sd,...d.sg.split(' '),...d.sg.split(' ').map(stem),d.n,stem(d.n),...d.names.flatMap(n=>[norm(n),stem(norm(n))])];
const inReg=(q,w)=>{const d=place(q);return!!d&&regOf(d).includes(w)};
let REG=null;const regs=()=>REG||=new Set(D.flatMap(regOf).concat(G.flatMap(g=>[g.sd])).filter(w=>w.length>1).concat(['서울시','서울특별시','인천시','인천광역시','부산시','경기도']));
const wreg=w=>w.replace(/(특별시|광역시|특별자치시|특별자치도)$/,'').replace(/^(서울|인천|부산|대구|대전|광주|울산|경기|강원|제주)(시|도)$/,'$1');
// 앞에 붙은 지역 이름을 떼어 낸다: 구로구디지털로 -> [구로구], 디지털로
const cut=s=>{const R=[];for(let k=0;k<4;k++){let b='';for(let i=Math.min(s.length-2,12);i>1;i--)if(regs().has(s.slice(0,i))){b=s.slice(0,i);break}if(!b)break;R.push(wreg(b));s=s.slice(b.length)}return[R,s]};
const cost=q=>me?Math.log2(1+Math.hypot(q.x-me.x,q.y-me.y)/100):0;
const hsh=s=>{let v=0;for(const c of s)v=(v*31+c.charCodeAt(0))%1000003;return v%40};
async function byRoad(q){
 const m=[...q.matchAll(/(로|길)(?:지하)?(\d{1,5})(?:(?:-|의|다시)(\d{1,4}))?(?!\d|번?길|-\d|가)/g)].pop(),f=m?q.slice(0,m.index+1):/(로|길)$/.test(q)?q:'';if(!f)return null;
 const all=await ft('roads.txt');let s='';for(let i=0;i<f.length-1;i++)if(all.includes('\n'+f.slice(i)+'\n')){s=f.slice(i);break}if(!s)return null;
 const R=[];let pre=f.slice(0,f.length-s.length);while(pre){const[r,x]=cut(pre+'  ');if(!r.length)break;R.push(...r);pre=x.trim();if(pre.length<2)break}
 const a=m?+m[2]:0,b=m&&m[3]?+m[3]:0,L=[];
 for(const[i,cx_,cy_,t]of(await ft('a/'+hsh(s)+'.json',1))[s]||[]){const g=G[i],ws=[g.sd,...g.sg.split(' '),...g.sg.split(' ').map(stem)];if(R.some(w=>!ws.includes(w)&&G.some(g=>g.sd===w||g.sg.split(' ').some(p=>p===w||stem(p)===w))))continue;
  const e={g,x:cx_,y:cy_,k:0};
  if(a&&t){const N=t.split(';').map(z=>{const[n,x,y]=z.split(','),[p,o]=n.split('-');return{a:+p,b:+(o||0),x:cx_+ +x,y:cy_+ +y}}),h=N.find(n=>n.a===a&&n.b===b)||N.find(n=>n.a===a);
   if(h)Object.assign(e,{x:h.x,y:h.y,k:h.b===b?3:2});
   else{const S=N.filter(n=>n.a%2===a%2),lo=S.filter(n=>n.a<a).pop(),hi=S.find(n=>n.a>a);if(lo&&hi&&hi.a-lo.a<=80){const r=(a-lo.a)/(hi.a-lo.a);Object.assign(e,{x:lo.x+(hi.x-lo.x)*r,y:lo.y+(hi.y-lo.y)*r,k:2})}else{const o=[lo,hi].filter(Boolean).sort((p,q)=>Math.abs(p.a-a)-Math.abs(q.a-a))[0];if(o&&Math.abs(o.a-a)<=20)Object.assign(e,{x:o.x,y:o.y,k:2})}}}
  L.push(e)}
 if(!L.length)return null;L.sort((p,q)=>(q.k>1)-(p.k>1)||(R.length||me?0:q.k-p.k)||cost(p)-cost(q));
 const n=s+(a?' '+a+(b?'-'+b:''):''),best=L[0].k>1?L.filter(e=>e.k>1):L;
 return{exact:!!a,L:best.map(e=>({n,x:e.x,y:e.y,note:a&&e.k<3?e.k===2?'이 번호가 지도에 없어 바로 옆 번호로 어림한 위치입니다.':'이 번호가 지도에 없어 도로 가운데를 표시했습니다.':''}))}}
async function byName(raw){
 let q=raw.normalize('NFC').trim().replace(/\s*(으로|까지|에서)?\s*(찾아줘|찾아|검색해줘|검색|어디야|보여줘|가줘)요?$/,'').replace(/\s*(지하)?\d+층$/,''),no='';const all=await ft('names.txt');
 const bm=q.match(/^(.*\D)\s*(\d{1,4})동$/);if(bm&&norm(bm[1]).length>2){q=bm[1];no=bm[2]}
 const run=q=>{const full=norm(q),[R,rest]=cut(full),W=[...new Set(q.split(/\s+/).map(norm).filter(Boolean))],best=new Map();
  for(const T of[[full],W.length>1?W:null,R.length&&rest.length>1?[...R,rest]:null]){if(!T)continue;const key=T.filter(w=>!regs().has(w)||T.length===1).sort((a,b)=>b.length-a.length)[0];if(!key||key.length<2&&!/^\D$/.test(key))continue;
   const re=new RegExp([...key].map(esc).join('[ ·.,()-]*'),'gi');let m,c=0;while((m=re.exec(all))&&c<6000){const i=all.lastIndexOf('\n',m.index)+1;let e=all.indexOf('\n',m.index);re.lastIndex=e;if(m.index<i+9)continue;c++;
    const n=all.slice(i+9,e),nn=norm(n).toLowerCase(),p={n,x:parseInt(all.slice(i+1,i+5),36),y:parseInt(all.slice(i+5,i+9),36),big:+all[i]};let hit=0,ok=true;for(const w of T){if(nn.includes(w.toLowerCase()))hit+=w.length;else if(T.length>1&&inReg(p,wreg(w)))hit+=.5;else{ok=false;break}}if(!ok)continue;
    p.s=60*Math.min(1,hit/nn.length)+(p.big?22:0)+(nn.startsWith(key.toLowerCase())?6:0)+(T.length>1?8:0)-4*cost(p);const k=n+(p.x>>3)+'_'+(p.y>>3);if(!best.has(k)||best.get(k).s<p.s)best.set(k,p)}}
  return[...best.values()].sort((a,b)=>b.s-a.s)};
 let L=run(q);if(!L.length&&/아파트$/.test(norm(q))&&norm(q).length>4)L=run(q.replace(/\s*아파트\s*$/,''));if(!L.length){const A={고대:'고려대학교',연대:'연세대학교',이대:'이화여자대학교',서울대:'서울대학교',건대:'건국대학교',홍대:'홍익대학교',중대:'중앙대학교',한대:'한양대학교'},k=Object.keys(A).find(k=>norm(q).startsWith(k)&&!norm(q).startsWith(A[k]));if(k)L=run(norm(q).replace(k,A[k]))}if(!L.length)return null;
 if(me){const t=norm(L[0].n),S=L.filter(p=>norm(p.n)===t).sort((a,b)=>cost(a)-cost(b));L=[...S,...L.filter(p=>norm(p.n)!==t)];L[0].s=Math.max(...L.map(p=>p.s))}
 L=L.filter(p=>p.s>L[0].s-30).filter((p,i,A)=>A.findIndex(o=>Math.hypot(o.x-p.x,o.y-p.y)<6)===i).slice(0,12);
 if(no)for(const p of L.slice(0,4)){const C=new Set();for(const a of[-40,40])for(const b of[-40,40])C.add(Math.floor((p.x+a)/800)+'_'+Math.floor((p.y+b)/800));let z=null;for(const c of C){const[i,j]=c.split('_'),t=(await ft('b/'+(i*7+j*13)%20+'.json',1).catch(()=>({})))[c]||'';for(const o of t.split(';')){const[n,x,y]=o.split(',');if(n!==no)continue;const d=Math.hypot(x-p.x,y-p.y);if(d<40&&(!z||d<z.d))z={d,x:+x,y:+y}}}
  if(z){p.x=z.x;p.y=z.y;p.n+=' '+no+'동'}else p.note=no+'동 위치는 지도에 없어 단지 가운데를 표시했습니다.'}
 return L}
const kakaoFor=q=>{const a=document.createElement('a');a.href='https://map.kakao.com/link/search/'+encodeURIComponent(q);a.target='_blank';a.rel='noopener';a.textContent='카카오맵에서 찾기';a.style.cssText='display:inline-block;padding:10px 0 4px;color:#ffd23f;font-weight:700';return a};
const say=(t,q)=>{$('msg').textContent=t+' ';if(q)$('msg').append(kakaoFor(q))};
const showSpots=(L,q)=>{hits=[];sel=null;const one=p=>{showZone({n:p.n,h:0,ev:'',x:p.x,y:p.y,d:[]});if(L.length>1)$('list').replaceChildren(...L.map(o=>{const b=document.createElement('button'),d=place(o);b.type='button';b.textContent=o.n+' · '+(d?d.sg.split(' ').pop()+' '+d.n:'')+(me?' '+km(me,o):'');b.setAttribute('aria-pressed',o===p);b.onclick=()=>one(o);return b}));
  if(p.note)say(p.note,q);else $('msg').textContent=L.length>1?'비슷한 곳이 '+L.length+'곳 있습니다. 아래에서 고르세요.':''};requestAnimationFrame(()=>{size();one(L[0])})};
const sure=(q,r)=>{const h=r.hits?.[0];if(!h||r.near)return!!r.area;for(const n of[norm(h.n),stem(norm(h.n))])if(q.includes(n)){let l=q.replace(n,'');for(const w of[...h.d.reg,'특별시','광역시'].sort((a,b)=>b.length-a.length))l=l.replace(w,'');if(l.length<2)return true}return false};
let turn=0;const hanNum=k=>{let t=0,c=0;for(const x of k){const i='일이삼사오육칠팔구'.indexOf(x)+1;if(i)c=i;else{t+=(c||1)*{십:10,백:100,천:1000}[x];c=0}}return t+c};
async function go(raw){if(!D.length)return;const q=raw.trim().replace(/((?:로|길)\s*)([일이삼사오육칠팔구]*[십백천][일이삼사오육칠팔구십백천]*)(?=\s*(?:번지|번|번길|길)?$)/,(m,a,k)=>a+hanNum(k)),nq=norm(q),id=++turn;if(!q)return;$('q').value=q;$('how').hidden=true;
 if(/^(내위치|내주변|콜$|근처|주변|가까운곳|여기)/.test(nq)&&me)return goDong(q);
 const load=()=>{$('msg').textContent='주소와 건물을 찾는 중입니다'};
 try{
  const lot=nq.match(/^(.*(?:동|리|가|읍|면))(산)?(\d{1,4})(-\d{1,4})?(번지)?$/);
  if(/(로|길)(지하)?\d/.test(nq)){load();const r=await byRoad(nq);if(id!==turn)return;if(r&&r.exact)return showSpots(r.L,q)}
  if(lot&&sure(lot[1],find(lot[1]))){goDong(lot[1]);$('q').value=q;return setTimeout(()=>{$('kakao').href='https://map.kakao.com/link/search/'+encodeURIComponent(q);say('번지 주소는 동까지만 찾습니다. 정확한 자리는',q)},120)}
  if(/가$/.test(nq)&&known(nq+'역'))return goDong(nq+'역');
  const f0=find(q);if(me&&f0.hits&&f0.hits.every(h=>norm(h.n)!==nq)&&!f0.area){const s=O?.s.filter(([n])=>norm(n)===nq+'역'||norm(n)===nq).map(([n,x,y])=>Math.hypot(x-me.x,y-me.y)).sort((a,b)=>a-b)[0],h=Math.min(...f0.hits.map(h=>Math.hypot(h.d.x-me.x,h.d.y-me.y)));if(s<h*.4)return goDong(nq+'역')}
  if(known(nq)||sure(nq,f0))return goDong(q);
  const nd=nq.replace(/제?\d+(?=동$)/,'');if(nd!==nq&&sure(nd,find(nd)))return goDong(nd);
  load();const r=await byRoad(nq);if(id!==turn)return;if(r)return showSpots(r.L,q);
  const L=await byName(q);if(id!==turn)return;if(L)return showSpots(L,q);
 }catch(e){if(id!==turn)return;if(!sure(nq,find(q))&&!find(q).hits){say('주소 자료를 불러오지 못했습니다. 통신 상태를 확인하고 다시 찾아 주세요.',q);return}}
 sel=zsel=null;$('msg').textContent='';goDong(q);if(!hits.length&&!/시군구/.test($('msg').textContent))say('"'+q+'"을(를) 찾지 못했습니다.',q)}
const known=nq=>all().some(z=>norm(z.n)===nq)||(nq.length>2&&nq.endsWith('역')&&(all().some(z=>norm(z.n).startsWith(nq))||!!O?.s.some(([n])=>norm(n)===nq||nq.endsWith(norm(n))&&norm(n).length>2&&cut(nq.slice(0,-norm(n).length)+'  ')[1].trim()==='')));
//--
// 공유자전거 대여소: 위치는 bike.json(OpenStreetMap), 남은 대수는 CityBikes 공개 자료(20분 안의 것만 숫자로 표시)
let BK=[],bikeOn=true;try{bikeOn=localStorage.getItem('bike')!=='0'}catch{}
const BS={0:'서울 따릉이',1:'자전거 대여소',2:'대전 타슈',3:'세종 어울링',4:'창원 누비자'},BN=[['seoul-bike',0,37.55,126.99,2200],['tashu',2,36.35,127.38,1900],['eoulling-sejong',3,36.52,127.27,1700],['nubija-changwon',4,35.22,128.65,2400]].map(([id,s,la,lo,r])=>{const[x,y]=proj(la,lo);return{id,s,x,y,r,t:0,every:9e4}});
const inApp=!!self.claude||/claude/.test(location.hostname);
const bikeLive=()=>{if(inApp||!bikeOn||document.hidden||v.s<.02)return;for(const n of BN){if(Math.abs(v.x-n.x)>n.r+W/2/v.s||Math.abs(v.y-n.y)>n.r+H/2/v.s||Date.now()-n.t<n.every)continue;n.t=Date.now();
 fetch('https://api.citybik.es/v2/networks/'+n.id+'?fields=stations').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{const S=j.network.stations,at=Math.max(...S.map(s=>Date.parse(String(s.timestamp).replace(/\+00:00Z$/,'Z'))||0)),ok=Date.now()-at<12e5;if(!ok)n.every=36e5;if(!ok&&n.s===0)return;
  BK=BK.filter(b=>b.s!==n.s).concat(S.map(s=>{const[x,y]=proj(s.latitude,s.longitude);return{s:n.s,n:String(s.name).replace(/^\d+\.\s*/,'').replace(/_/g,' ').trim(),x,y,c:ok?+s.free_bikes||0:null,at}}));paint();bikeLine()}).catch(()=>{n.every=3e5})}};
setInterval(bikeLive,3e4);
const bikeTxt=b=>BS[b.s]+(b.c==null?b.s===4?' · 남은 대수는 알 수 없음(1년 전 위치 자료)':b.s===1?' · 운영 여부는 확인하세요':' · 남은 대수는 앱에서 확인하세요':' · 지금 '+b.c+'대 ('+hm(new Date(b.at))+' 기준)');
const bikeNear=q=>{let r=null,m=100;for(const b of BK){if(b.c===0)continue;const d=Math.hypot(b.x-q.x,b.y-q.y);if(d<m){m=d;r=b}}return r};
const bikeLine=()=>{const q=zsel,b=q&&!q.bike&&bikeOn?bikeNear(q):null;$('bk').textContent=b?'가까운 자전거: '+b.n+' '+dir(q,b)+' '+km(q,b)+(b.c==null?'':' · '+b.c+'대'):''};
const showBike=b=>{showZone({n:b.n,h:0,ev:'',x:b.x,y:b.y,d:[],bike:1});$('call').textContent=bikeTxt(b);addBtn(null)};
const drawBikes=(inn,free,box,dot)=>{if(!bikeOn||!BK.length)return;bikeLive();
 if(v.s<.5){const far=v.s<.05,c=far?1500:2**Math.ceil(Math.log2(150/v.s)),M=new Map();for(const b of BK){if(!far&&!inn(b))continue;const k=far&&b.s!==1?'s'+b.s:Math.floor(b.x/c)+'_'+Math.floor(b.y/c),o=M.get(k)||{x:0,y:0,n:0,s:b.s};o.x+=b.x;o.y+=b.y;o.n++;M.set(k,o)}
  for(const o of[...M.values()].sort((a,b)=>b.n-a.n)){if(o.n<(far?8:1))continue;const X=sx(o.x/o.n),Y0=sy(o.y/o.n),t=(far&&o.s!==1?BS[o.s].split(' ')[1]:'자전거')+' '+o.n.toLocaleString()+'곳';cx.font='700 13px '+FONT;const w=cx.measureText(t).width/2+8;for(const d of[0,28,-28,52,-52]){const Y=Y0+d,B=[X-w,Y-12,X+w,Y+12];if(!free(B))continue;box.push(B);cx.beginPath();cx.roundRect(X-w,Y-11,w*2,22,8);cx.fillStyle='#b6e34b';cx.fill();cx.lineWidth=1.5;cx.strokeStyle='#0c141b';cx.stroke();cx.fillStyle='#14202b';cx.fillText(t,X,Y+.5);break}}return}
 for(const b of BK){if(!inn(b))continue;const X=sx(b.x),Y=sy(b.y),e=b.c===0;if(v.s<.9){dot(X,Y,3.9,'#0c141b');dot(X,Y,2.8,e?'#8b98a1':'#b6e34b');continue}
  if(!free([X-9,Y-9,X+9,Y+9]))continue;box.push([X-9,Y-9,X+9,Y+9]);dot(X,Y,11.5,'#0c141b');dot(X,Y,10,e?'#8b98a1':'#b6e34b');cx.font='800 12px '+FONT;cx.fillStyle='#14202b';cx.fillText(b.c==null?'자':b.c,X,Y+.5)}};
const bikeBtn=()=>{$('bkb').setAttribute('aria-pressed',bikeOn);$('bkb').lastChild.textContent=bikeOn?'자전거 끄기':'자전거 켜기'};
$('bkb').onclick=()=>{bikeOn=!bikeOn;try{localStorage.setItem('bike',bikeOn?'1':'0')}catch{}bikeBtn();bikeLine();paint()};bikeBtn();
fetch('bike.json').then(r=>r.json()).then(L=>{BK=L.map(([s,n,x,y])=>({s,n,x,y,c:null})).concat(BK.filter(b=>b.s>1||b.c!=null));if(BK.some(b=>b.s===0&&b.c!=null))BK=BK.filter(b=>b.s!==0||b.c!=null);paint()}).catch(()=>{});
