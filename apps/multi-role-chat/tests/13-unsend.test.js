// Taking back a message (beta.18). Only messages a person wrote (the host's, the owner's, narration, what the owner
// said in a role's name, and the candidate's own) can be taken back. The panel then shows "收回了一則訊息"; roles that
// were shown the message before keep knowing it (privately), roles that were not never get it; the original stays with
// the owner. A retraction while the roles are thinking throws that round away. Also: how long since the last message.
const {load, checker, sleep} = require('../../../tests/lib/harness');
const {createBackend} = require('../../../tests/lib/platform');
const deploy = require('../../../deploy.json');

const nameOf = input => (input.match(/名字：(.+)/) || [])[1] || '?';

module.exports = async html => {
  const c = checker('unsend');
  {
    const roles = ['甲', '乙', '丙', '丁'].map((n, i) => ({id: 'r' + i, name: n, color: '#1673c9', tier: 'default', persona: '', skills: '', memory: '', style: '', aliases: []}));
    const old = Date.now() - 3 * 86400000;
    const room = {id: 'u', name: '收回', topic: '', roleIds: ['r0', 'r1', 'r2'], muted: [], status: 'open', maxTurns: 2, created: 1, quietSec: 0, messages: [{id: 'o1', t: old, who: 'r0', name: '甲', color: '#1673c9', text: '三天前的話'}]};
    let delay = 0;
    const t = load(html, {storage: {mrc_roles: JSON.stringify(roles), mrc_rooms: JSON.stringify([room]), mrc_cur: 'u'}, sample: async input => {
      if (delay) await sleep(delay);
      const n = nameOf(input);
      return JSON.stringify({addressedTo: '大家', finished: true, urgency: n === '乙' ? 6 : 0, messages: [n + ' 回應'], expectReply: '主持人', thought: ''});
    }});
    const {$, d, calls} = t;
    const idle = () => /等[^…]*發言/.test($('#stat').textContent) && !$('#stat').textContent.includes('對話進行中');
    const say = async (text, mode) => { if (mode) { $('#speakAs').value = mode; t.change($('#speakAs')) } $('#inp').value = text; t.submit($('#form')); await sleep(100); await t.waitFor(idle) };
    const unsend = async text => { const m = [...d.querySelectorAll('#chat .msg, #chat .sys')].find(x => x.textContent.includes(text)); t.click(m.querySelector('[data-unsend]')); await sleep(20); $('#dlgAsk').close('yes'); await sleep(100) };
    await t.waitFor(() => $('#rbar h2'));

    await say('OOPS-原文 我說錯了');
    c.check('隔很久再說話時，角色知道中間隔了多久', calls.some(x => x.input.includes('面板上最後一則和前一則之間隔了 3 天')));
    await unsend('OOPS-原文');
    c.check('收回後，畫面上只剩「收回了一則訊息」，原文收在「原文」裡給你看', !![...d.querySelectorAll('#chat .sys')].find(x => x.textContent.includes('你收回了一則訊息') && x.querySelector('details').textContent.includes('OOPS-原文')) && ![...d.querySelectorAll('#chat .msg')].some(x => x.textContent.includes('OOPS-原文')));
    // 丁 joins after the retraction: he never saw it
    const sel = $('#invSel'); sel.value = 'r3'; t.click($('#invBtn')); await sleep(50);
    const n0 = calls.length;
    await say('繼續討論');
    const after = calls.slice(n0);
    const by = n => after.find(x => nameOf(x.input) === n);
    c.check('之後每位角色在聊天室裡只看到「（收回了一則訊息）」', after.length >= 3 && after.every(x => x.input.includes('（收回了一則訊息）') && !x.input.split('【公共聊天面板】')[1].includes('OOPS-原文')));
    c.check('收回前看過的角色記得內容（放在他自己的私有區塊）', ['甲', '丙'].every(n => by(n) && by(n).input.includes('【被收回的訊息】') && by(n).input.includes('OOPS-原文')));
    c.check('收回後才進來的角色看不到內容', !!by('丁') && !by('丁').input.includes('OOPS-原文'));

    // taken back while the roles are thinking about it: that round is thrown away
    delay = 300;
    const n1 = calls.length;
    $('#speakAs').value = 'me'; t.change($('#speakAs'));
    $('#inp').value = 'WRONG-原文'; t.submit($('#form'));
    await sleep(120);
    await unsend('WRONG-原文');
    await t.waitFor(idle, 15000);
    delay = 0;
    const panel = x => x.input.split('【公共聊天面板】')[1] || '';
    const stale = calls.slice(n1).filter(x => panel(x).includes('WRONG-原文')), fresh = calls.slice(n1).filter(x => !panel(x).includes('WRONG-原文'));
    c.check('角色正在想的時候被收回，這一輪作廢，重新以收回後的面板判斷', stale.length >= 1 && fresh.length >= 3 && ![...d.querySelectorAll('#chat .msg:not(.me)')].some(x => x.textContent.includes('WRONG')), {stale: stale.length, fresh: fresh.length});

    await say('PUP-原文', 'role:r0');
    await unsend('PUP-原文');
    const n2 = calls.length;
    await say('好', 'me');
    const ja = calls.slice(n2).find(x => nameOf(x.input) === '甲'), yi = calls.slice(n2).find(x => nameOf(x.input) === '乙');
    c.check('代替角色說的話也能收回：別人看到「[甲] （收回了一則訊息）」，甲看到是自己收回的', !!yi && yi.input.includes('[甲] （收回了一則訊息）') && (!ja || ja.input.includes('[甲（你）] （收回了一則訊息）')));
    c.check('角色自己說的話沒有收回按鈕', ![...d.querySelectorAll('#chat .msg:not(.me)')].some(x => !x.querySelector('.pup') && x.querySelector('[data-unsend]')));
    c.check('沒有執行期錯誤（一般聊天室）', !t.errors.length, t.errors);
    t.close();
  }

  // ---- the candidate takes back his own message
  {
    const backend = createBackend({rules: deploy.apps['multi-role-chat'].capabilities.db.rules});
    backend.names = {u_cand: '王小明'};
    const owner = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async input => JSON.stringify({addressedTo: '應徵者', finished: true, urgency: 5, messages: [nameOf(input) + ' 回應'], expectReply: '應徵者', thought: ''})});
    const O = owner.$, od = owner.d;
    await owner.waitFor(() => O('#store').textContent.includes('已同步'));
    await sleep(200);
    owner.click(O('#demo'));
    owner.click(O('#editRoom')); O('#rmQuiet').value = '0'; O('#rmHostName').value = '應徵者'; owner.click(O('#roomCreate'));
    owner.click(O('#examOpen'));
    await owner.waitFor(() => backend.docs.get('exam/current')?.open === true);
    const cand = load(html, {backend, who: {uid: 'u_cand', level: 'view'}, sample: async () => '{}'});
    await owner.waitFor(() => od.querySelector('[data-asgn="cand"][data-cid="u_cand"]'), 9000);
    owner.click(od.querySelector('[data-asgn="cand"][data-cid="u_cand"]'));
    await cand.waitFor(() => !cand.$('#xsend').disabled, 8000);
    cand.$('#xinp').value = 'CAND-原文 我其實沒做過'; cand.submit(cand.$('#xform'));
    await cand.waitFor(() => cand.$('#xchat').textContent.includes('回應'), 30000);
    const btn = cand.d.querySelector('#xchat [data-xunsend]');
    c.check('受試者自己的訊息有收回按鈕', !!btn);
    cand.click(btn); await sleep(30); cand.$('#dlgAsk').close('yes');
    await cand.waitFor(() => cand.$('#xchat').textContent.includes('你收回了一則訊息'), 8000);
    c.check('受試者收回後，他的畫面顯示「你收回了一則訊息」', cand.$('#xchat').textContent.includes('你收回了一則訊息') && !cand.$('#xchat').textContent.includes('CAND-原文'));
    c.check('受試者讀得到的資料裡已經沒有原文', !backend.readableBy({uid: 'u_cand', level: 'view'}).some(([, v]) => JSON.stringify(v).includes('CAND-原文')));
    c.check('出題者這邊保留原文，並標示受試者收回了', !![...od.querySelectorAll('#chat .sys')].find(x => x.textContent.includes('收回了一則訊息') && x.textContent.includes('CAND-原文')));
    c.check('沒有執行期錯誤（受試）', ![owner, cand].some(x => x.errors.length), [owner, cand].flatMap(x => x.errors));
  }
  return c.done();
};
