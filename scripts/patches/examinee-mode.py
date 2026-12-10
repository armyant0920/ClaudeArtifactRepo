# One-off patch that adds examinee mode to apps/multi-role-chat/index.html.
# Kept in the repo so the change can be re-read and re-applied; the result is committed as normal.
import sys
P = 'apps/multi-role-chat/index.html'
src = open(P, encoding='utf-8').read()

def rep(old, new):
    global src
    n = src.count(old)
    if n != 1:
        sys.exit('count=%d for: %r' % (n, old[:100]))
    src = src.replace(old, new)

rep('<meta name="app-version" content="1.0.0">', '<meta name="app-version" content="1.1.0-beta.1">')

# ---- css + candidate container ----
rep('#toast{position:fixed;', '''body.exam .app{display:none}
#exam{display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%}
#exam[hidden]{display:none}
#exam .xh{padding:12px max(16px,2vw);border-bottom:1px solid var(--line);background:var(--soft)}
#exam .xh h1{margin:0;font:700 22px/1.15 "Space Grotesk","Noto Sans TC",sans-serif}
#exam .xh p{margin:4px 0 0;font-size:14px;color:var(--mute);white-space:pre-wrap}
#exam .xh .me{color:var(--ink);font-weight:600}
#exam .xst{margin-top:6px;font-size:14px;color:var(--pinkInk);font-weight:600;min-height:20px}
.roster{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;font-size:14px}
.roster span{display:flex;gap:6px;align-items:center}
#toast{position:fixed;''')
rep('<div id="toast" hidden></div>', '''<div id="exam" hidden>
  <div class="xh" id="xh"></div>
  <div class="chat" id="xchat" aria-live="polite"></div>
  <div class="comp"><form id="xform"><textarea id="xinp" maxlength="1000" placeholder="輸入你的回應，Enter 送出、Shift+Enter 換行" aria-label="你的發言"></textarea><button class="btn pri" id="xsend" type="submit" style="min-height:46px">送出</button></form></div>
</div>
<div id="toast" hidden></div>''')

# ---- platform handles ----
rep("    if(db&&user){try{this.uid=await user.id();if(this.uid){this.db=db;this.mode='db';return}}catch(e){}}",
    "    this.user=user;\n    if(db&&user){try{this.uid=await user.id();if(this.uid){this.db=db;this.mode='db';return}}catch(e){}}")

# ---- messages: mirror public ones to the candidate; host-only system notes in exam rooms ----
rep("""function addMsg(r,m){m.id=nid();m.t=Date.now();r.messages.push(m);saveRoom(r);if(r.id===S.cur)renderChat()}
const addSys=(r,text,round)=>addMsg(r,{who:'sys',text,round:round||null});""",
"""function addMsg(r,m){m.id=nid();m.t=Date.now();r.messages.push(m);saveRoom(r);if(r.exam&&!m.hostOnly)mirror(r,m);if(r.id===S.cur)renderChat()}
// In an examinee room, system notes stay with the host unless marked public (pub).
const addSys=(r,text,round,pub)=>addMsg(r,{who:'sys',text,round:round||null,...(r.exam&&!pub?{hostOnly:true}:{})});""")
rep("  r.status='ended';if(msg)addSys(r,msg);else saveRoom(r);",
    "  r.status='ended';if(msg)addSys(r,msg,null,true);else saveRoom(r);examSession(r,{state:'ended'});")
rep("  if(r.status!=='open'){toast('聊天室已散會，先按「重新開會」');return}\n  if(r.limitMin&&!r.startedAt){r.startedAt=Date.now();r.timeUp=false;addSys(r,'開始計時：這場討論限時 '+r.limitMin+' 分鐘')}",
    "  if(r.status!=='open'){toast('聊天室已散會，先按「重新開會」');return}\n  if(r.exam){toast('受試者連線中，只有受試者能在這裡發言');return}\n  startClock(r);")
rep("""nudge?hostLabel(r)+'點名要你發言，請回應。':""", """nudge?(r.exam?'輪到你發言了，請回應。':hostLabel(r)+'點名要你發言，請回應。'):""")
rep("  addSys(r,'聊天室開啟，參與者：'+ids.map(id=>getRole(id).name).join('、'));renderAll();return r;",
    "  addSys(r,'聊天室開啟，參與者：'+ids.map(id=>getRole(id).name).join('、'),null,true);renderAll();return r;")
