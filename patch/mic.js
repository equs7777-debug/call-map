// 노란 마이크: 누르는 즉시 듣기 화면을 띄우고 받아쓴다
(()=>{const $=i=>document.getElementById(i),SR=self.SpeechRecognition||self.webkitSpeechRecognition,b=document.createElement('div');
b.id='ear';b.hidden=true;b.innerHTML='<style>#ear{position:fixed;inset:0;z-index:20;background:rgba(12,20,27,.94);display:grid;place-content:center;justify-items:center;gap:18px;padding:24px;text-align:center}#ear[hidden]{display:none}#ear .o{width:132px;height:132px;border-radius:50%;background:#ff4b3a;display:grid;place-items:center;animation:ear 1.1s ease-in-out infinite alternate}#ear.x .o{background:#4b6070;animation:none}@keyframes ear{to{box-shadow:0 0 0 30px rgba(255,75,58,.28)}}#ear p{margin:0;font-size:28px;font-weight:700;line-height:1.35}#ear small{font-size:16px;color:#a9b8c3;max-width:320px;line-height:1.55}#ear button,#ear a{min-width:220px;min-height:52px;display:grid;place-items:center;font-size:17px;border-radius:12px;background:#263542;color:#fff;text-decoration:none}#ear a{background:#ffd23f;color:#14202b;font-weight:700}#ear a[hidden]{display:none}</style><div class="o"><svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></div><p id="et" aria-live="polite"></p><small id="es"></small><a id="ea" hidden>사파리에서 열기</a><button id="ec" type="button">닫기</button>';
document.body.append(b);
let r=null,txt='',done=true,t=0;
const home=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const finish=()=>{if(done)return;done=true;clearTimeout(t);try{r&&r.stop()}catch{}b.hidden=true;const q=txt.trim();if(q){$('q').value=q;$('bar').requestSubmit()}else $('msg').textContent='들린 말이 없습니다. 다시 눌러 말해 주세요.'};
const fail=c=>{if(done)return;done=true;clearTimeout(t);b.classList.add('x');$('et').textContent='마이크를 켜지 못했습니다';$('ea').hidden=!home;$('ea').href='x-safari-'+location.href.split('#')[0];
$('es').textContent=(home?'홈 화면 앱에서는 아이폰이 음성 인식을 막을 수 있습니다. 사파리에서 열어 주세요.':c==='service-not-allowed'||c==='없음'?'아이폰 설정 → 일반 → 키보드에서 받아쓰기 활성화를 켜 주세요.':'주소창 왼쪽 버튼 → 웹사이트 설정에서 마이크를 허용한 뒤 다시 눌러 주세요.')+' (원인: '+c+')'};
const start=()=>{txt='';done=false;b.hidden=false;b.classList.remove('x');$('ea').hidden=true;$('et').textContent='말씀하세요';$('es').textContent='동이나 역 이름을 말하면 바로 찾습니다';$('q').blur();
if(!SR)return fail('없음');
try{r=new SR();r.lang='ko-KR';r.interimResults=true;r.continuous=false;
r.onresult=e=>{txt=[...e.results].map(x=>x[0].transcript).join(' ');$('et').textContent=txt;clearTimeout(t);t=setTimeout(finish,e.results[e.results.length-1].isFinal?150:1100)};
r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')finish();else fail(e.error)};r.onend=()=>finish();
r.start();t=setTimeout(finish,9000)}catch(e){fail(e.name)}};
$('mic').onclick=start;
$('ec').onclick=()=>{done=true;clearTimeout(t);try{r&&r.abort()}catch{}b.hidden=true}})();
