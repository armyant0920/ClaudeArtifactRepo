// Examinee mode with the lobby (beta.4), played on four "accounts" against one shared fake platform:
// the owner, a candidate, an observer who represents one role (阿哲), and a second candidate who must wait.
// Guarantees under test:
//   - the candidate can read nothing private, in any document the rules allow or on screen, and never calls Claude;
//   - the observer reads only the private material of the role he represents, never other roles';
//   - a whisper reaches only the represented role's prompt and is never readable by the candidate;
//   - a second device whose log loads slowly can still send, and nothing it sends is dropped (beta.9);
//   - a document the owner takes away from the observer's role mid-session is removed from the observer's view (beta.9);
//   - the owner can speak from his own seat, as narration, or in a role's name (beta.10);
//   - only one of the owner's tabs hosts, so a candidate message is answered once (beta.10);
//   - several sessions can run at once, and a message in one does not pull the owner's view away from another (beta.10).
const {load, checker, sleep} = require('../../../tests/lib/harness');
const {createBackend} = require('../../../tests/lib/platform');
const deploy = require('../../../deploy.json');

module.exports = async html => {
  const c = checker('examinee');
  const rules = deploy.apps['multi-role-chat'].capabilities.db.rules;
  const backend = createBackend({rules});
  backend.names = {u_cand: '王小明', u_obs: '觀察員小林', u_c2: '第二位'};
  const visible = el => [...el.childNodes].map(n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName) ? visible(n) : '').join(' ');

  const owner = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1] || '?';
    return JSON.stringify({addressedTo: '大家', finished: true, thought: 'SECRET-THOUGHT-' + name, yieldTo: '', urgency: 5, messages: [name + ' 的公開回應'], expectReply: '應徵者'});
  }});
  const O = owner.$, od = owner.d;
  const idle = () => /等[^…]*發言/.test(O('#stat').textContent) && !O('#stat').textContent.includes('對話進行中');
  await owner.waitFor(() => O('#store').textContent.includes('已同步'));
  await sleep(300);
  owner.click(O('#demo'));

  // every role gets an owner-typed private persona (the demo texts ship in the page source, so they are not secrets)
  owner.click(O('#openRoles'));
  for (const id of [...od.querySelectorAll('#rlist [data-rid]')].map(x => x.dataset.rid)) {
    owner.click(od.querySelector('#rlist [data-rid="' + id + '"]'));
    O('#rf_persona').value = 'SECRET-PERSONA-' + O('#rfName').value;
    owner.click(O('#roleSave'));
  }
  O('#dlgRoles').close();
  const roleId = name => [...od.querySelectorAll('#side .pc')].find(p => p.querySelector('.nm').textContent === name).dataset.id;
  const zhe = roleId('阿哲');

  owner.click(O('#editRoom'));
  O('#rmHostName').value = '應徵者';
  O('#rmQuiet').value = '0';                                   // no typing pause, to keep the test short
  owner.click(O('#docAdd'));
  od.querySelector('[data-dk="title"]').value = '面試官筆記';
  od.querySelector('[data-dk="text"]').value = 'SECRET-DOC 只給美玲的資料';
  const all0 = od.querySelector('[data-dall]'); all0.checked = false; owner.change(all0);
  [...od.querySelectorAll('[data-dvis="0"]')].find(b => b.parentNode.textContent.includes('美玲')).checked = true;
  owner.click(O('#docAdd'));
  od.querySelector('[data-di="1"][data-dk="title"]').value = '阿哲也看得到的資料';
  od.querySelector('[data-di="1"][data-dk="text"]').value = 'SECRET-ZDOC 先給所有人，之後收回';
  const briefs = [...od.querySelectorAll('[data-brief]')];
  briefs[0].value = 'SECRET-BRIEF-ZHE 阿哲的交代';
  briefs[1].value = 'SECRET-BRIEF-MEI 只有美玲知道的交代';
  O('#rmGoal').value = 'SECRET-GOAL 確認他能不能扛住壓力';
  owner.click(O('#roomCreate'));
  owner.click(O('#examOpen'));
  await owner.waitFor(() => backend.docs.get('exam/current')?.open === true);
  c.check('開放後寫出 exam/current', backend.docs.get('exam/current')?.open === true);

  const obs = load(html, {backend, who: {uid: 'u_obs', level: 'view'}, sample: async () => '{}'});
  const cand = load(html, {backend, who: {uid: 'u_cand', level: 'view'}, sample: async () => '{}'});
  const C = cand.$, B = obs.$;
  await cand.waitFor(() => cand.d.body.classList.contains('exam'));
  await owner.waitFor(() => od.querySelector('[data-asgn="cand"][data-cid="u_cand"]') && od.querySelector('[data-asgn="obs"][data-cid="u_obs"]'), 8000);
  c.check('受試者與觀察員先進大廳等候指派', !!od.querySelector('[data-asgn="cand"][data-cid="u_cand"]') && C('#xsend').disabled);
  c.check('大廳裡顯示受邀者名字', O('#side').textContent.includes('王小明') && O('#side').textContent.includes('觀察員小林'));

  od.querySelector('[data-obsrole="u_obs"]').value = zhe;
  owner.click(od.querySelector('[data-asgn="obs"][data-cid="u_obs"]'));
  await sleep(300);
  owner.click(od.querySelector('[data-asgn="cand"][data-cid="u_cand"]'));
  await cand.waitFor(() => !C('#xsend').disabled, 8000);
  c.check('指派後受試者可以發言', !C('#xsend').disabled);
  c.check('受試者看到自己的身分與角色名字', C('#xh').textContent.includes('你在這場對話中是「應徵者」') && ['阿哲', '美玲', 'Kevin', '雅婷'].every(n => C('.roster').textContent.includes(n)));
  await obs.waitFor(() => B('#xh').textContent.includes('代表角色「阿哲」'), 8000);
  c.check('觀察員看到自己代表的角色', B('#xh').textContent.includes('代表角色「阿哲」'));

  C('#xinp').value = '大家好，我叫王小明，應徵後端工程師';
  cand.submit(C('#xform'));
  await owner.waitFor(() => owner.calls.length > 0 && idle(), 30000);
  await cand.waitFor(() => cand.d.querySelectorAll('#xchat .msg:not(.me)').length > 0, 5000);

  // a whisper from the observer to 阿哲, then a second message so 阿哲 is asked again
  B('#xonce').value = 'once';
  B('#xinp').value = 'SECRET-WHISPER 問他壓測怎麼做';
  obs.submit(B('#xform'));
  await owner.waitFor(() => [...od.querySelectorAll('.sys')].some(x => x.textContent.includes('耳語')), 8000);
  c.check('出題者收到觀察員的耳語', [...od.querySelectorAll('.sys')].some(x => x.textContent.includes('耳語')));
  const before = owner.calls.length;
  C('#xinp').value = '我有做過壓力測試';
  cand.submit(C('#xform'));
  await owner.waitFor(() => owner.calls.length > before && idle(), 30000);
  await cand.waitFor(() => cand.d.querySelectorAll('#xchat .msg.me').length >= 2, 5000);
  await sleep(500);

  const rolePrompts = owner.calls.map(x => x.input).filter(p => p.includes('【你的私有設定】'));
  const of = n => rolePrompts.filter(p => p.includes('名字：' + n));
  c.check('角色在出題者端被呼叫，受試者的話以場景稱呼送出', rolePrompts.some(p => p.includes('[應徵者] 大家好，我叫王小明')));
  c.check('受試者與觀察員端從未呼叫 Claude', cand.calls.length === 0 && obs.calls.length === 0);
  c.check('受試者看到角色的公開回應', cand.d.querySelector('#xchat').textContent.includes('的公開回應'));
  c.check('出題者端的受試聊天室可以用自己的稱呼發言並顯示受試者', !O('#inp').disabled && O('#speakAs').value === 'owner' && O('#side').textContent.includes('王小明'));
  c.check('耳語進了阿哲的下一次提示', of('阿哲').some(p => p.includes('SECRET-WHISPER')));
  c.check('耳語沒有進其他角色的提示', !rolePrompts.filter(p => !p.includes('名字：阿哲')).some(p => p.includes('SECRET-WHISPER')));
  // the owner speaks in the candidate's room: from his own seat, as narration, and in a role's name
  const sendAs = async (mode, text) => { O('#speakAs').value = mode; owner.change(O('#speakAs')); O('#inp').value = text; owner.submit(O('#form')); await sleep(100); await owner.waitFor(idle, 30000) };
  let n0 = owner.calls.length;
  await sendAs('owner', '我是今天另一位面試官');
  await cand.waitFor(() => C('#xchat').textContent.includes('我是今天另一位面試官'), 5000);
  c.check('出題者以自己的稱呼發言，受試者看到的是另一位參與者', [...cand.d.querySelectorAll('#xchat .msg:not(.me)')].some(x => x.textContent.includes('我是今天另一位面試官') && x.textContent.includes('主持人')));
  c.check('角色看到出題者的發言，也知道他是真人', owner.calls.slice(n0).some(x => x.input.includes('[主持人] 我是今天另一位面試官') && x.input.includes('主持人（真人）')));
  n0 = owner.calls.length;
  await sendAs('narr', '（十分鐘後，會議室的電話響了）');
  await cand.waitFor(() => C('#xchat').textContent.includes('會議室的電話響了'), 5000);
  c.check('旁白公開給受試者，角色看到的是旁白', C('#xchat').textContent.includes('會議室的電話響了') && owner.calls.slice(n0).some(x => x.input.includes('[旁白] （十分鐘後')));
  n0 = owner.calls.length;
  await sendAs('role:' + zhe, '這題我想換個問法');
  await cand.waitFor(() => C('#xchat').textContent.includes('這題我想換個問法'), 5000);
  const zheMsg = [...cand.d.querySelectorAll('#xchat .msg')].find(x => x.textContent.includes('這題我想換個問法'));
  c.check('代替角色發言：受試者看到是那個角色說的，看不出有人代打', !!zheMsg && zheMsg.textContent.includes('阿哲') && !visible(cand.d.body).includes('代為'));
  c.check('代替角色發言：出題者畫面標示是代為發言', [...od.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('這題我想換個問法') && x.textContent.includes('你代為發言')));
  c.check('代替角色發言：其他角色看到的是阿哲說的', owner.calls.slice(n0).some(x => !x.input.includes('名字：阿哲') && x.input.includes('[阿哲] 這題我想換個問法')));
  c.check('私有內容確實送進了角色的提示', of('美玲').some(p => p.includes('SECRET-DOC')) && of('美玲').some(p => p.includes('SECRET-BRIEF-MEI')) && of('阿哲').some(p => p.includes('SECRET-BRIEF-ZHE')));

  // every SECRET-* token readable by an account must be one that account is allowed to see
  const leaks = (who, allowed) => backend.readableBy(who).filter(([, v]) =>
    (JSON.stringify(v).match(/SECRET-[A-Z]+(-[^\s"\\]+)?/g) || []).some(tok => !allowed.some(a => tok.startsWith(a)))).map(([p]) => p);
  const ALL = ['SECRET-PERSONA', 'SECRET-DOC', 'SECRET-BRIEF', 'SECRET-GOAL', 'SECRET-THOUGHT', 'SECRET-WHISPER'];
  const candLeaks = leaks({uid: 'u_cand', level: 'view'}, []);
  c.check('受試者讀得到的所有文件都不含私有內容', candLeaks.length === 0, candLeaks);
  const candScreen = visible(cand.d.body);
  c.check('受試者畫面不含私有內容', !ALL.some(k => candScreen.includes(k)), ALL.filter(k => candScreen.includes(k)));
  c.check('受試者讀不到出題者的私有空間', !backend.readableBy({uid: 'u_cand', level: 'view'}).some(([p]) => p.startsWith('data/users/u_owner')));

  const obsRead = () => backend.readableBy({uid: 'u_obs', level: 'view'}).map(([, v]) => JSON.stringify(v)).join('\n');
  c.check('觀察員看得到開放給他角色的資料', obsRead().includes('SECRET-ZDOC'));
  // the owner takes that document away from everyone but 美玲 while the session runs
  owner.click(O('#editRoom'));
  const zi = [...od.querySelectorAll('[data-dk="title"]')].find(x => x.value === '阿哲也看得到的資料').dataset.di;
  const zall = od.querySelector('[data-dall="' + zi + '"]'); zall.checked = false; owner.change(zall);
  [...od.querySelectorAll('[data-dvis="' + zi + '"]')].find(b => b.parentNode.textContent.includes('美玲')).checked = true;
  owner.click(O('#roomCreate'));
  await owner.waitFor(() => !obsRead().includes('SECRET-ZDOC'), 5000);
  c.check('資料收回後，觀察員就讀不到了', !obsRead().includes('SECRET-ZDOC'));
  await obs.waitFor(() => !visible(obs.d.body).includes('SECRET-ZDOC'), 5000);
  c.check('觀察員畫面也不再顯示收回的資料', !visible(obs.d.body).includes('SECRET-ZDOC'));

  const obsLeaks = leaks({uid: 'u_obs', level: 'view'}, ['SECRET-PERSONA-阿哲', 'SECRET-BRIEF-ZHE', 'SECRET-THOUGHT-阿哲', 'SECRET-WHISPER']);
  c.check('觀察員只讀得到自己代表角色的私人內容', obsLeaks.length === 0, obsLeaks);
  const obsText = backend.readableBy({uid: 'u_obs', level: 'view'}).map(([, v]) => JSON.stringify(v)).join('\n');
  c.check('觀察員確實拿到代表角色的人設、交代與 OS', obsText.includes('SECRET-PERSONA-阿哲') && obsText.includes('SECRET-BRIEF-ZHE') && obsText.includes('SECRET-THOUGHT-阿哲'));
  const obsScreen = visible(obs.d.body);
  c.check('觀察員畫面沒有別的角色的私人內容', !['SECRET-PERSONA-美玲', 'SECRET-BRIEF-MEI', 'SECRET-DOC', 'SECRET-GOAL', 'SECRET-THOUGHT-美玲'].some(k => obsScreen.includes(k)));

  // A second device of the same candidate, whose conversation log loads slowly: it may send once the 4-second
  // fallback lets it, and its message must reach the owner even though its counter restarted at 1.
  backend.snapDelay = (p, who) => who.slow && /\/(log|priv)$/.test(p) ? 7000 : 0;
  const dev2 = load(html, {backend, who: {uid: 'u_cand', level: 'view', slow: true}, sample: async () => '{}'});
  await dev2.waitFor(() => dev2.d.body.classList.contains('exam') && !dev2.$('#xsend').disabled, 9000);
  c.check('紀錄還沒載入時，新裝置在逾時放行後可以送出', !dev2.$('#xsend').disabled && !dev2.d.querySelector('#xchat .msg'));
  dev2.$('#xinp').value = '第二台裝置的訊息';
  dev2.submit(dev2.$('#xform'));
  await owner.waitFor(() => [...od.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('第二台裝置的訊息')), 8000);
  c.check('新裝置在紀錄載入前送出的訊息沒有被出題者丟掉', [...od.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('第二台裝置的訊息')));
  await dev2.waitFor(() => dev2.$('#xchat').textContent.includes('第二台裝置的訊息') && !dev2.$('#xchat').textContent.includes('送出中'), 12000);
  c.check('紀錄載入後，新裝置的訊息顯示為已送出', !dev2.$('#xchat').textContent.includes('送出中') && dev2.d.querySelectorAll('#xchat .msg.me').length >= 3);
  // the same for a second device of the observer: its whisper counter restarts at 1 too
  const obs2 = load(html, {backend, who: {uid: 'u_obs', level: 'view', slow: true}, sample: async () => '{}'});
  await obs2.waitFor(() => obs2.$('#xh').textContent.includes('代表角色「阿哲」') && !obs2.$('#xsend').disabled, 8000);
  obs2.$('#xinp').value = 'SECRET-WHISPER2 第二台裝置的耳語';
  obs2.submit(obs2.$('#xform'));
  await owner.waitFor(() => [...od.querySelectorAll('.sys')].some(x => x.textContent.includes('第二台裝置的耳語')), 8000);
  c.check('觀察員新裝置的耳語沒有被丟掉', [...od.querySelectorAll('.sys')].some(x => x.textContent.includes('第二台裝置的耳語')));
  c.check('新裝置的耳語沒有蓋掉先前的耳語紀錄', Object.values(Object.fromEntries(backend.readableBy({uid: 'u_obs', level: 'view'}))).filter(v => v && v.type === 'whisper').length >= 2);
  c.check('代替角色發言：阿哲之後把這句當成自己說過的話', owner.calls.some(x => x.input.includes('名字：阿哲') && x.input.includes('[阿哲（你）] 這題我想換個問法')));
  backend.snapDelay = null;
  await owner.waitFor(() => idle(), 30000);
  // presence is no authority: another account claiming the candidate's id in its presence must not speak for him
  const spoof = backend.roomFor({uid: 'u_c2', level: 'view'});
  await spoof.presence({exam: {cid: 'u_cand', run: backend.docs.get('sessions/u_cand').run, say: [{n: 99, k: 'spoofkey1', text: '冒名的訊息'}]}});
  await sleep(600);
  c.check('冒用受試者 ID 的訊息被忽略', ![...od.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('冒名的訊息')));
  await spoof.presence({exam: null});

  // a second owner tab: only one tab may host, or every candidate message would be answered twice
  const owner2 = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async () => JSON.stringify({urgency: 9, messages: ['第二個分頁的角色'], expectReply: '應徵者'})});
  await owner2.waitFor(() => owner2.$('#xbar') && owner2.$('#xbar').textContent.includes('另一個分頁正在主持'), 9000);
  c.check('第二個出題者分頁知道另一個分頁正在主持', owner2.$('#xbar').textContent.includes('另一個分頁正在主持'));
  const n1 = owner.calls.length;
  C('#xinp').value = '兩個分頁時的發言'; cand.submit(C('#xform'));
  await owner.waitFor(() => owner.calls.length > n1 && idle(), 30000);
  await sleep(800);
  c.check('兩個出題者分頁時，受試者的訊息只被處理一次', owner2.calls.length === 0 && [...od.querySelectorAll('#chat .msg')].filter(x => x.textContent.includes('兩個分頁時的發言')).length === 1 && !C('#xchat').textContent.includes('第二個分頁的角色'));

  const c2 = load(html, {backend, who: {uid: 'u_c2', level: 'view'}, sample: async () => '{}'});
  await c2.waitFor(() => c2.d.body.classList.contains('exam'));
  await sleep(800);
  c.check('進行中時第二位受邀者停在大廳', c2.$('#xsend').disabled && c2.$('#xh').textContent.includes('大廳'));
  c.check('受試者無法寫入共享資料', await backend.dbFor({uid: 'u_cand', level: 'view'}).doc('exam/current').set({open: false}).then(() => false, () => true));

  // raise the limit to two sessions and start the second candidate while the first is still on
  owner.click([...od.querySelectorAll('#xbar [data-goroom]')].find(b => b.textContent.includes('範本')));
  O('#maxLive').value = '2'; owner.change(O('#maxLive'));
  await owner.waitFor(() => od.querySelector('[data-asgn="cand"][data-cid="u_c2"]:not([disabled])'), 5000);
  owner.click(od.querySelector('[data-asgn="cand"][data-cid="u_c2"]'));
  await c2.waitFor(() => !c2.$('#xsend').disabled, 8000);
  c.check('上限調成 2 之後，第二位受試者可以同時開始', !c2.$('#xsend').disabled && O('#xbar').textContent.includes('進行中 2/2'));
  const k0 = cand.d.querySelectorAll('#xchat .msg:not(.me)').length;
  C('#xinp').value = '我在第一場繼續說'; cand.submit(C('#xform'));
  await cand.waitFor(() => cand.d.querySelectorAll('#xchat .msg:not(.me)').length > k0, 30000);
  c.check('別的場次有人發言時，出題者的畫面不會被切走', O('#side').textContent.includes('受試者：第二位'));
  c.check('別的場次的角色照樣回應', cand.d.querySelectorAll('#xchat .msg:not(.me)').length > k0);
  c.check('狀態列標示別的場次有新訊息', !!O('#xbar .ub'));
  c2.$('#xinp').value = '我是第二位'; c2.submit(c2.$('#xform'));
  await c2.waitFor(() => c2.d.querySelectorAll('#xchat .msg:not(.me)').length > 0, 30000);
  c.check('兩場同時進行，第二場的角色也會回應', c2.d.querySelectorAll('#xchat .msg:not(.me)').length > 0);
  await owner.waitFor(idle, 30000);

  owner.click([...od.querySelectorAll('#xbar [data-goroom]')].find(b => b.textContent.includes('王小明')));
  c.check('從狀態列切回第一場，新訊息標記消失', O('#side').textContent.includes('受試者：王小明') && !O('#xbar .ub'));
  owner.click(O('#endBtn'));
  await sleep(20);
  O('#dlgAsk').close('yes');
  await cand.waitFor(() => C('#xh').textContent.includes('已結束'), 5000);
  c.check('結束第一場後受試者看到已結束、不能再送出', C('#xh').textContent.includes('已結束') && C('#xsend').disabled && C('#xinp').disabled);
  c.check('結束第一場不影響第二場', !c2.$('#xsend').disabled);
  // the observer followed the newest session that has his role; end that one too
  owner.click([...od.querySelectorAll('#xbar [data-goroom]')].find(b => b.textContent.includes('第二位')));
  owner.click(O('#endBtn'));
  await sleep(20);
  O('#dlgAsk').close('yes');
  await obs.waitFor(() => B('#xh').textContent.includes('已結束'), 5000);
  c.check('觀察員跟著最新一場，那一場結束後看到已結束', B('#xh').textContent.includes('已結束') && c2.$('#xsend').disabled);
  const all = [owner, owner2, cand, obs, c2, dev2, obs2];
  c.check('沒有執行期錯誤', !all.some(t => t.errors.length), all.flatMap(t => t.errors));
  return c.done();
};
