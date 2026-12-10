// Examinee mode, played on two (then three) "accounts" against one shared fake platform.
// The owner prepares a scene full of private material and opens it; a view-level guest joins as the candidate.
// Core guarantee: nothing private ever becomes readable by the candidate — not in any database document
// the candidate's rules allow, and not on the candidate's screen — and the candidate never calls Claude.
const {load, checker, sleep} = require('../../../tests/lib/harness');
const {createBackend} = require('../../../tests/lib/platform');
const deploy = require('../../../deploy.json');

module.exports = async html => {
  const c = checker('examinee');
  const rules = deploy.apps['multi-role-chat'].capabilities.db.rules;
  const backend = createBackend({rules});
  backend.names = {u_cand: '王小明'};

  const owner = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1] || '?';
    return JSON.stringify({thought: 'SECRET-THOUGHT 我覺得這位應徵者還要再觀察 ' + name, urgency: 5, messages: [name + ' 的公開回應']});
  }});
  const O = owner.$;
  await owner.waitFor(() => O('#store').textContent.includes('已同步'));
  await sleep(300);
  owner.click(O('#demo'));
  // give every role a private persona typed by the owner (the demo texts ship in the page source, so they are not secrets)
  owner.click(O('#openRoles'));
  for (const b of [...owner.d.querySelectorAll('#rlist [data-rid]')].map(x => x.dataset.rid)) {
    owner.click(owner.d.querySelector('#rlist [data-rid="' + b + '"]'));
    O('#rf_persona').value = 'SECRET-PERSONA ' + O('#rfName').value + ' 的私人背景';
    owner.click(O('#roleSave'));
  }
  O('#dlgRoles').close();
  owner.click(O('#editRoom'));
  O('#rmHostName').value = '應徵者';
  owner.click(O('#docAdd'));
  owner.d.querySelector('[data-dk="title"]').value = '履歷';
  owner.d.querySelector('[data-dk="text"]').value = 'SECRET-DOC 王小明的履歷內容';
  [...owner.d.querySelectorAll('[data-brief]')][1].value = 'SECRET-BRIEF 只有美玲知道的交代';
  O('#rmGoal').value = 'SECRET-GOAL 確認他能不能扛住壓力';
  owner.click(O('#roomCreate'));
  c.check('出題者看得到「開放受試」', !!O('#examOpen') && !O('#examOpen').disabled);
  owner.click(O('#examOpen'));
  await owner.waitFor(() => backend.docs.get('exam/current')?.open === true);
  c.check('開放後寫出 exam/current', backend.docs.get('exam/current')?.open === true);

  const cand = load(html, {backend, who: {uid: 'u_cand', level: 'view'}, sample: async () => '{}'});
  const C = cand.$;
  await cand.waitFor(() => cand.d.body.classList.contains('exam'));
  c.check('受試者進入受試畫面', cand.d.body.classList.contains('exam') && !C('#exam').hidden);
  await cand.waitFor(() => !C('#xsend').disabled, 8000);
  c.check('出題者接受連線後受試者可以發言', !C('#xsend').disabled);
  c.check('受試者看到自己的身分', C('#xh').textContent.includes('你在這場對話中是「應徵者」'));
  c.check('受試者看到在場角色的名字', ['阿哲', '美玲', 'Kevin', '雅婷'].every(n => C('.roster').textContent.includes(n)));

  C('#xinp').value = '大家好，我叫王小明，應徵後端工程師';
  cand.submit(C('#xform'));
  await owner.waitFor(() => O('#stat').textContent.includes('等主持人發言') && owner.calls.length > 0, 20000);
  await cand.waitFor(() => cand.d.querySelectorAll('#xchat .msg:not(.me)').length > 0, 5000);
  await sleep(300);

  const rolePrompts = owner.calls.map(x => x.input).filter(p => p.includes('【你的私有設定】'));
  c.check('角色在出題者端被呼叫', rolePrompts.length > 0);
  c.check('受試者的話以場景稱呼送給角色', rolePrompts.some(p => p.includes('[應徵者] 大家好，我叫王小明')));
  c.check('受試者端從未呼叫 Claude', cand.calls.length === 0, cand.calls.length);
  c.check('受試者看到角色的公開回應', cand.d.querySelector('#xchat').textContent.includes('的公開回應'));
  c.check('受試者自己的訊息顯示為「你」', [...cand.d.querySelectorAll('#xchat .msg.me .who span')].some(s => s.textContent === '你'));
  c.check('出題者端的聊天室綁定受試者並關閉輸入框', O('#inp').disabled && O('#side').textContent.includes('王小明'));
  c.check('出題者看得到內心獨白', owner.d.querySelectorAll('.th').length > 0);

  // Nothing private may be readable by the candidate, in any document or on screen.
  const ownerRoles = [...backend.docs.entries()].filter(([p]) => p.startsWith('data/users/u_owner/lists/roles/')).map(([, v]) => v);
  const secrets = ['SECRET-PERSONA', 'SECRET-DOC', 'SECRET-BRIEF', 'SECRET-GOAL', 'SECRET-THOUGHT'];
  c.check('測試確實準備了私有內容', ownerRoles.length === 4 && ownerRoles.every(r => r.persona.startsWith('SECRET-PERSONA')));
  c.check('私有內容確實送進了角色的提示', rolePrompts.some(p => p.includes('SECRET-PERSONA')) && rolePrompts.some(p => p.includes('SECRET-BRIEF')) && rolePrompts.some(p => p.includes('SECRET-DOC')));
  const readable = backend.readableBy({uid: 'u_cand', level: 'view'});
  const leakedDocs = readable.filter(([, v]) => secrets.some(s => JSON.stringify(v).includes(s))).map(([p]) => p);
  c.check('受試者讀得到的所有文件都不含私有內容', leakedDocs.length === 0, leakedDocs);
  c.check('受試者讀不到出題者的私有空間', !readable.some(([p]) => p.startsWith('data/users/u_owner')));
  const visible = el => [...el.childNodes].map(n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName) ? visible(n) : '').join(' ');
  const screen = visible(cand.d.body);
  c.check('受試者畫面不含私有內容', !secrets.some(s => screen.includes(s)), secrets.filter(s => screen.includes(s)));
  c.check('出題者端的控制訊息不會出現在受試者畫面', !screen.includes('自動續聊'));

  const c2 = load(html, {backend, who: {uid: 'u_c2', level: 'view'}, sample: async () => '{}'});
  await c2.waitFor(() => c2.d.body.classList.contains('exam'));
  await sleep(800);
  c.check('第二位受試者在進行中時只能等候', c2.$('#xsend').disabled && c2.$('#xh').textContent.includes('等待出題者接受連線'));
  c.check('受試者無法寫入共享資料', await backend.dbFor({uid: 'u_cand', level: 'view'}).doc('exam/current').set({open: false}).then(() => false, () => true));

  owner.click(O('#endBtn'));
  await sleep(20);
  O('#dlgAsk').close('yes');
  await cand.waitFor(() => C('#xh').textContent.includes('已結束'), 5000);
  c.check('出題者散會後受試者看到已結束', C('#xh').textContent.includes('已結束'));
  c.check('散會後受試者不能再送出', C('#xsend').disabled && C('#xinp').disabled);
  c.check('沒有執行期錯誤', !owner.errors.length && !cand.errors.length, [...owner.errors, ...cand.errors]);
  return c.done();
};