rep("t+='，限時 '+r.limitMin+' 分鐘從下一次發言重新計時'}addSys(r,t);renderAll();break}",
    "t+='，限時 '+r.limitMin+' 分鐘從下一次發言重新計時'}addSys(r,t,null,true);examSession(r,{state:'open',startedAt:r.startedAt||null});renderAll();break}")

# ---- host composer is closed in an examinee room ----
rep("  $('#send').disabled=!r||r.status!=='open';$('#inp').disabled=!r||r.status!=='open';",
    "  $('#send').disabled=!r||r.status!=='open'||!!r.exam;$('#inp').disabled=!r||r.status!=='open'||!!r.exam;\n  $('#inp').placeholder=r&&r.exam?'受試者連線中：只有受試者能在這裡發言；你可以點名、禁言或散會':'以主持人身分發言，Enter 送出、Shift+Enter 換行';")

# ---- sidebar box ----
rep("""  '<div class="box"><h3>邀請角色</h3>""", """  '<div class="box"><h3>受試模式</h3>'+examBox(r)+'</div>'+
  '<div class="box"><h3>邀請角色</h3>""")

# ---- the mode itself ----
rep("/* ---------- events ---------- */", r"""/* ---------- examinee mode: the owner's tab runs every role; the candidate only chats ----------
   candidate → owner : room presence {exam:{cid,run,say:{n,text}}} (anyone admitted may set presence)
   owner → candidate : db sessions/<cid> and sessions/<cid>/runs/<run>/log/*  (rules: only the owner writes,
                       only that candidate and the owner read). Exam offer: db exam/current (everyone reads).
   Private material (role settings, briefs, documents, thoughts, goal, reports) never leaves the owner's
   private storage, so nothing private ever reaches the candidate's browser. */
const H={tpl:null,unsub:null,names:{},waiting:{}};
const X={on:false,exam:null,cid:null,session:null,log:[],logReady:false,pending:null,n:0,hostOnline:false,room:null,unLog:null};
function startClock(r){if(r.limitMin&&!r.startedAt){r.startedAt=Date.now();r.timeUp=false;addSys(r,'開始計時：這場討論限時 '+r.limitMin+' 分鐘',null,true);examSession(r,{startedAt:r.startedAt})}}
function examPath(r){return 'sessions/'+r.exam.cid+'/runs/'+r.exam.run+'/log'}
function mirror(r,m){
  if(!store.db)return;
  const role=m.who!=='user'&&m.who!=='sys'?getRole(m.who):null;
  const body={t:m.t,who:m.who==='user'?'you':m.who==='sys'?'sys':'role',name:m.who==='user'||m.who==='sys'?'':String(m.name||''),color:role||m.color?color(role?role.color:m.color):'',text:String(m.text||'').slice(0,4000)};
  if(m.src!=null)body.src=m.src;
  store.write('exam',()=>store.db.doc(examPath(r)+'/'+m.id).set(body));
}
function examSession(r,patch){if(!r.exam||!store.db)return;store.write('exam',()=>store.db.doc('sessions/'+r.exam.cid).update(patch))}
const examPublic=r=>({title:r.name,topic:r.topic||'',hostName:hostLabel(r),hostAs:r.hostAs||'',limitMin:r.limitMin||0,roster:r.roleIds.map(getRole).filter(Boolean).map(x=>({name:x.name,color:color(x.color)}))});
async function getRoomNs(){if(S.roomNs!==undefined)return S.roomNs;try{S.roomNs=window.claude&&claude.use?await Promise.race([claude.use('room'),sleep(10000).then(()=>null)]):null}catch(e){S.roomNs=null}return S.roomNs}
async function examReady(){return !!(store.db&&store.user&&S.isOwner&&await getRoomNs())}
async function openExam(r){
  if(!await examReady()){toast('受試模式需要以擁有者身分在 claude.ai 開啟，並能使用共享資料與即時連線');return}
  if(!S.sample){toast('這個檢視無法呼叫 Claude，角色無法回應');return}
  S.rooms.forEach(x=>{if(x.examOpen&&x!==r){x.examOpen=false;saveRoom(x)}});
  r.examOpen=true;saveRoom(r);H.tpl=r.id;
  await store.write('exam',()=>store.db.doc('exam/current').set({open:true,...examPublic(r),t:Date.now()}));
  await startHosting();toast('已開放，等待受試者連線');renderSide();
}
async function closeExam(){
  S.rooms.forEach(x=>{if(x.examOpen){x.examOpen=false;saveRoom(x)}});H.tpl=null;
  if(store.db)await store.write('exam',()=>store.db.doc('exam/current').set({open:false,t:Date.now()}));
  if(!S.rooms.some(x=>x.exam&&x.status==='open')&&S.roomNs){S.roomNs.presence({examHost:null}).catch(()=>{})}
  renderSide();
}
async function startHosting(){
  const room=await getRoomNs();if(!room||H.unsub)return;
  room.presence({examHost:true}).catch(()=>{});
  H.unsub=room.onPeers(ch=>{for(const p of [...ch.joined,...ch.updated])onCandPeer(p);if(room===S.roomNs)renderSideSoon()},()=>{H.unsub=null});
}
let rsT=0;function renderSideSoon(){clearTimeout(rsT);rsT=setTimeout(()=>{if(!document.querySelector('#roomForm input:focus,#side input:focus'))renderSide()},200)}
function onCandPeer(p){
  if(p.isMe||p.kind!=='viewer')return;
  const ex=p.presence&&p.presence.exam;if(!ex||typeof ex!=='object')return;
  const cid=p.by||(typeof ex.cid==='string'?ex.cid:null);if(!cid||!/^[A-Za-z0-9_.~:@+-]{1,120}$/.test(cid))return;
  let r=S.rooms.find(x=>x.exam&&x.exam.cid===cid&&x.status==='open');
  if(!r){
    const tpl=S.rooms.find(x=>x.id===H.tpl&&x.examOpen);if(!tpl)return;
    const busy=S.rooms.find(x=>x.exam&&x.status==='open');
    if(busy){if(!H.waiting[cid]){H.waiting[cid]=1;toast('另一位受試者在等候；先結束目前這場，他重新整理頁面就能開始')}return}
    r=bindCandidate(tpl,cid);
  }
  const say=ex.say;
  if(say&&typeof say==='object'&&ex.run===r.exam.run&&Number.isFinite(say.n)&&say.n>(r.exam.lastN||0)&&typeof say.text==='string'&&say.text.trim()){
    r.exam.lastN=say.n;candMessage(r,say.text.trim().slice(0,1000),say.n);
  }
}
function bindCandidate(tpl,cid){
  const run=nid(),pub=examPublic(tpl);
  store.write('exam',()=>store.db.doc('sessions/'+cid).set({state:'open',run,...pub,startedAt:null,t:Date.now()}));
  const r=createRoom(tpl.name+'・受試',tpl.topic,tpl.roleIds.filter(id=>getRole(id)),tpl.maxTurns||8,{
    hostName:tpl.hostName||'',hostAs:tpl.hostAs||'',docs:JSON.parse(JSON.stringify(tpl.docs||[])),briefs:{...(tpl.briefs||{})},limitMin:tpl.limitMin||0,
    goal:tpl.goal||'',goalEnd:tpl.goalEnd!==false,goalAuto:tpl.goalAuto===true,thoughtsOn:tpl.thoughtsOn!==false,exam:{cid,run,lastN:0,tpl:tpl.id,at:Date.now()}});
  examName(cid);toast('受試者已連線');return r;
}
function candMessage(r,text,n){
  if(r.status!=='open')return;
  if(r.id!==S.cur&&!S.busy){S.cur=r.id;rememberCur();renderChat.done=false;renderAll()}
  startClock(r);addMsg(r,{who:'user',text,src:n});
  S.aiTurns=0;S.paused=false;if(r.id===S.cur)runFloor();
}
async function examName(cid){
  if(H.names[cid]!==undefined||!store.user||!store.user.profiles)return;H.names[cid]='';
  try{const ps=await store.user.profiles([cid]);H.names[cid]=(ps[cid]&&ps[cid].name)||''}catch(e){}renderSide();
}
function examBox(r){
  if(r.exam){examName(r.exam.cid);const on=S.roomNs&&S.roomNs.peers().some(p=>!p.isMe&&(p.by===r.exam.cid||(p.presence&&p.presence.exam&&p.presence.exam.cid===r.exam.cid)));
    return '<p>受試者：'+esc(H.names[r.exam.cid]||'（名字未提供）')+'・'+(r.status!=='open'?'已結束':on?'在線':'離線')+'</p><p>只有受試者能在這裡發言。他看得到公開對話，看不到角色設定、資料、私下交代、內心獨白與報告。</p>'+(r.status==='open'?'<button class="btn" id="endBtn">結束這場</button>':'')}
  if(r.examOpen)return '<p class="ok" style="margin-bottom:8px">已開放，等待受試者連線。</p><p>受試者要以 email 受邀，用自己的帳號打開這個成品。這個分頁要保持開啟，角色都在這裡執行，費用由你負擔。</p><button class="btn" id="examClose">關閉開放</button>';
  return '<p>把這個聊天室當作場景範本開放給受試者。每位受試者會得到一份新的聊天室複本。受試者看得到：場景與背景、他的稱呼與身分、在場角色的名字與公開對話。</p><button class="btn" id="examOpen"'+(S.isOwner&&store.db?'':' disabled title="需要以擁有者身分在 claude.ai 開啟"')+'>開放受試</button>';
}

/* candidate side */
async function maybeCandidate(){
  if(S.isOwner||!store.db)return false;
  let ex=null;try{const s=await withTimeout(store.db.doc('exam/current').get(),10000);ex=s.exists?s.data():null}catch(e){}
  if(!ex||!ex.open)return false;
  X.on=true;X.exam=ex;X.cid=store.uid;
  try{X.n=+localStorage.getItem('mrc_exam_n_'+X.cid)||0}catch(e){}
  document.body.classList.add('exam');$('#exam').hidden=false;
  store.db.doc('exam/current').onSnapshot(s=>{if(s.exists){X.exam=s.data();drawCand()}},()=>{});
  store.db.doc('sessions/'+X.cid).onSnapshot(s=>{
    const prev=X.session&&X.session.run;X.session=s.exists?s.data():null;
    const run=X.session&&X.session.run;
    if(run!==prev){if(X.unLog)X.unLog();X.unLog=null;X.log=[];X.logReady=false;X.pending=null;
      if(run)X.unLog=store.db.collection('sessions/'+X.cid+'/runs/'+run+'/log').orderBy('t').onSnapshot(q=>{
        X.log=q.docs.map(d=>d.data());X.logReady=!q.metadata.fromCache||X.log.length>0;
        if(X.pending&&X.log.some(m=>m.src===X.pending.n))X.pending=null;drawCand()},()=>{})}
    drawCand();
  },()=>{});
  X.room=await getRoomNs();
  if(X.room){X.room.presence({exam:{cid:X.cid,hello:true}}).catch(()=>{});X.room.onPeers(ch=>{X.hostOnline=ch.peers.some(p=>!p.isMe&&p.presence&&p.presence.examHost===true);drawCand()},()=>{X.room=null;drawCand()})}
  drawCand();return true;
}
function candCanSend(){const s=X.session;return !!(X.room&&s&&s.state==='open'&&s.run&&X.logReady&&!X.pending)}
function drawCand(){
  const s=X.session,ex=s||X.exam||{},left=s&&s.startedAt&&s.limitMin?Math.max(0,s.startedAt+s.limitMin*60000-Date.now()):null;
  const st=!X.room?'這個檢視無法使用即時連線，請用受邀的帳號登入 claude.ai 後開啟。':!s?(X.exam&&X.exam.open?'等待出題者接受連線…':'目前沒有開放的模擬。'):s.state==='ended'?'這場模擬已結束，謝謝參與。':!X.hostOnline?'出題者目前離線，你的訊息會在他回來後處理。':X.pending?'送出中…':'';
  $('#xh').innerHTML='<h1>'+esc(ex.title||'模擬對話')+'</h1>'+
    '<p class="me">你在這場對話中是「'+esc(ex.hostName||'主持人')+'」'+(ex.hostAs?'：'+esc(ex.hostAs):'')+'</p>'+(ex.topic?'<p>'+esc(ex.topic)+'</p>':'')+
    '<div class="roster">'+(ex.roster||[]).map(x=>'<span style="--c:'+color(x.color)+'"><i class="dot"></i>'+esc(x.name)+'</span>').join('')+'</div>'+
    '<div class="xst"><span id="xclock">'+(left!=null&&s.state==='open'?'剩 '+String(Math.floor(left/60000)).padStart(2,'0')+':'+String(Math.floor(left/1000)%60).padStart(2,'0')+'　':'')+'</span>'+esc(st)+'</div>';
  const el=$('#xchat'),atEnd=el.scrollHeight-el.scrollTop-el.clientHeight<80;
  const rows=X.log.map((m,i)=>{
    if(m.who==='sys')return '<div class="sys">'+esc(m.text)+'</div>';
    if(m.who==='you')return '<div class="msg me"><div><div class="who"><span>你</span><time>'+hhmm(m.t)+'</time></div><div class="tx">'+esc(m.text)+'</div></div></div>';
    const prev=X.log[i-1],cont=prev&&prev.who==='role'&&prev.name===m.name&&m.t-prev.t<60000;
    return '<div class="msg'+(cont?' cont':'')+'" style="--c:'+color(m.color)+'"><div class="av">'+esc(String(m.name||'?').slice(0,1))+'</div><div><div class="who"><b>'+esc(m.name)+'</b><time>'+hhmm(m.t)+'</time></div><div class="tx">'+esc(m.text)+'</div></div></div>';
  });
  if(X.pending)rows.push('<div class="msg me" style="opacity:.6"><div><div class="who"><span>你・送出中</span></div><div class="tx">'+esc(X.pending.text)+'</div></div></div>');
  el.innerHTML=rows.join('')||'<p class="sys">對話還沒開始。</p>';
  if(atEnd||!drawCand.done)el.scrollTop=el.scrollHeight;drawCand.done=true;
  const ok=candCanSend();$('#xsend').disabled=!ok;$('#xinp').disabled=!(X.room&&s&&s.state==='open');
}
async function candSend(){
  const t=$('#xinp').value.trim();if(!t||!candCanSend())return;
  X.n=Math.max(X.n,...X.log.map(m=>+m.src||0))+1;X.pending={n:X.n,text:t.slice(0,1000)};$('#xinp').value='';
  try{localStorage.setItem('mrc_exam_n_'+X.cid,String(X.n))}catch(e){}
  drawCand();
  try{await X.room.presence({exam:{cid:X.cid,run:X.session.run,say:{n:X.n,text:X.pending.text}}})}catch(e){X.pending=null;toast('送出失敗，請再試一次');drawCand()}
}
$('#xform').addEventListener('submit',e=>{e.preventDefault();candSend()});
$('#xinp').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();candSend()}});

/* ---------- events ---------- */""")

