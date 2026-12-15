/* SAA-C03 Practice — app logic (no framework). Sources: static PDF-based bank (window.QUESTIONS) + AI-generated questions (/api/generate). */
const {DOMAINS:DOM,TASKS:TASK,SERVICES}=window.SAA_CATALOG,AI=window.SAA_AI,RAW=window.QUESTIONS;
const SVC=SERVICES.map(s=>({id:s[0],n:s[1],re:new RegExp(s[2],'i'),u:s[3]}));
const svcOf=id=>SVC.find(x=>x.id===id);
const detectSvc=t=>SVC.filter(s=>s.re.test(t)).map(s=>s.id).slice(0,4);
const taskInfo=id=>TASK.find(t=>t[0]===id)||['','Other'];
const taskLabel=id=>{const t=taskInfo(id);return t[0]+' '+t[1]};
/* ---- Source A: existing question bank (never modified) ---- */
const Q=RAW.map((r,i)=>{const n=i+1,t=TASK.find(x=>n>=x[2]&&n<=x[3]);return{k:'b'+n,src:'bank',n,s:r[0],o:r[1],a:r[2],e:r[3],d:DOM.findIndex(x=>n>=x.r[0]&&n<=x.r[1]),t:t[0],svc:detectSvc(r[0]+' '+r[1].join(' '))}});
const L='ABCDEFGH',$=id=>document.getElementById(id),K='saa-c03-v1',MAX_AI=200;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());           // local date (the old UTC date broke streaks east/west of UTC)
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return ymd(d)};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pct=(c,n)=>n?Math.round(100*c/n):0;
const ok=(q,s)=>!!s&&s.length===q.a.length&&[...s].sort().join()===[...q.a].sort().join();
/* ---- state ---- */
const blank=()=>({ans:{},mocks:[],days:[],daily:null,profile:null,t:0,aiq:{},aiAns:{},log:[],srs:{},act:{},aiUsage:{d:'',n:0},prefs:{}});
function normS(d){const b=blank();d=d&&typeof d==='object'?d:{};for(const k in b)if(d[k]!==undefined&&d[k]!==null&&typeof d[k]===typeof b[k]&&Array.isArray(d[k])===Array.isArray(b[k]))b[k]=d[k];b.t=d.t||b.t;b.profile=d.profile||null;return b}
let S=blank(),sync='Sign in to sync progress';
try{const r=JSON.parse(localStorage.getItem(K)||'null');if(r)S=normS(r)}catch(e){}
const LOCAL_BEFORE_LOGIN=JSON.parse(JSON.stringify(S));
try{const t=localStorage.getItem('saa-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}
const AVATARS=[['Naruto','🍥','naruto'],['Goku','🐉','goku'],['Luffy','🏴‍☠️','luffy'],['Gojo','🔵','gojo'],['Tanjiro','⚔️','tanjiro'],['Nezuko','🎋','nezuko'],['Levi','🪽','levi'],['Mikasa','🧣','mikasa'],['Deku','💚','deku'],['Anya','🥜','anya'],['Sailor Moon','🌙','sailor-moon'],['Itachi','🔥','itachi'],['Kakashi','📖','kakashi'],['Eren','🗝️','eren'],['Pikachu','⚡','pikachu']];
let profile=S.profile||{},authUser=null,authStage='profile',profileDraft={name:profile.name||'',email:profile.email||'',avatar:profile.avatar||'Naruto',customAvatar:profile.customAvatar||'',avatarUrl:profile.avatarUrl||''},pendingEmail='',authMessage='',authBusy=false,profileEdit=false,supabaseClient=null,cloudTimer=null,cloudWriting=false,cloudDirty=false;
const hasStudyData=x=>!!(x&&(Object.keys(x.ans||{}).length||Object.keys(x.aiAns||{}).length||(x.mocks||[]).length||(x.days||[]).length));
function progressPayload(){return{ans:S.ans,mocks:S.mocks,days:S.days,daily:S.daily,aiq:S.aiq,aiAns:S.aiAns,log:S.log,srs:S.srs,act:S.act,aiUsage:S.aiUsage,prefs:S.prefs,t:S.t||Date.now()}}
function save(){S.t=Date.now();try{localStorage.setItem(K,JSON.stringify(S))}catch(e){sync='Local storage is full.'}if(authUser&&supabaseClient){clearTimeout(cloudTimer);cloudTimer=setTimeout(syncCloudProgress,1200)}}
async function syncCloudProgress(){if(!authUser||!supabaseClient)return;if(cloudWriting){cloudDirty=true;return}cloudWriting=true;sync='Syncing to cloud…';sideStatus();try{const{error}=await supabaseClient.from('user_progress').upsert({user_id:authUser.id,data:progressPayload(),updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)throw error;sync='Synced to cloud'}catch(e){sync='Cloud sync failed — saved on this device';console.error('Cloud progress sync failed:',e)}finally{cloudWriting=false;sideStatus();if(cloudDirty){cloudDirty=false;syncCloudProgress()}}}
const aiCount=()=>Object.keys(S.aiq).length;
function sideStatus(){const el=document.querySelector('#side .me');if(el)el.innerHTML=`Question bank · ${Q.length} questions<br>AI questions saved · ${aiCount()}<br>${esc(sync)}`}
function avatarMarkup(size='avatar'){const custom=profile.avatarUrl||profile.customAvatar;if(custom)return`<img class="${size}" src="${esc(custom)}" alt="${esc(profile.name||'Profile')} avatar">`;const item=AVATARS.find(x=>x[0]===profile.avatar)||AVATARS[0];return`<img class="${size}" src="assets/avatars/${item[2]}.webp" alt="${esc(item[0])} anime avatar" loading="lazy">`}
function toast(msg,ms=4200){const t=$('toast');if(!t)return;t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),ms)}
/* ---- unified question access (bank + AI) ---- */
const getQ=k=>k&&k[0]==='b'?Q[+k.slice(1)-1]:S.aiq[k];
const getAns=q=>q.src==='bank'?S.ans[q.n]:S.aiAns[q.id];
const setAns=(q,sel)=>{if(q.src==='bank')S.ans[q.n]=sel;else S.aiAns[q.id]=sel};
const usable=q=>q&&!q.flag;
const isRight=q=>ok(q,getAns(q)),isWrong=q=>getAns(q)!==undefined&&!isRight(q),isNew=q=>getAns(q)===undefined;
const aiList=()=>Object.values(S.aiq).filter(usable);
function items(){const out=[];for(const k in S.ans){const q=Q[k-1];if(q)out.push({q,ok:ok(q,S.ans[k])})}for(const id in S.aiAns){const q=S.aiq[id];if(q)out.push({q,ok:ok(q,S.aiAns[id])})}return out}
function agg(its){const r={n:0,c:0,d:DOM.map(()=>({n:0,c:0})),task:{},svc:{},src:{bank:{n:0,c:0},ai:{n:0,c:0}}};for(const{q,ok:g}of its){r.n++;if(g)r.c++;const add=o=>{o.n++;if(g)o.c++};add(r.d[q.d]);add(r.task[q.t]||(r.task[q.t]={n:0,c:0}));for(const s of q.svc||[])add(r.svc[s]||(r.svc[s]={n:0,c:0}));add(r.src[q.src])}r.acc=pct(r.c,r.n);return r}
const mark=()=>{const t=today();if(!S.days.includes(t))S.days.push(t);S.act[t]=(S.act[t]||0)+1;const keys=Object.keys(S.act);if(keys.length>150)keys.sort().slice(0,keys.length-120).forEach(k=>delete S.act[k])};
/* ---- spaced repetition (Leitner boxes; wrong answers enter, correct reviews graduate them) ---- */
const LADDER=[1,3,7,14,30];
const srsDue=()=>Object.keys(S.srs).filter(k=>S.srs[k].due<=today()&&usable(getQ(k)));
function srsAdvance(k,steps=1){const e=S.srs[k];if(!e)return;e.b+=steps;if(e.b>=LADDER.length)delete S.srs[k];else e.due=addDays(today(),LADDER[e.b])}
function srsAnswer(q,good){const e=S.srs[q.k];if(!good)S.srs[q.k]={b:0,due:addDays(today(),1),n:(e?e.n:0)+1};else if(e&&e.due<=today())srsAdvance(q.k)}
function srsRate(q,r){const e=S.srs[q.k];if(r==='again')S.srs[q.k]={b:0,due:today(),n:(e?e.n:0)+1};else if(r==='hard'){if(e)e.due=addDays(today(),1);else S.srs[q.k]={b:0,due:addDays(today(),1),n:1}}else if(e)srsAdvance(q.k,r==='easy'?2:1)}
function record(q,sel,mode){const g=ok(q,sel);S.log.push({t:Date.now(),k:q.k,c:g?1:0,m:mode});if(S.log.length>800)S.log=S.log.slice(-800);srsAnswer(q,g);mark()}
/* ---- AI question library ---- */
const bankFp=Q.map(q=>AI.tokens(q.s));let aiFpCache={};
function aiFp(q){return aiFpCache[q.id]||(aiFpCache[q.id]=AI.tokens(q.s))}
function isDup(q){if(S.aiq[q.id])return true;const f=AI.tokens(q.s);for(const x of bankFp)if(AI.jaccard(f,x)>0.7)return true;for(const o of Object.values(S.aiq))if(AI.jaccard(f,aiFp(o))>0.6)return true;return false}
function pruneAI(){const ids=Object.keys(S.aiq);if(ids.length<=MAX_AI)return;const score=id=>{const q=S.aiq[id];return(isRight(q)?0:getAns(q)!==undefined?1:2)*1e13+q.ts};ids.sort((a,b)=>score(a)-score(b)).slice(0,ids.length-MAX_AI).forEach(id=>{delete S.aiq[id];delete S.aiAns[id];delete S.srs[id];delete aiFpCache[id]})}
function saveAI(raw){if(isDup(raw))return null;const q={...raw,k:raw.id,src:'ai',ts:Date.now()};S.aiq[q.id]=q;return q}
/* ---- analytics helpers ---- */
function verdict(st,min){if(st.n<min)return{l:'Keep practising',m:`Answer at least ${min} questions to get a readiness check. You have answered ${st.n}.`,c:'var(--mute)'};
const low=st.d.map((x,i)=>x.n>=8&&pct(x.c,x.n)<70?DOM[i].n:null).filter(Boolean);
if(st.acc>=80&&!low.length)return{l:'Looking ready',m:'You score 80% or more with no weak domain. Take two or three timed practice exams to confirm.',c:'var(--ok)'};
if(st.acc>=70)return{l:'Almost there',m:'You score 70–79%'+(low.length?'. Weak domain: '+low.join(', '):'')+'. Review your mistakes before booking the exam.',c:'var(--warn)'};
return{l:'Not ready yet',m:'You score below 70%. Study the topics behind your wrong answers, then retry them.'+(low.length?' Weak domain: '+low.join(', ')+'.':''),c:'var(--bad)'}}
const note='This is a study aid, not a prediction. The real exam is scored 100–1000 and passing is 720.';
const bars=st=>st.d.map((x,i)=>`<div class="mute" style="margin-top:8px">${DOM[i].n}: ${x.n?pct(x.c,x.n)+'% ('+x.c+' of '+x.n+')':'not started'}</div><div class="bar"><i style="width:${pct(x.c,x.n)}%;background:${DOM[i].c}"></i></div>`).join('');
function streak(){let n=0,d=new Date();if(!S.days.includes(today()))d.setDate(d.getDate()-1);while(S.days.includes(ymd(d))){n++;d.setDate(d.getDate()-1)}return n}
function readiness(a){const wAcc=DOM.reduce((s,d,i)=>s+d.w*(a.d[i].n?a.d[i].c/a.d[i].n:0),0)/100;
const bankDone=Object.keys(S.ans).length,cov=Math.min(1,(bankDone+Object.keys(S.aiAns).length)/300);
const last=S.mocks.slice(-3),mockAvg=last.length?last.reduce((s,m)=>s+m.p,0)/last.length/100:null;
const score=Math.round(100*(0.6*wAcc+0.25*(mockAvg===null?wAcc*0.9:mockAvg)+0.15*cov));
return{score,wAcc:Math.round(wAcc*100),cov:Math.round(cov*100),mock:mockAvg===null?null:Math.round(mockAvg*100),enough:a.n>=30}}
const weakTasks=a=>TASK.map(t=>({id:t[0],name:t[1],...(a.task[t[0]]||{n:0,c:0})})).filter(x=>x.n>=3&&pct(x.c,x.n)<70).sort((x,y)=>pct(x.c,x.n)-pct(y.c,y.n));
const strongTasks=a=>TASK.map(t=>({id:t[0],name:t[1],...(a.task[t[0]]||{n:0,c:0})})).filter(x=>x.n>=3&&pct(x.c,x.n)>=80).sort((x,y)=>pct(y.c,y.n)-pct(x.c,x.n));
const svcRows=a=>Object.keys(a.svc).map(id=>({id,name:(svcOf(id)||{n:id}).n,...a.svc[id]})).filter(x=>x.n>=3);
/* ---- AI status / generation ---- */
let AIS={available:false,providers:[],dailyLimit:20,loaded:false};
function loadAIStatus(){AI.status().then(s=>{AIS={...s,loaded:true};if(authUser&&profile&&!profileEdit&&['quizzes','settings','ailib','home'].includes(V.v))render()})}
const aiUsedToday=()=>S.aiUsage.d===today()?S.aiUsage.n:0;
async function accessToken(){try{const{data}=await supabaseClient.auth.getSession();return data.session?.access_token||''}catch(e){return''}}
function adaptiveLevel(d){const ai=S.log.filter(l=>l.k[0]!=='b').slice(-15).filter(l=>d===''||d===undefined||(S.aiq[l.k]&&S.aiq[l.k].d===+d));if(ai.length<5)return'medium';const acc=ai.reduce((s,l)=>s+l.c,0)/ai.length;return acc>=.8?'hard':acc>=.55?'medium':'easy'}
const THEMES=['healthcare','retail e-commerce','financial services','media streaming','online gaming','logistics and shipping','manufacturing and IoT','education','government','telecommunications','travel and hospitality','software-as-a-service startup','energy and utilities','insurance','research and genomics'];
/* Generates up to `need` new questions in batches of 5. Returns {list, err} — list holds the questions that were saved. */
async function genAI({need,d='',svc='',task='',level='medium',type='mixed',focus=[],token}){
const list=[];let err=null;const batch=AIS.batch||3;
while(list.length<need){
 if(token!==undefined&&token!==V.token)return{list,err:null,aborted:true};
 const want=Math.min(batch,need-list.length);
 const avoid=Object.values(S.aiq).filter(q=>(d===''||q.d===+d)).sort((a,b)=>b.ts-a.ts).slice(0,8).map(q=>q.s.slice(0,100));
 setBusy(`Generating questions… ${list.length} of ${need}`);
 const res=await AI.generate({count:want,level,domain:d===''?0:+d+1,task,service:svc,type,focus,avoid,themes:shuffle(THEMES).slice(0,2)},await accessToken());
 if(token!==undefined&&token!==V.token)return{list,err:null,aborted:true};
 if(!res.ok){err=res;break}
 S.aiUsage={d:today(),n:aiUsedToday()+1};
 let added=0;for(const raw of res.questions){const q=saveAI(raw);if(q){list.push(q);added++}}
 if(!added)break;      // everything was a duplicate; stop rather than burn the free quota
 if(list.length<need)await new Promise(r=>setTimeout(r,3000));   // pace calls: free plans meter tokens per minute
}
pruneAI();save();return{list,err}}
function setBusy(msg){const e=$('busyMsg');if(e)e.textContent=msg}
const joinN=(n,t)=>!n?t.replace(/^./,c=>c.toUpperCase()):/[.!?]\s*$/.test(n)?n.trimEnd()+' '+t.replace(/^./,c=>c.toUpperCase()):n+t;
const partialNote=(r,need)=>r.list.length?`Generated ${r.list.length} of ${need} new AI questions before the free provider's per-minute/daily limit was reached (wait about a minute, then press Generate new again). `:errText(r.err)+' ';
const errText=e=>{if(e&&e.detail)console.warn('AI generation detail:',e.detail);return errText0(e)};
const errText0=e=>e?(e.kind==='limit'?'⏳ '+e.message:e.kind==='unconfigured'?'AI generation is not set up on this site, so ':'⚠ '+e.message+(e.detail?' ('+e.detail.slice(0,160)+')':'')):'';
/* ---- pools and sessions ---- */
const P=()=>Object.assign({d:'',svc:'',n:10,lvl:'adaptive',type:'mixed',src:'bank',weakAI:true},S.prefs);
const fits=(q,f)=>(f.d===''||q.d===+f.d)&&(!f.svc||(q.svc||[]).includes(f.svc))&&(!f.task||q.t===f.task);
const bankPool=f=>Q.filter(q=>fits(q,f)),aiPool=f=>aiList().filter(q=>fits(q,f));
const prio=pool=>[...shuffle(pool.filter(isNew)),...shuffle(pool.filter(isWrong)),...shuffle(pool.filter(isRight))];
function startSession(pool,title,opts={}){if(!pool.length){toast('No questions match those filters yet.');return false}
go('quiz',{mode:'session',nav:opts.nav||'quizzes',pool,i:0,title,ret:opts.ret||'quizzes',R:opts.R||{},notice:opts.notice||'',open:opts.open?1:0,daily:opts.daily});return true}
async function launch(kind){if(V.busy)return;const p=P(),f={d:p.d,svc:p.svc},n=+p.n;let pool=[],notice='',title='';V.busy=1;const token=V.token=(V.token||0)+1;if(V.v==='quizzes')render();
const done=()=>{V.busy=0;if(V.v==='quizzes')render()};
try{
if(kind==='bank'){pool=prio(bankPool(f)).slice(0,n);title='Question bank practice'}
else if(kind==='saved'){pool=prio(aiPool(f)).slice(0,n);title='Saved AI questions';if(!pool.length){V.busy=0;return toast('No saved AI questions match. Generate some first.')}}
else if(kind==='random'){pool=shuffle([...bankPool(f),...aiPool(f)]).slice(0,n);title='Random practice'}
else if(kind==='ai'||kind==='mixed'||kind==='weak'){
 let aiWant=kind==='ai'?n:kind==='mixed'?Math.ceil(n/2):0,bankPart=[],aiPart=[],focus=[],tasks=[];
 if(kind==='weak'){const a=agg(items()),w=weakTasks(a);tasks=w.slice(0,3);
  if(!tasks.length){const first=TASK.map(t=>({id:t[0],...(a.task[t[0]]||{n:0,c:0})})).filter(x=>x.n>0).sort((x,y)=>pct(x.c,x.n)-pct(y.c,y.n)).slice(0,2);tasks=first;
   if(!tasks.length){pool=shuffle([...bankPool(f),...aiPool(f)]).slice(0,n);notice='No weak topics found yet — answer some questions first. Here is a random mix to get you started.';title='Weak topics practice'}
   else notice='No topic is below 70% yet, so these target your lowest-scoring topics.'}
  if(tasks.length){title='Weak topics practice';const tset=new Set(tasks.map(t=>t.id));focus=tasks.map(t=>taskLabel(t.id));
   const w=[...Q,...aiList()].filter(q=>tset.has(q.t)&&fits(q,f)&&!isRight(q));const sw=[...shuffle(w.filter(isWrong)),...shuffle(w.filter(isNew))];
   aiWant=p.weakAI&&AIS.available?Math.ceil(n/3):0;bankPart=sw.slice(0,n-aiWant)}}
 if(kind!=='weak'||tasks.length){
  // saved-but-unanswered AI questions first (no quota used), then generate the shortfall
  if(kind!=='weak'){const saved=prio(aiPool(f)).filter(isNew);aiPart=saved.slice(0,kind==='mixed'?aiWant:0);}
  const need=kind==='ai'?n:Math.max(0,aiWant-aiPart.length);
  if(need>0){
   if(!AIS.available){notice=AIS.offline?'AI generation is not available on this deployment, so ':'AI generation is not configured, so ';}
   else if(aiUsedToday()>=AIS.dailyLimit){notice=`You have used today's ${AIS.dailyLimit} AI requests, so `}
   else{const lvl=p.lvl==='adaptive'?adaptiveLevel(f.d):p.lvl;let got=[];
    if(kind==='weak'){for(let i=0;i<tasks.length&&got.length<need;i++){const r=await genAI({need:Math.min(5,Math.ceil(need/tasks.length)),d:'',task:tasks[i].id,svc:f.svc,level:lvl,type:p.type,focus,token});if(r.aborted){return done()}got.push(...r.list);if(r.err){notice=partialNote(r,need);break}}}
    else{const r=await genAI({need,d:f.d,svc:f.svc,level:lvl,type:p.type,token});if(r.aborted)return done();got=r.list;if(r.err)notice=partialNote(r,need)}
    aiPart.push(...got);
    if(got.length&&got.length<need&&!notice)notice='Fewer new questions than requested were produced (duplicates or provider limits). '}}
  if(kind==='ai'){pool=aiPart;title='AI-generated practice';
   if(pool.length<n){const need2=n-pool.length,saved=prio(aiPool(f)).filter(x=>isNew(x)&&!pool.includes(x)).slice(0,need2);pool.push(...saved);
    const rest=n-pool.length;if(rest>0){pool.push(...prio(bankPool(f)).slice(0,rest));notice=joinN(notice||'AI questions were short, so ','filled the rest from the question bank.')}
    else if(saved.length&&notice)notice=joinN(notice,'used your saved AI questions instead.')}}
  else if(kind==='mixed'){title='Mixed practice';const bn=n-aiPart.length;bankPart=prio(bankPool(f)).slice(0,bn);pool=shuffle([...bankPart,...aiPart]);if(notice&&aiPart.length<aiWant)notice=joinN(notice,'using more question-bank questions instead.')}
  else{pool=shuffle([...bankPart,...aiPart]);if(pool.length<n){const fill=prio(bankPool(f)).filter(q=>!pool.includes(q)).slice(0,n-pool.length);pool.push(...fill)}
   if(notice&&!/[.!?]\s*$/.test(notice))notice=joinN(notice,'using the question bank and saved questions instead.')}}
}
}finally{done()}
if(V.token!==token)return;
startSession(pool,title,{notice:notice.trim().replace(/^(.)/,c=>c.toUpperCase())})}
/* daily session: due reviews + weak-topic items + new questions */
function dailySet(){const t=today();
if(S.daily&&S.daily.d===t&&S.daily.keys)return S.daily;
if(S.daily&&S.daily.d===t&&S.daily.ids){S.daily={d:t,keys:S.daily.ids.map(n=>'b'+n),res:{}};save();return S.daily}   // set created by an older version
const a=agg(items()),w=new Set(weakTasks(a).slice(0,3).map(x=>x.id)),all=[...Q,...aiList()];
const due=shuffle(srsDue()).slice(0,5),have=new Set(due);
const weak=shuffle(all.filter(q=>w.has(q.t)&&!isRight(q)&&!have.has(q.k))).slice(0,4);weak.forEach(q=>have.add(q.k));
const rest=12-have.size,fresh=[];const doms=shuffle([0,0,0,1,1,2,2,3]);
for(const di of doms){if(fresh.length>=rest)break;const c=Q.find(q=>q.d===di&&isNew(q)&&!have.has(q.k)&&!fresh.includes(q.k));if(c){fresh.push(c.k)}}
const more=shuffle(Q.filter(q=>isNew(q)&&!have.has(q.k)&&!fresh.includes(q.k))).slice(0,Math.max(0,rest-fresh.length)).map(q=>q.k);
let keys=[...due,...weak.map(q=>q.k),...fresh,...more];
if(keys.length<8)keys=[...keys,...shuffle(Q.filter(q=>!keys.includes(q.k))).slice(0,10-keys.length).map(q=>q.k)];
S.daily={d:t,keys:shuffle(keys),res:{},due:due.length,weak:weak.length};save();return S.daily}
function openDaily(){const D=dailySet(),pool=D.keys.map(getQ).filter(usable);const k=pool.findIndex(q=>D.res[q.k]===undefined);
go('quiz',{mode:'session',nav:'daily',pool,i:k<0?0:k,title:'Daily session',ret:'home',R:D.res,open:1,daily:1,notice:`Today: ${D.due||0} due for review · ${D.weak||0} from weak topics · ${pool.length-(D.due||0)-(D.weak||0)} new`})}
function openSec(i,task){const pool=Q.filter(q=>q.d===i&&(!task||q.t===task)),k=pool.findIndex(q=>!S.ans[q.n]);go('quiz',{mode:'practice',nav:'quizzes',pool,i:k<0?0:k,sec:i,task:task||'',title:DOM[i].n,ret:'quizzes'})}
/* ---- practice exams ---- */
let M={},timer=null;
function mockPool(src){const aiAvail=aiList();const ids=[];[20,17,15,13].forEach((c,i)=>{let b=Q.filter(q=>q.d===i),a=src==='mixed'?aiAvail.filter(q=>q.d===i):[];const na=Math.min(a.length,Math.round(c*.25));ids.push(...shuffle(a).slice(0,na),...shuffle(b).slice(0,c-na))});return shuffle(ids)}
function startMock(src){const pool=mockPool(src);M={pool,ans:{},end:Date.now()+130*60000,run:1,src};resumeMock(true)}
function resumeMock(fresh){if(M.end<=Date.now()&&!fresh)return finish();go('quiz',{mode:'mock',nav:'exams',pool:M.pool,i:M.vi||0,title:'Practice exam',ret:'exams'});tick();timer=setInterval(tick,1000)}
function tick(){const s=Math.max(0,Math.round((M.end-Date.now())/1000));$('tm').textContent=`${Math.floor(s/60)}:${pad(s%60)} left`;if(!s)finish()}
function finish(){clearInterval(timer);timer=null;$('tm').textContent='';M.run=0;
const its=M.pool.filter(q=>M.ans[q.k]).map(q=>({q,ok:ok(q,M.ans[q.k])}));its.forEach(x=>record(x.q,M.ans[x.q.k],'mock'));
const c=its.filter(x=>x.ok).length,ai=M.pool.filter(q=>q.src==='ai').length;S.mocks.push({d:new Date().toLocaleDateString(),p:pct(c,M.pool.length),c,n:M.pool.length,ai});save();V={v:'result',nav:'exams'};render()}
/* ================= views ================= */
let V={v:'home'},pend=[];
const NAV=[['home','⌂','Home'],['G','Study'],['quizzes','✓','Practice'],['flash','❏','Flashcards'],['daily','☀','Daily session'],['exams','⏱','Practice exams'],['ailib','✦','AI questions'],['G','Progress'],['stats','▤','Analytics'],['settings','⚙','Settings']];
const TT={home:'Home',quizzes:'Practice',flash:'Flashcards',daily:'Daily session',exams:'Practice exams',ailib:'AI questions',stats:'Analytics',settings:'Settings',sum:'Session summary'};
function side(){$('side').innerHTML=`<div class="brand"><div class="logo">☁</div>SAA-C03 Practice</div><div class="side-profile">${avatarMarkup()}<div><b>${esc(profile.name||'Learner')}</b><small>Your study profile</small></div></div><div class="course"><b>SAA-C03</b> Solutions Architect</div>`+NAV.map(n=>n[0]==='G'?`<div class="grp">${n[1]}</div>`:`<button class="nv${V.v===n[0]||V.nav===n[0]?' on':''}" data-nav="${n[0]}"><span>${n[1]}</span>${n[2]}</button>`).join('')+`<div class="me"></div>`;sideStatus()}
function closeSide(){$('side').classList.remove('open');$('scrim').classList.remove('show')}
function go(v,p){clearInterval(timer);timer=null;if(V.mode==='mock'&&M.run)M.vi=V.i;$('tm').textContent='';V=Object.assign({v},p);pend=[];if(v==='daily')return openDaily();render();scrollTo(0,0)}
const tag=q=>q.src==='bank'?'<span class="tag bank" title="From the PDF-based question bank">Question bank</span>':`<span class="tag ai" title="AI-generated, original question">AI · ${esc((q.lvl||'medium').replace(/^./,c=>c.toUpperCase()))}</span>`;
const svcChips=q=>(q.svc||[]).slice(0,3).map(id=>`<span class="tag svc">${esc((svcOf(id)||{n:id}).n)}</span>`).join('');
const trunc=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
function recs(a){const r=[],due=srsDue().length,wk=weakTasks(a),sv=svcRows(a).filter(x=>pct(x.c,x.n)<70).sort((x,y)=>pct(x.c,x.n)-pct(y.c,y.n));
if(!S.days.includes(today()))r.push({i:'☀',t:'Do today’s personalised session',d:'About 20 minutes: due reviews, weak topics and new questions.',act:'daily',b:'Start'});
if(due)r.push({i:'↻',t:`Review ${due} question${due>1?'s':''} due today`,d:'Spaced repetition brings missed questions back just before you forget them.',act:'flash',deck:'due',b:'Review cards'});
if(wk[0])r.push({i:'🎯',t:`Strengthen ${wk[0].id} ${wk[0].name}`,d:`You score ${pct(wk[0].c,wk[0].n)}% on this topic (${wk[0].c} of ${wk[0].n}).`,act:'launch',kind:'weak',b:'Practise weak topics'});
if(sv[0])r.push({i:'☁',t:`Practise ${sv[0].name}`,d:`${pct(sv[0].c,sv[0].n)}% correct across ${sv[0].n} questions mentioning this service.`,act:'svc',svc:sv[0].id,b:'Practise service'});
const wrong=items().filter(x=>!x.ok).length;if(wrong>=5)r.push({i:'✗',t:`Retry your ${wrong} missed questions`,d:'Repeating mistakes is the fastest way to fix them.',act:'retry',b:'Retry missed'});
const unst=DOM.map((d,i)=>({i,n:d.n,k:Q.filter(q=>q.d===i&&S.ans[q.n]).length,t:Q.filter(q=>q.d===i).length})).filter(x=>x.k<x.t*.25).sort((x,y)=>y.t-x.t);
if(unst[0]&&a.n>=10)r.push({i:'▤',t:`Cover ${unst[0].n}`,d:`Only ${unst[0].k} of ${unst[0].t} questions attempted in this domain.`,act:'sec',idx:unst[0].i,b:'Open domain'});
const lm=S.mocks[S.mocks.length-1];if(a.n>=40&&(!lm||Date.now()-new Date(lm.d).getTime()>7*864e5||isNaN(new Date(lm.d))))r.push({i:'⏱',t:'Take a full-length practice exam',d:'65 questions, 130 minutes — the best test of readiness.',act:'go',to:'exams',b:'Open exams'});
if(AIS.available&&a.src.ai.n<10)r.push({i:'✦',t:'Try AI-generated scenario questions',d:`Fresh questions at ${adaptiveLevel('')} difficulty (adapts to your results).`,act:'launch',kind:'ai',b:'Generate'});
if(!r.length)r.push({i:'✓',t:'You are on track',d:'Keep your streak going with a daily session.',act:'daily',b:'Start'});
return r.slice(0,5)}
const recBtn=x=>`<button class="btn alt sm" data-act="${x.act}"${x.deck?` data-deck="${x.deck}"`:''}${x.kind?` data-kind="${x.kind}"`:''}${x.svc?` data-svc="${x.svc}"`:''}${x.idx!==undefined?` data-idx="${x.idx}"`:''}${x.to?` data-to="${x.to}"`:''}>${x.b}</button>`;
function actChart(){const days=[...Array(14)].map((_,i)=>addDays(today(),i-13)),v=days.map(d=>S.act[d]||0),mx=Math.max(5,...v);
return`<div class="act" role="img" aria-label="Questions answered per day over the last 14 days">${days.map((d,i)=>{const n=v[i],legacy=!n&&S.days.includes(d);return`<div class="actcol" title="${d}: ${n?n+' answered':legacy?'practised':'no activity'}"><b>${n||''}</b><i style="height:${n?Math.max(6,Math.round(100*n/mx)):legacy?6:2}%"></i><span>${d.slice(8)}</span></div>`}).join('')}</div>`}
const topicRow=(x,warn)=>`<button class="rowbtn" data-act="task" data-task="${x.id}"><span class="grow"><span>${esc(x.id+' '+x.name)}</span><span class="bar"><i style="width:${pct(x.c,x.n)}%;${warn?'background:var(--bad)':''}"></i></span></span><span class="mute">${pct(x.c,x.n)}% · ${x.n}</span></button>`;
function home(){const a=agg(items()),vd=verdict(a,30),rd=readiness(a),wk=weakTasks(a),sg=strongTasks(a),sv=svcRows(a),rc=recs(a),dn=S.days.includes(today());
const recent=S.log.slice(-8).reverse().map(l=>({l,q:getQ(l.k)})).filter(x=>x.q),gen=Object.values(S.aiq).sort((x,y)=>y.ts-x.ts).slice(0,5);
const bankDone=Object.keys(S.ans).length;
return`<div class="welcome-greeting">${avatarMarkup('greeting-avatar')}<div><div class="mute">YOUR LEARNING DASHBOARD</div><h2>Welcome back, ${esc(profile.name||'Learner')}! 👋</h2><p class="mute">Keep going — every question brings you closer to your goal.</p></div></div>
<div class="stats"><div class="stat"><b>${a.n}</b><span class="mute">attempted</span></div><div class="stat"><b class="okc">${a.c}</b><span class="mute">correct</span></div><div class="stat"><b class="badc">${a.n-a.c}</b><span class="mute">incorrect</span></div><div class="stat"><b>${a.n?a.acc+'%':'–'}</b><span class="mute">accuracy</span></div><div class="stat"><b>${streak()}</b><span class="mute">day streak</span></div><div class="stat"><b>${S.mocks.length?Math.max(...S.mocks.map(m=>m.p))+'%':'–'}</b><span class="mute">best mock exam</span></div></div>
<div class="row" style="margin-bottom:14px"><button class="btn" data-act="daily">${dn?'Continue daily session':'Start daily session'}</button><button class="btn alt" data-act="go" data-to="quizzes">Choose practice mode</button><button class="btn alt" data-act="go" data-to="exams">Take a practice exam</button></div>
<div class="grid2"><div class="card verdict" style="--v:${vd.c}"><div class="mute">Exam readiness</div><div class="row"><h2>${vd.l}</h2><span class="sp"></span>${rd.enough?`<div class="big" title="Readiness score">${rd.score}<small>/100</small></div>`:''}</div><p>${vd.m}</p>${rd.enough?`<div class="mute rd">Accuracy weighted by exam domains ${rd.wAcc}% · recent mock exams ${rd.mock===null?'none yet':rd.mock+'%'} · coverage ${rd.cov}%</div>`:''}<p class="mute">${note}</p></div>
<div class="card"><h2>Recommended next</h2>${rc.map(x=>`<div class="rec"><span class="ri">${x.i}</span><div class="grow"><b>${esc(x.t)}</b><div class="mute">${esc(x.d)}</div></div>${recBtn(x)}</div>`).join('')}</div></div>
<div class="grid2"><div class="card"><h2>Question bank vs AI questions</h2>${['bank','ai'].map(s=>{const x=a.src[s];return`<div class="mute" style="margin-top:8px">${s==='bank'?'Question bank (PDF-based)':'AI-generated'}: ${x.n?pct(x.c,x.n)+'% correct ('+x.c+' of '+x.n+')':'not started'}</div><div class="bar"><i style="width:${pct(x.c,x.n)}%;background:${s==='bank'?'var(--d1)':'var(--acc)'}"></i></div>`}).join('')}<div class="mute" style="margin-top:10px">Overall progress: ${bankDone} of ${Q.length} bank questions attempted · ${aiCount()} AI questions saved</div><div class="bar"><i style="width:${pct(bankDone,Q.length)}%"></i></div></div>
<div class="card"><h2>Domain performance</h2>${a.n?bars(a):'<p class="mute">Answer some questions to see your accuracy per domain.</p>'}</div></div>
<div class="grid2"><div class="card"><h2>Weak topics</h2>${wk.length?wk.slice(0,5).map(x=>topicRow(x,1)).join('')+'<div class="row" style="margin-top:10px"><button class="btn sm" data-act="launch" data-kind="weak">Practise weak topics</button></div>':`<p class="mute">${a.n<10?'Answer at least a few questions per topic to find weak areas.':'No topic is below 70% yet. Nice work.'}</p>`}
${sv.filter(x=>pct(x.c,x.n)<70).length?`<h3 style="margin-top:14px">Weak AWS services</h3><div class="chips">${sv.filter(x=>pct(x.c,x.n)<70).sort((x,y)=>pct(x.c,x.n)-pct(y.c,y.n)).slice(0,6).map(x=>`<button class="chip bad" data-act="svc" data-svc="${x.id}">${esc(x.name)} ${pct(x.c,x.n)}%</button>`).join('')}</div>`:''}</div>
<div class="card"><h2>Strong topics</h2>${sg.length?sg.slice(0,5).map(x=>topicRow(x,0)).join(''):'<p class="mute">Topics with 80%+ accuracy (at least 3 answers) appear here.</p>'}
${sv.filter(x=>pct(x.c,x.n)>=80).length?`<h3 style="margin-top:14px">Strong AWS services</h3><div class="chips">${sv.filter(x=>pct(x.c,x.n)>=80).sort((x,y)=>pct(y.c,y.n)-pct(x.c,x.n)).slice(0,6).map(x=>`<span class="chip ok">${esc(x.name)} ${pct(x.c,x.n)}%</span>`).join('')}</div>`:''}</div></div>
<div class="card"><h2>Daily learning activity</h2>${actChart()}<div class="mute">Questions answered per day · last 14 days</div></div>
<div class="grid2"><div class="card"><h2>Recently attempted</h2>${recent.length?recent.map(({l,q})=>`<button class="rowbtn" data-act="one" data-k="${esc(q.k)}"><span class="mark ${l.c?'c':'w'}">${l.c?'✓':'✗'}</span><span class="grow">${esc(trunc(q.s,90))}<span class="mute"> ${tag(q)} ${ago(l.t)}${l.m==='mock'?' · mock':''}</span></span></button>`).join(''):'<p class="mute">Your latest answers will appear here.</p>'}</div>
<div class="card"><h2>Recently generated</h2>${gen.length?gen.map(q=>`<button class="rowbtn" data-act="one" data-k="${esc(q.k)}"><span class="mark ${isNew(q)?'n':isRight(q)?'c':'w'}">${isNew(q)?'•':isRight(q)?'✓':'✗'}</span><span class="grow">${esc(trunc(q.s,90))}<span class="mute"> ${tag(q)} ${svcChips(q)} ${ago(q.ts)}</span></span></button>`).join('')+'<div class="row" style="margin-top:10px"><button class="btn alt sm" data-act="go" data-to="ailib">Open AI library</button></div>':`<p class="mute">${AIS.available?'No AI questions yet. Generate some in Practice → AI-generated.':'AI generation is not enabled on this site. Practice uses the question bank.'}</p>`}</div></div>`}
function secCards(){return`<div class="grid">${DOM.map((d,i)=>{const pool=Q.filter(q=>q.d===i),a=pool.filter(q=>S.ans[q.n]),c=a.filter(q=>ok(q,S.ans[q.n]));return`<div class="card sec" style="--c:${d.c}"><h3>${d.n}</h3><div class="mute">${d.w}% of the exam · ${pool.length} questions</div><div class="bar"><i style="width:${pct(a.length,pool.length)}%"></i></div><div class="mute">${a.length} answered · ${a.length?pct(c.length,a.length)+'% correct':'not started'}</div><div class="row" style="margin-top:10px"><button class="btn" data-act="sec" data-idx="${i}">${a.length?'Continue':'Start'}</button></div></div>`}).join('')}</div>`}
const opts=(arr,cur)=>arr.map(([v,l])=>`<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`).join('');
function hub(){const p=P(),a=agg(items()),wk=weakTasks(a).slice(0,3),b=V.busy?' disabled':'',saved=aiPool({d:p.d,svc:p.svc}).length,used=aiUsedToday();
const aiLine=!AIS.loaded?'Checking AI availability…':AIS.available?`Free-tier AI is on (${esc(AIS.providers.join(', '))}). Free usage is limited: ${used} of ${AIS.dailyLimit} AI requests used today, up to ${AIS.batch||3} questions each. When the limit is reached you are switched to your saved questions or the bank.`:AIS.offline?'AI generation is not reachable on this deployment (the /api endpoint is missing). Practice uses the question bank and your saved AI questions.':'AI generation is not configured yet — see AI-SETUP.md. Practice uses the question bank and your saved AI questions.';
return`<div class="card"><h2>Choose how to practise</h2><p class="mute">Questions from the PDF-based bank and AI-generated questions all count toward the same progress, spaced repetition and dashboard. Each question shows a small tag for its source.</p>
<div class="filters"><label>Domain<select data-pref="d">${opts([['','All domains'],...DOM.map((d,i)=>[i,d.n.replace('Design ','')])],p.d)}</select></label>
<label>AWS service<select data-pref="svc">${opts([['','Any service'],...SVC.map(s=>[s.id,s.n])],p.svc)}</select></label>
<label>Questions<select data-pref="n">${opts([5,10,15,20].map(x=>[x,x]),p.n)}</select></label>
<label>AI difficulty<select data-pref="lvl">${opts([['adaptive','Adaptive (follows your results)'],['easy','Easy'],['medium','Medium'],['hard','Hard']],p.lvl)}</select></label>
<label>AI question type<select data-pref="type">${opts([['mixed','Single + multiple response'],['single','Single answer'],['multiple','Multiple response']],p.type)}</select></label></div>
<div class="mute ailine">✦ ${aiLine}</div></div>
${V.busy?'<div class="card busy" role="status"><span class="spin"></span><span id="busyMsg">Preparing your questions…</span></div>':''}
<div class="grid modes">
<div class="card mode"><h3>📚 Existing question bank</h3><p class="mute">${Q.length} original questions from the study material. Unanswered and missed questions come first.</p><div class="row"><button class="btn" data-act="launch" data-kind="bank"${b}>Practise bank</button></div></div>
<div class="card mode"><h3>✦ AI-generated questions</h3><p class="mute">New scenario-based questions on demand, saved to your AI library. ${saved} saved question${saved===1?'':'s'} match your filters.</p><div class="row"><button class="btn" data-act="launch" data-kind="ai"${b}>Generate new</button><button class="btn alt" data-act="launch" data-kind="saved"${b}>Practise saved</button></div></div>
<div class="card mode"><h3>⇄ Mixed practice</h3><p class="mute">Half from the bank, half AI-generated — a realistic mix of both sources.</p><div class="row"><button class="btn" data-act="launch" data-kind="mixed"${b}>Start mixed</button></div></div>
<div class="card mode"><h3>🎯 Weak topics</h3><p class="mute">${wk.length?'Targets: '+wk.map(x=>esc(x.id+' '+x.name)+' ('+pct(x.c,x.n)+'%)').join('; '):'Answer a few questions in each topic and your weak areas will be found automatically.'}</p><label class="chk"><input type="checkbox" data-pref="weakAI"${p.weakAI?' checked':''}> Include new AI questions on these topics</label><div class="row"><button class="btn" data-act="launch" data-kind="weak"${b}>Practise weak topics</button></div></div>
<div class="card mode"><h3>🎲 Random practice</h3><p class="mute">A random set from the bank and your saved AI questions. Uses no AI quota.</p><div class="row"><button class="btn" data-act="launch" data-kind="random"${b}>Shuffle a set</button></div></div>
<div class="card mode"><h3>⏱ Full-length mock exam</h3><p class="mute">65 questions in the real domain mix, 130-minute timer, answers revealed at the end.</p><div class="row"><button class="btn" data-act="go" data-to="exams">Open practice exams</button></div></div></div>
<h3 style="margin:18px 0 10px">Question bank by domain</h3>${secCards()}`}
function exams(){const best=S.mocks.length?Math.max(...S.mocks.map(m=>m.p)):null,p=P(),wrong=items().filter(x=>!x.ok).length,left=M.run?Math.max(0,Math.round((M.end-Date.now())/60000)):0,aiN=aiList().length;
return`<div class="card"><h2>Practice exam</h2><p class="mute">65 questions in the exam’s domain mix, 130 minutes, and no answers shown until you finish.${best!==null?` Best score so far: ${best}%.`:''}</p>
${M.run?`<div class="msg ok">An exam is in progress (${left} min left). Leaving this page by refreshing will discard it.</div><div class="row"><button class="btn" data-act="resume">Resume exam</button><button class="btn alt" data-act="abandon">Discard it</button></div>`:`<div class="filters"><label>Question source<select data-pref="mockSrc">${opts([['bank','Question bank only'],['mixed',`Mixed: bank + saved AI questions (${aiN} saved)`]],p.mockSrc||'bank')}</select></label></div><p class="mute">Mixed exams use at most about a quarter AI questions per domain and only questions you have already generated, so they never use AI quota.</p><div class="row"><button class="btn" data-act="mock">Start practice exam</button><button class="btn alt" data-act="retry">Retry my wrong answers (${wrong})</button></div>`}</div>
<div class="card"><h3>Exam history</h3>${S.mocks.length?S.mocks.slice(-10).reverse().map(m=>`<div class="tr"><span>${esc(m.d)}${m.ai?` <span class="tag ai">${m.ai} AI</span>`:''}</span><b>${m.p}% (${m.c}/${m.n})</b></div>`).join(''):'<p class="mute">No practice exams yet. Your scores will appear here.</p>'}</div>`}
function analytics(){const a=agg(items()),rows=TASK.map(t=>({id:t[0],name:t[1],...(a.task[t[0]]||{n:0,c:0})})),sv=Object.keys(a.svc).map(id=>({id,name:(svcOf(id)||{n:id}).n,...a.svc[id]})).sort((x,y)=>pct(x.c,x.n)-pct(y.c,y.n));
return`<div class="report-heading card">${avatarMarkup('report-avatar')}<div><div class="mute">LEARNING REPORT</div><h2>${esc(profile.name||'Learner')}'s progress report</h2><p class="mute">SAA-C03 · Solutions Architect Associate · ${a.n} questions answered (bank + AI)</p></div></div>
<div class="card"><h2>By domain</h2>${a.n?bars(a):'<p class="mute">Answer some questions to see your accuracy per domain.</p>'}</div>
<div class="card"><h2>By source</h2>${['bank','ai'].map(s=>{const x=a.src[s];return`<div class="tr"><div>${s==='bank'?'Question bank':'AI-generated'}<div class="bar"><i style="width:${pct(x.c,x.n)}%"></i></div></div><span class="mute">${x.n?pct(x.c,x.n)+'% of '+x.n:'not started'}</span></div>`}).join('')}</div>
<div class="card"><h2>By topic</h2>${rows.map(x=>`<div class="tr"><div><div>${esc(x.id+' '+x.name)}</div><div class="bar"><i style="width:${pct(x.c,x.n)}%;${x.n&&pct(x.c,x.n)<70?'background:var(--bad)':''}"></i></div></div><span class="mute">${x.n?pct(x.c,x.n)+'% of '+x.n:'not started'}</span></div>`).join('')}<p class="mute">Topics below 70% are shown in red. Practise those next.</p></div>
<div class="card"><h2>By AWS service</h2>${sv.length?sv.slice(0,25).map(x=>`<div class="tr"><div><div>${esc(x.name)}</div><div class="bar"><i style="width:${pct(x.c,x.n)}%;${pct(x.c,x.n)<70?'background:var(--bad)':''}"></i></div></div><span class="mute">${pct(x.c,x.n)}% of ${x.n}</span></div>`).join(''):'<p class="mute">Services are detected from the text of the questions you answer.</p>'}</div>
<div class="card"><h2>Spaced repetition</h2><p class="mute">${Object.keys(S.srs).length} question${Object.keys(S.srs).length===1?'':'s'} in your review queue · ${srsDue().length} due today.</p><div class="row"><button class="btn alt" data-act="flash" data-deck="due">Review due cards</button></div></div>`}
function ailib(){const f=V.f||'all',all=Object.values(S.aiq).sort((x,y)=>y.ts-x.ts),shown=all.filter(q=>f==='all'?true:f==='new'?isNew(q):f==='wrong'?isWrong(q):f==='right'?isRight(q):!!q.flag),cnt=x=>all.filter(x).length;
return`<div class="card"><h2>Your AI question library</h2><p class="mute">Every AI-generated question is saved here so you can review it later (up to ${MAX_AI}; the oldest correctly-answered ones are removed first). AI questions can contain mistakes — check explanations against the AWS documentation and report anything wrong.</p><div class="row"><button class="btn" data-act="go" data-to="quizzes">Generate more</button><button class="btn alt" data-act="launch" data-kind="saved">Practise saved</button></div></div>
<div class="row" style="margin-bottom:12px">${[['all','All',all.length],['new','Unanswered',cnt(isNew)],['wrong','Missed',cnt(isWrong)],['right','Correct',cnt(isRight)],['flag','Reported',cnt(q=>q.flag)]].map(([k,l,n])=>`<button class="chip${f===k?' on':''}" data-act="ailf" data-f="${k}">${l} (${n})</button>`).join('')}</div>
${shown.length?shown.map(q=>`<div class="card libq"><div class="row"><span class="mark ${q.flag?'w':isNew(q)?'n':isRight(q)?'c':'w'}">${q.flag?'⚑':isNew(q)?'•':isRight(q)?'✓':'✗'}</span><div class="grow"><div>${esc(trunc(q.s,170))}</div><div class="mute">${tag(q)} ${svcChips(q)} <span class="tag">${esc(q.t)} ${esc(taskInfo(q.t)[1])}</span> · ${new Date(q.ts).toLocaleDateString()}</div></div><button class="btn alt sm" data-act="one" data-k="${esc(q.k)}">Review</button></div></div>`).join(''):`<div class="card"><p class="mute">${all.length?'No questions in this filter.':'No AI questions saved yet. Generate some from the Practice page.'}</p></div>`}`}
function settings(){return`<div class="card profile-settings"><div class="row">${avatarMarkup('report-avatar')}<div><h2>${esc(profile.name||'Learner')}</h2><p class="mute">${esc(profile.avatar||'Custom avatar')} · ${esc(profile.email||authUser?.email||'Signed in')}</p></div><span class="sp"></span><button class="btn alt" id="editProfile">Edit profile</button></div></div><div class="card"><h2>Cloud-synced progress</h2><p>Your answers, saved AI questions, review queue, exam history and learning activity are synchronized to this anonymous browser session. Email verification is disabled, so another browser or device cannot automatically restore this session. Use Export progress and Import progress to move your data.</p><div class="row"><button class="btn alt" id="logout">Sign out</button><button class="btn" id="ex">Export progress</button><button class="btn alt" id="im">Import progress</button><button class="btn alt" id="rs">Reset all progress</button></div><input type="file" id="imf" accept="application/json" hidden></div>
<div class="card"><h2>AI question generation</h2><p class="mute">${AIS.available?`Enabled via free-tier providers: ${esc(AIS.providers.join(', '))}. Free tiers have rate limits, so generation can pause; you will always be able to fall back to the question bank. You have used ${aiUsedToday()} of ${AIS.dailyLimit} requests today.`:'AI generation is not enabled on this deployment. See AI-SETUP.md to add a free provider key on the server.'} ${aiCount()} AI question${aiCount()===1?'':'s'} saved.</p><div class="row"><button class="btn alt" id="clearAI">Clear saved AI questions</button></div></div>`}
/* ---- flashcards (work on both sources, with spaced-repetition ratings) ---- */
const deckPool=d=>d==='due'?srsDue().map(getQ).filter(usable):d==='missed'?[...Q,...aiList()].filter(isWrong):d==='ai'?aiList():/^d\d$/.test(d)?Q.filter(q=>q.d===+d[1]):Q;
function flash(){if(!V.deck)V.deck=srsDue().length?'due':'bank';if(!V.pool){V.pool=deckPool(V.deck);V.i=0;V.flip=0}
const chip=(d,l)=>`<button class="chip${V.deck===d?' on':''}" data-act="deck" data-deck="${d}">${l}</button>`;
const head=`<div class="row" style="margin-bottom:12px">${chip('due',`Due (${srsDue().length})`)}${chip('missed',`Missed (${[...Q,...aiList()].filter(isWrong).length})`)}${chip('bank','All bank')}${DOM.map((d,i)=>chip('d'+i,d.n.replace('Design ','').replace(' Architectures',''))).join('')}${chip('ai',`AI saved (${aiList().length})`)}</div>`;
if(!V.pool.length)return head+`<div class="card"><h2>${V.deck==='due'?'Nothing due right now 🎉':'No cards in this deck'}</h2><p class="mute">${V.deck==='due'?'Questions you miss are scheduled for review automatically. Check back tomorrow, or study another deck.':V.deck==='ai'?'Generate AI questions from the Practice page to build this deck.':'Answer some questions first.'}</p></div>`;
if(V.i>=V.pool.length)return head+`<div class="card"><h2>Deck complete ✓</h2><p class="mute">You reviewed ${V.pool.length} card${V.pool.length>1?'s':''}. Cards you rated Good or Easy move to longer review intervals.</p><div class="row"><button class="btn" data-act="deck" data-deck="${V.deck}">Study again</button><button class="btn alt" data-act="go" data-to="home">Back to home</button></div></div>`;
const q=V.pool[V.i],e=S.srs[q.k];
return head+`<div class="card fc" id="fc" tabindex="0" role="button" aria-label="Flip card"><div class="mute">Card ${V.i+1} of ${V.pool.length} · Topic ${esc(taskLabel(q.t))} ${tag(q)}${e?' · in review queue':''}</div>${V.flip?`<p class="msg ok">Correct answer: ${q.a.map(i=>L[i]+'. '+esc(q.o[i])).join('<br>')}</p><div class="exp">${esc(q.e)}</div>`:`<p class="stem">${esc(q.s)}</p>${q.o.map((o,i)=>`<div style="margin:6px 0"><b>${L[i]}.</b> ${esc(o)}</div>`).join('')}<p class="mute">Think of your answer, then flip the card.</p>`}</div>
${V.flip?`<div class="row rate"><button class="btn alt bad" data-act="rate" data-r="again">Again<small>today</small></button><button class="btn alt" data-act="rate" data-r="hard">Hard<small>tomorrow</small></button><button class="btn alt ok" data-act="rate" data-r="good">Good<small>${e?LADDER[Math.min(e.b+1,LADDER.length-1)]+' d':'known'}</small></button><button class="btn alt ok" data-act="rate" data-r="easy">Easy<small>${e?LADDER[Math.min(e.b+2,LADDER.length-1)]+' d':'known'}</small></button></div>`:''}
<div class="row" style="margin-top:10px"><button class="btn alt" id="fp"${V.i?'':' disabled'}>Previous</button><button class="btn alt" id="ff">${V.flip?'Show question':'Show answer'}</button><button class="btn alt" id="fsh">Shuffle</button><span class="sp"></span><button class="btn" id="fn"${V.i<V.pool.length-1?'':' disabled'}>Next card</button></div>`}
/* ---- quiz (practice / session / mock / review) ---- */
const curAns=q=>{const m=V.mode;return m==='practice'||m==='view'?getAns(q):m==='session'?V.R[q.k]:M.ans[q.k]};
function why(q,a){if(q.src!=='ai'||!q.x)return'';return`<details class="whys" open><summary>Why each option is right or wrong</summary>${q.o.map((o,i)=>{const r=q.a.includes(i);return`<div class="why ${r?'y':'n'}${(a||[]).includes(i)?' mine':''}"><b>${L[i]}.</b> <span><b>${r?'Correct':'Incorrect'}${(a||[]).includes(i)?' (your answer)':''}:</b> ${esc(q.x[i]||'')}</span></div>`}).join('')}</details>`}
function refs(q){if(q.src!=='ai')return'';const l=(q.svc||[]).slice(0,2).map(id=>svcOf(id)).filter(Boolean);return`<div class="mute refs">AI-generated and original — verify against the AWS documentation.${l.map(s=>` <a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">AWS docs: ${esc(s.n)}</a>`).join('')} <button class="linkbtn" data-act="flag">Report a problem</button></div>`}
function quiz(){const m=V.mode,pool=V.pool,q=pool[V.i],a=curAns(q),live=m==='practice'||m==='session',rev=m==='view'||m==='mockreview'||(live&&a!==undefined),cur=live?(rev?a:pend):(a||[]),multi=q.a.length>1;
let h=`<div class="row" style="margin-bottom:10px"><button class="btn alt" id="bk">Back</button><span class="sp"></span>`;
if(live){const its=pool.filter(x=>curAns(x)!==undefined).map(x=>ok(x,curAns(x))),c=its.filter(Boolean).length;h+=`<b>Score: ${c} / ${its.length}</b>`}
if(m==='mock')h+=`<button class="btn" id="fin">Finish exam</button>`;h+=`</div>`;
if(V.notice)h+=`<div class="notice" role="status">${esc(V.notice)}</div>`;
if(V.sec!==undefined&&m==='practice'&&V.ret==='quizzes')h+=`<div class="row" style="margin-bottom:10px"><label class="mute" for="tf">Topic</label><select id="tf"><option value="">All topics in this section</option>${TASK.filter(t=>+t[0][0]===V.sec+1).map(t=>`<option value="${t[0]}"${V.task===t[0]?' selected':''}>${t[0]} ${t[1]}</option>`).join('')}</select></div>`;
h+=`<details${V.open?' open':''}><summary>Question map (${V.i+1} of ${pool.length})</summary><div class="nav">${pool.map((x,j)=>{const s=curAns(x);let c='';if(s!==undefined)c=m==='mock'?'a':(ok(x,s)?'c':'w');return`<button class="${c}${j===V.i?' now':''}${x.src==='ai'?' ai':''}" data-j="${j}" aria-label="Question ${j+1}">${j+1}</button>`}).join('')}</div></details>`;
h+=`<div class="card" style="margin-top:12px"><div class="qmeta"><span class="mute">${q.src==='bank'?'Question '+q.n:'Question '+(V.i+1)} · Topic ${esc(taskLabel(q.t))}</span><span class="tags">${tag(q)}${svcChips(q)}</span></div><p class="stem">${esc(q.s)}</p>`;
if(multi&&!rev)h+=`<div class="mute">Select ${q.a.length} answers${live?', then press Check answer':''}.</div>`;
h+=q.o.map((o,i)=>{let c='';if(rev){if(q.a.includes(i))c='right';else if((cur||[]).includes(i))c='wrong'}else if((cur||[]).includes(i))c='sel';return`<button class="opt ${c}" data-o="${i}"${rev?' disabled':''}><b>${L[i]}.</b><span>${esc(o)}</span></button>`}).join('');
if(live&&!rev&&multi)h+=`<button class="btn" id="chk"${pend.length===q.a.length?'':' disabled'}>Check answer</button>`;
if(rev){const g=ok(q,a);h+=m==='view'&&a===undefined?`<div class="msg ok">Correct answer: ${q.a.map(i=>L[i]).join(' and ')}.</div>`:`<div class="msg ${g?'ok':'no'}">${g?'Correct. Well done.':'Incorrect. The correct answer is '+q.a.map(i=>L[i]).join(' and ')+'.'}</div>`;h+=`<div class="exp"><b>Why:</b> ${esc(q.e)}</div>${why(q,cur)}${refs(q)}`}
const last=V.i>=pool.length-1,canEnd=(m==='session'||m==='practice')&&last;
return h+`</div><div class="row"><button class="btn alt" id="pv"${V.i?'':' disabled'}>Previous</button><span class="sp"></span>${canEnd?'<button class="btn" id="endS">Finish session</button>':`<button class="btn" id="nx"${last?' disabled':''}>Next question</button>`}</div>`}
function summary(){const pool=V.pool,its=pool.filter(q=>V.R[q.k]!==undefined).map(q=>({q,ok:ok(q,V.R[q.k])})),a=agg(its),miss=its.filter(x=>!x.ok).map(x=>x.q),un=pool.length-its.length;
const srcRow=s=>{const x=a.src[s];return x.n?`<div class="tr"><span>${s==='bank'?'Question bank':'AI-generated'}</span><b>${x.c}/${x.n} (${pct(x.c,x.n)}%)</b></div>`:''};
return`<div class="card verdict" style="--v:${a.acc>=70?'var(--ok)':a.acc>=50?'var(--warn)':'var(--bad)'}"><div class="mute">SESSION COMPLETE</div><div class="row"><div><h2>${esc(V.title||'Practice')}</h2><p class="mute">${a.c} correct out of ${a.n} answered${un?` · ${un} skipped`:''}</p></div><div class="sp"></div><div class="big">${a.n?a.acc+'%':'–'}</div></div>${srcRow('bank')}${srcRow('ai')}${miss.length?`<p style="margin-top:12px">Missed questions were added to your spaced-repetition queue and will come back for review.</p>`:'<p style="margin-top:12px">No mistakes this time. Nice work!</p>'}</div>
<div class="row"><button class="btn" data-act="go" data-to="quizzes">Another session</button>${miss.length?'<button class="btn alt" id="sumMiss">Retry missed ('+miss.length+')</button>':''}<button class="btn alt" data-act="go" data-to="home">Dashboard</button></div>`}
function result(){const pool=M.pool,its=pool.filter(q=>M.ans[q.k]).map(q=>({q,ok:ok(q,M.ans[q.k])})),a=agg(its),dm=DOM.map((d,i)=>({n:pool.filter(q=>q.d===i).length,c:a.d[i].c})),n=pool.length,vd=verdict({...a,n,d:dm,acc:pct(a.c,n)},0),ai=pool.filter(q=>q.src==='ai').length;
return`<div class="report-heading card">${avatarMarkup('report-avatar')}<div><div class="mute">PRACTICE EXAM REPORT</div><h2>${esc(profile.name||'Learner')}'s exam result</h2><p class="mute">SAA-C03 · ${new Date().toLocaleDateString()}${ai?` · includes ${ai} AI-generated questions`:''}</p></div></div><div class="card verdict" style="--v:${vd.c}"><div class="row"><div><div class="mute">Practice exam score</div><h2>${vd.l}</h2></div><div class="sp"></div><div class="big">${pct(a.c,n)}%</div></div><p>${a.c} correct out of ${n}. ${vd.m}</p>${bars({d:dm})}<p class="mute">${note}</p></div><div class="row"><button class="btn" id="rv">Review answers</button><button class="btn alt" data-act="go" data-to="exams">Back to practice exams</button></div>`}
/* ================= actions / events ================= */
function pick(i){const q=V.pool[V.i],m=V.mode,multi=q.a.length>1;
if(m==='practice'||m==='session'){if(!multi)return commit(q,[i]);pend=pend.includes(i)?pend.filter(x=>x!==i):pend.length<q.a.length?[...pend,i]:pend;return render()}
if(m==='mock'){let c=M.ans[q.k]||[];c=!multi?[i]:c.includes(i)?c.filter(x=>x!==i):c.length<q.a.length?[...c,i]:c;M.ans[q.k]=c;render()}}
function commit(q,sel){if(V.mode==='session')V.R[q.k]=sel;setAns(q,sel);record(q,sel,V.mode);pend=[];save();render()}
function openOne(k){const q=getQ(k);if(!q)return;go('quiz',{mode:'view',nav:V.nav||'quizzes',pool:[q],i:0,title:'Review question',ret:V.v==='ailib'?'ailib':'home',open:0})}
function retryMissed(){const pool=shuffle(items().filter(x=>!x.ok).map(x=>x.q).filter(usable));if(!pool.length)return toast('No missed questions to retry yet.');startSession(pool.slice(0,25),'Retry missed questions',{nav:'exams',ret:'exams'})}
function leaveGuard(){return!(V.mode==='mock'&&M.run)||confirm('Leave the exam? The timer keeps running and you can resume it from Practice exams until you refresh the page.')}
function endSession(){const R=Object.fromEntries(V.pool.map(q=>[q.k,curAns(q)]).filter(x=>x[1]!==undefined));V={v:'sum',nav:V.nav,pool:V.pool,R,title:V.title,ret:V.ret};render();scrollTo(0,0)}
const ACT={
go:d=>{if(leaveGuard())go(d.to)},launch:d=>launch(d.kind),daily:()=>go('daily'),sec:d=>openSec(+d.idx),mock:()=>startMock(P().mockSrc||'bank'),resume:()=>resumeMock(),
abandon:()=>{if(confirm('Discard this exam without scoring it?')){M={};render()}},retry:retryMissed,flash:d=>go('flash',{deck:d.deck}),deck:d=>go('flash',{deck:d.deck}),
rate:d=>{const q=V.pool[V.i];srsRate(q,d.r);mark();if(d.r==='again'&&V.pool.length<80)V.pool.push(q);V.i++;V.flip=0;save();render()},
svc:d=>{S.prefs={...S.prefs,svc:d.svc,d:''};save();launch('mixed')},
task:d=>{const f={d:'',svc:'',task:d.task};startSession(prio([...bankPool(f),...aiPool(f)]).slice(0,10),taskLabel(d.task))},
one:d=>openOne(d.k),ailf:d=>{V.f=d.f;render()},
flag:()=>{const q=V.pool[V.i];if(q.src!=='ai')return;if(confirm('Report this AI question as incorrect or unclear? It will be hidden from future practice on this device.')){S.aiq[q.id].flag=1;delete S.srs[q.id];save();toast('Thanks — the question was hidden.');render()}}};
const BTN={
editProfile:()=>{profileDraft={name:profile.name||'',avatar:profile.avatar||'Naruto',customAvatar:'',avatarUrl:profile.avatarUrl||''};profileEdit=true;authStage='profile';authMessage='';render()},
logout:async()=>{if(!confirm('Sign out? This browser uses an anonymous session. After signing out you CANNOT sign back in to this progress, so export it first (Settings → Export progress). A copy also stays in this browser until you reset it.\n\nSign out anyway?'))return;await supabaseClient.auth.signOut()},
ex:()=>{const b=new Blob([JSON.stringify(S)],{type:'application/json'}),u=URL.createObjectURL(b),l=document.createElement('a');l.href=u;l.download='saa-c03-progress-'+today()+'.json';l.click();setTimeout(()=>URL.revokeObjectURL(u),1000)},
im:()=>$('imf').click(),
rs:()=>{if(confirm('Delete all saved answers, saved AI questions and exam history?')){S=normS({profile:S.profile});profile=S.profile||profile;M={};save();render()}},
clearAI:()=>{if(!aiCount())return toast('No saved AI questions.');if(confirm('Delete all saved AI questions and their answers? Question-bank progress is not affected.')){for(const id of Object.keys(S.aiq))delete S.srs[id];S.aiq={};S.aiAns={};S.log=S.log.filter(l=>l.k[0]==='b');aiFpCache={};save();toast('Saved AI questions cleared.');render()}},
bk:()=>{if(leaveGuard())go(V.ret||'home')},
chk:()=>{const q=V.pool[V.i];commit(q,[...pend])},
fin:()=>{const left=V.pool.length-Object.keys(M.ans).length;if(!left||confirm(`${left} questions are unanswered. Finish anyway?`))finish()},
rv:()=>go('quiz',{mode:'mockreview',nav:'exams',pool:M.pool,i:0,title:'Review practice exam',open:1,ret:'exams'}),
pv:()=>{V.i--;pend=[];render();scrollTo(0,0)},nx:()=>{V.i++;pend=[];render();scrollTo(0,0)},endS:endSession,
sumMiss:()=>{const m=V.pool.filter(q=>V.R[q.k]!==undefined&&!ok(q,V.R[q.k]));startSession(shuffle(m),'Retry missed questions',{nav:V.nav,ret:'quizzes'})},
ff:()=>{V.flip=V.flip?0:1;render()},fc:()=>{V.flip=V.flip?0:1;render()},fp:()=>{V.i--;V.flip=0;render()},fn:()=>{V.i++;V.flip=0;render()},fsh:()=>{V.pool=shuffle(V.pool);V.i=0;V.flip=0;render()}};
function onClick(e){const t=e.target,a=t.closest('[data-act]');if(a&&ACT[a.dataset.act])return ACT[a.dataset.act](a.dataset);
const o=t.closest('[data-o]');if(o&&!o.disabled)return pick(+o.dataset.o);
const j=t.closest('[data-j]');if(j){V.i=+j.dataset.j;pend=[];render();return scrollTo(0,0)}
const b=t.closest('[id]');if(b&&BTN[b.id]&&!b.disabled)BTN[b.id](e)}
function onChange(e){const t=e.target;
if(t.dataset&&t.dataset.pref){const k=t.dataset.pref;S.prefs={...S.prefs,[k]:t.type==='checkbox'?t.checked:k==='n'?+t.value:t.value};save();return render()}
if(t.id==='tf')return openSec(V.sec,t.value);
if(t.id==='imf'){const f=t.files[0];if(!f)return;f.text().then(x=>{const r=JSON.parse(x);if(!r||typeof r.ans!=='object'||Array.isArray(r.ans))throw 0;if(!confirm('Replace your current progress with this file?'))return;const keep=profile;S=normS(r);S.profile=keep;profile=keep;aiFpCache={};save();toast('Progress imported.');render()}).catch(()=>alert('That file is not a valid progress export.')).finally(()=>{t.value=''})}}
function render(){const a=$('app');
if(!authUser||!profile||profileEdit){$('side').style.display='none';$('top').style.display='none';$('wrap').style.marginLeft='0';closeSide();a.innerHTML=welcome();bindWelcome();return}
$('side').style.display='';$('top').style.display='';$('wrap').style.marginLeft='';
if(V.v==='daily')return openDaily();
$('ttl').textContent=V.title||TT[V.v]||'Practice exam result';
const views={home,quizzes:hub,exams,stats:analytics,settings,flash,ailib,quiz,sum:summary,result};
try{a.innerHTML=(views[V.v]||home)()}catch(err){console.error('render failed',err);a.innerHTML='<div class="card"><h2>Something went wrong</h2><p class="mute">This screen could not be displayed. Your progress is safe.</p><button class="btn" data-act="go" data-to="home">Go to Home</button></div>';V={v:'home'}}
side()}
/* ================= welcome / profile / auth ================= */
function welcome(){
const base=`<section class="welcome-shell"><div class="welcome-brand"><div class="logo">☁</div><span>SAA-C03 Practice</span></div><div class="welcome-card card"><div class="welcome-kicker">YOUR LEARNING SPACE</div>`;
if(authStage==='profile')return base+`<h1>Welcome${profileDraft.name?`, ${esc(profileDraft.name)}`:''}! 👋</h1><p class="mute">${profileEdit?'Update your name and avatar.':'Set up your learner profile. Enter your email on the next step to open your dashboard. No verification code is required.'}</p><form id="welcomeForm"><label class="field-label" for="profileName">What should we call you?</label><input id="profileName" class="profile-input" maxlength="40" required placeholder="Enter your name" value="${esc(profileDraft.name||'')}"><div class="avatar-heading"><div><h2>Choose your avatar</h2><p class="mute">Pick an anime-inspired profile or upload your own.</p></div><span class="avatar-count">15 choices</span></div><div class="avatar-grid">${AVATARS.map(([n,e,file])=>`<button type="button" class="avatar-choice${profileDraft.avatar===n&&!profileDraft.customAvatar&&!profileDraft.avatarUrl?' selected':''}" data-avatar="${n}" aria-label="Choose ${n}" aria-pressed="${profileDraft.avatar===n&&!profileDraft.customAvatar&&!profileDraft.avatarUrl}"><img src="assets/avatars/${file}.webp" alt="${n}" loading="lazy"><span class="avatar-name">${n}</span><span class="avatar-check" aria-hidden="true">✓</span></button>`).join('')}</div><label class="upload-avatar" for="customAvatar">＋ Upload a custom avatar <span class="mute">PNG, JPG or WebP · up to 2 MB</span></label><input type="file" id="customAvatar" accept="image/png,image/jpeg,image/webp" hidden><div id="avatarPreview" class="custom-preview">${profileDraft.customAvatar?`<img class="avatar preview-avatar" src="${esc(profileDraft.customAvatar)}" alt="Custom avatar preview"><span>Custom avatar selected</span>`:profileDraft.avatarUrl?`<img class="avatar preview-avatar" src="${esc(profileDraft.avatarUrl)}" alt="Current custom avatar"><span>Current custom avatar (pick another to replace it)</span>`:''}</div><div class="row"><button class="btn welcome-submit" type="submit"${authBusy?' disabled':''}>${authBusy?'Saving…':authUser?'Save profile':'Continue'} →</button>${profileEdit?'<button class="btn alt welcome-submit" id="cancelEdit" type="button">Cancel</button>':''}</div></form>${authMessage?`<p class="auth-message" role="alert">${esc(authMessage)}</p>`:''}<p class="welcome-foot">Your profile and progress are saved in this browser session.</p></div></section>`;
if(authStage==='email')return base+`<h1>Almost there ✨</h1><p class="mute">Hi ${esc(profileDraft.name||'there')}! Enter your email address to open your dashboard. No OTP or email verification is needed.</p><form id="emailForm"><label class="field-label" for="loginEmail">Email address</label><input id="loginEmail" class="profile-input" type="email" autocomplete="email" required placeholder="you@example.com" value="${esc(pendingEmail)}"><button class="btn welcome-submit" type="submit" ${authBusy?'disabled':''}>${authBusy?'Opening dashboard…':'Open my dashboard'}</button></form><button class="btn alt" id="backProfile" type="button">← Back to profile</button>${authMessage?`<p class="auth-message" role="alert">${esc(authMessage)}</p>`:''}<p class="welcome-foot">Your email is saved as your profile detail. Without email verification, progress cannot be restored automatically on another browser or device.</p></div></section>`;
return base+`<h1>Enter your email</h1><p class="mute">Continue to your dashboard without an OTP or email verification.</p></div></section>`}
function bindWelcome(){
let selected=profileDraft.avatar||'Naruto',custom=profileDraft.customAvatar||'';
const name=$('profileName');if(name&&!profileDraft.name)name.focus();
document.querySelectorAll('[data-avatar]').forEach(b=>b.onclick=()=>{selected=b.dataset.avatar;custom='';profileDraft.avatar=selected;profileDraft.customAvatar='';profileDraft.avatarUrl='';document.querySelectorAll('[data-avatar]').forEach(x=>{const yes=x.dataset.avatar===selected;x.classList.toggle('selected',yes);x.setAttribute('aria-pressed',String(yes))});$('avatarPreview').innerHTML=''});
const file=$('customAvatar');if(file)file.onchange=()=>{const f=file.files&&file.files[0];if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>2*1024*1024){alert('Please choose a PNG, JPG or WebP image smaller than 2 MB.');file.value='';return}const reader=new FileReader();reader.onload=()=>{custom=String(reader.result);profileDraft.customAvatar=custom;profileDraft.avatarUrl='';$('avatarPreview').innerHTML=`<img class="avatar preview-avatar" src="${esc(custom)}" alt="Custom avatar preview"><span>Custom avatar selected</span>`;document.querySelectorAll('[data-avatar]').forEach(x=>{x.classList.remove('selected');x.setAttribute('aria-pressed','false')})};reader.readAsDataURL(f)};
const cancel=$('cancelEdit');if(cancel)cancel.onclick=()=>{profileEdit=false;authMessage='';authStage='profile';render()};
const form=$('welcomeForm');if(form)form.onsubmit=async e=>{e.preventDefault();const n=$('profileName').value.trim();if(!n){$('profileName').focus();return}profileDraft={...profileDraft,name:n,avatar:selected,customAvatar:custom};authMessage='';if(authUser){const wasNew=!profile;authBusy=true;render();try{await persistProfile();if(wasNew)await loadAccount(authUser);profileEdit=false;authStage='profile';V={v:wasNew?'home':'settings'};authBusy=false;render()}catch(err){authMessage='Could not save profile: '+err.message;authBusy=false;render()}return}authStage='email';render()};
const emailForm=$('emailForm');if(emailForm)emailForm.onsubmit=async e=>{e.preventDefault();pendingEmail=$('loginEmail').value.trim().toLowerCase();if(!pendingEmail)return;authBusy=true;authMessage='';render();try{if(!supabaseClient)throw new Error('Supabase is not configured. Check SUPABASE_URL and SUPABASE_ANON_KEY in Vercel, then redeploy.');const{data,error}=await supabaseClient.auth.signInAnonymously({options:{data:{email:pendingEmail,name:profileDraft.name}}});if(error)throw error;if(!data.user)throw new Error('Could not start a session. Please try again.');authUser=data.user;profileDraft.email=pendingEmail;await loadAccount(data.user);profileEdit=false;authStage='profile';V={v:'home'}}catch(err){authMessage=err.message||'Could not open the dashboard.';authStage='email'}finally{authBusy=false;render()}};
const back=$('backProfile');if(back)back.onclick=()=>{authStage='profile';authMessage='';render()}}
async function uploadAvatarIfNeeded(userId){let data=profileDraft.customAvatar;if(!data)return profileDraft.avatarUrl||null;if(!data.startsWith('data:image/'))return data;const blob=await(await fetch(data)).blob();const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';const path=`${userId}/avatar.${ext}`;const{error}=await supabaseClient.storage.from('avatars').upload(path,blob,{upsert:true,contentType:blob.type,cacheControl:'3600'});if(error)throw error;const{data:publicData}=supabaseClient.storage.from('avatars').getPublicUrl(path);return publicData.publicUrl+'?v='+Date.now()}   // cache-buster: otherwise the CDN keeps serving the previous avatar
async function persistProfile(){if(!authUser)throw new Error('Please enter your email to start a session.');const avatarUrl=await uploadAvatarIfNeeded(authUser.id);const now=new Date().toISOString();const row={id:authUser.id,name:profileDraft.name.trim(),email:profileDraft.email||pendingEmail||profile?.email||null,avatar:profileDraft.avatar||'Naruto',avatar_url:avatarUrl,login_method:'anonymous',last_login_at:now,updated_at:now};const{error}=await supabaseClient.from('profiles').upsert(row,{onConflict:'id'});if(error)throw error;profile={name:row.name,email:row.email||'',avatar:row.avatar,avatarUrl:row.avatar_url,loginMethod:row.login_method,lastLoginAt:row.last_login_at,completed:true};S.profile=profile;save();sync='Synced to cloud'}
async function loadAccount(user){
const[pr,pg]=await Promise.all([supabaseClient.from('profiles').select('id,name,email,avatar,avatar_url,login_method,last_login_at').eq('id',user.id).maybeSingle(),supabaseClient.from('user_progress').select('data,updated_at').eq('user_id',user.id).maybeSingle()]);if(pr.error)throw pr.error;if(pg.error)throw pg.error;
if(pr.data){profile={name:pr.data.name||'Learner',email:pr.data.email||user.user_metadata?.email||'',avatar:pr.data.avatar||'Naruto',avatarUrl:pr.data.avatar_url||'',loginMethod:pr.data.login_method||'anonymous',lastLoginAt:pr.data.last_login_at||null,completed:true};profileDraft={...profile,customAvatar:''};pendingEmail=profile.email||pendingEmail;S.profile=profile;await persistProfile()}
else{profileDraft.name=profileDraft.name||user.user_metadata?.name||'';if(!profileDraft.name.trim()){profile=null;profileEdit=true;authStage='profile';return}profileDraft.email=profileDraft.email||user.user_metadata?.email||pendingEmail;await persistProfile()}
if(pg.data?.data){if(hasStudyData(LOCAL_BEFORE_LOGIN)){try{localStorage.setItem(K+'-pre-cloud-backup',JSON.stringify(LOCAL_BEFORE_LOGIN))}catch(e){}}S=normS({...pg.data.data,profile});sync='Synced from cloud'}
else{if(hasStudyData(LOCAL_BEFORE_LOGIN)){const migrate=confirm('We found study progress saved in this browser. Would you like to move it to this anonymous session? Your browser backup will remain available.');S=migrate?normS({...LOCAL_BEFORE_LOGIN,t:Date.now(),profile}):normS({profile})}else S=normS({profile})}
S.profile=profile;try{localStorage.setItem(K,JSON.stringify(S))}catch(e){}if(!pg.data)await syncCloudProgress()}
async function initAuth(){
try{const cfg=window.SUPABASE_CONFIG||{};if(!cfg.url||!cfg.anonKey||cfg.url.includes('YOUR-PROJECT')||cfg.anonKey.includes('YOUR-')){authMessage='Supabase configuration is missing. Check SUPABASE_URL and SUPABASE_ANON_KEY in Vercel, then redeploy.';render();return}if(!window.supabase?.createClient){authMessage='Could not load the Supabase client. Check your internet connection and reload.';render();return}supabaseClient=window.supabase.createClient(cfg.url,cfg.anonKey);const{data,error}=await supabaseClient.auth.getSession();if(error)throw error;if(data.session?.user){authUser=data.session.user;await loadAccount(authUser);V={v:'home'}}render();
supabaseClient.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){authUser=null;profile={};profileEdit=false;authStage='profile';sync='Signed out';profileDraft={name:'',email:'',avatar:'Naruto',customAvatar:'',avatarUrl:''};V={v:'home'};render()}})}catch(e){authMessage='Authentication setup error: '+e.message;render()}}
/* ================= boot ================= */
$('th').onclick=()=>{const d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;d.dataset.theme=dark?'light':'dark';try{localStorage.setItem('saa-theme',d.dataset.theme)}catch(e){}};
$('mnu').onclick=()=>{const o=$('side').classList.toggle('open');$('scrim').classList.toggle('show',o)};$('scrim').onclick=closeSide;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSide();if((e.key==='Enter'||e.key===' ')&&e.target.id==='fc'){e.preventDefault();BTN.fc()}});
$('side').onclick=e=>{const b=e.target.closest('[data-nav]');if(!b)return;closeSide();if(leaveGuard())go(b.dataset.nav)};
$('app').addEventListener('click',onClick);$('app').addEventListener('change',onChange);
loadAIStatus();initAuth();