# the clock tick also drives the candidate's countdown
rep("  const el=$('#clock'),r=room();if(!el||!r)return;", "  if(X.on){const s=X.session;if(s&&s.startedAt&&s.limitMin&&s.state==='open')drawCand();return}\n  const el=$('#clock'),r=room();if(!el||!r)return;")

# ---- events ----
rep("    case 'repBtn':openRep();break;", """    case 'repBtn':openRep();break;
    case 'examOpen':{const r=room();if(r)openExam(r);break}
    case 'examClose':closeExam();break;""")

# ---- boot: owner check, candidate switch, resume hosting ----
rep("""  S.cur=(S.rooms.find(r=>r.id===last)||S.rooms[0]||{}).id||null;
  renderAll();""", """  S.cur=(S.rooms.find(r=>r.id===last)||S.rooms[0]||{}).id||null;
  try{S.isOwner=!!(store.user&&await store.user.isOwner())}catch(e){S.isOwner=false}
  if(await maybeCandidate())return;
  renderAll();
  if(S.isOwner&&store.db&&S.rooms.some(r=>r.examOpen||(r.exam&&r.status==='open'))){H.tpl=(S.rooms.find(r=>r.examOpen)||{}).id||null;startHosting()}""")

open(P, 'w', encoding='utf-8').write(src)
print('patched', len(src))
