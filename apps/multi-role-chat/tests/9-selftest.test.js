// Self-test (beta.12): the owner, with no second account, turns one of his own tabs into the candidate view while
// another tab hosts. Only the owner can: the hosting tab accepts it only from a peer the platform marks as the same
// account, and derives the session id itself. A claim of that id from anyone else is ignored.
const {load, checker, sleep} = require('../../../tests/lib/harness');
const {createBackend} = require('../../../tests/lib/platform');
const deploy = require('../../../deploy.json');

module.exports = async html => {
  const c = checker('selftest');
  const backend = createBackend({rules: deploy.apps['multi-role-chat'].capabilities.db.rules});
  backend.names = {u_c2: '別人'};
  const host = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1] || '?';
    return JSON.stringify({addressedTo: '大家', finished: true, thought: '', urgency: 5, messages: [name + ' 回應自我測試'], expectReply: '主持人'});
  }});
  const H = host.$, hd = host.d;
  await host.waitFor(() => H('#store').textContent.includes('已同步'));
  await sleep(200);
  host.click(H('#demo'));
  host.click(H('#editRoom')); H('#rmQuiet').value = '0'; host.click(H('#roomCreate'));
  host.click(H('#examOpen'));
  await host.waitFor(() => backend.docs.get('exam/current')?.open === true);

  // a second tab of the same owner: it waits, sees the first tab hosting, then switches itself to the candidate view
  const me = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async () => { throw new Error('the self-test tab must not call Claude') }});
  await me.waitFor(() => me.$('#selfTest'), 8000);
  c.check('擁有者的分頁有自我測試按鈕', !!me.$('#selfTest'));
  me.click(me.$('#selfTest'));
  await sleep(50);
  me.$('#dlgAsk').close('yes');
  await me.waitFor(() => me.d.body.classList.contains('exam'), 5000);
  c.check('按下後這個分頁變成受試者畫面，並標示自我測試', me.d.body.classList.contains('exam') && me.$('#xh').textContent.includes('自我測試中'));
  await host.waitFor(() => hd.querySelector('[data-asgn="cand"][data-cid="self-u_owner"]'), 8000);
  c.check('主持分頁的大廳出現「你自己（自我測試）」', !!hd.querySelector('[data-asgn="cand"][data-cid="self-u_owner"]') && H('#side').textContent.includes('你自己（自我測試）'));

  // connection diagnostics (beta.20): both screens list every connection the platform reports, with no names
  await host.waitFor(() => (H('#side .pdiag summary') || {}).textContent?.includes('看得到 2 個'), 5000);
  const hdiag = H('#side .pdiag'), mdiag = me.$('.pdiag');
  c.check('主持分頁的連線診斷列出兩個連線：這個分頁（主持宣告）與同帳號的受邀者訊號',
    !!hdiag && /這個分頁・同帳號.*主持宣告/.test(hdiag.textContent) && /同帳號・viewer・身分已驗證・受邀者訊號/.test(hdiag.textContent));
  c.check('受邀者畫面也有連線診斷，看得到主持中的分頁', !!mdiag && /主持中/.test(mdiag.textContent) && mdiag.textContent.includes('1.1.0-beta'));
  c.check('連線診斷不顯示名字或帳號 ID', !/u_owner/.test(hdiag.textContent + mdiag.textContent));

  // someone else claims the self-test id: once with a platform-vouched id, once without one
  const other = backend.roomFor({uid: 'u_c2', level: 'view'});
  await other.presence({exam: {cid: 'self-u_owner', self: true, hello: true}});
  const anon = backend.roomFor({uid: 'u_x', level: 'view', anon: true});
  await anon.presence({exam: {cid: 'self-u_owner', self: true, hello: true}});
  await sleep(600);
  c.check('別的帳號自稱自我測試或冒用該身分，都不會出現在大廳', hd.querySelectorAll('[data-asgn="cand"]').length === 1);

  host.click(hd.querySelector('[data-asgn="cand"][data-cid="self-u_owner"]'));
  await me.waitFor(() => !me.$('#xsend').disabled, 8000);
  c.check('指派後自我測試分頁可以發言', !me.$('#xsend').disabled);
  me.$('#xinp').value = '我是自己來測試的應徵者';
  me.submit(me.$('#xform'));
  await me.waitFor(() => me.$('#xchat').textContent.includes('回應自我測試'), 30000);
  c.check('角色在主持分頁回應，自我測試分頁看得到', me.$('#xchat').textContent.includes('回應自我測試') && hd.querySelector('#chat').textContent.includes('我是自己來測試的應徵者'));
  c.check('自我測試分頁沒有呼叫 Claude，也沒有搶走主持', me.calls.length === 0 && !H('#xbar').textContent.includes('另一個分頁正在主持'));
  const run = backend.docs.get('sessions/self-u_owner').run;
  await other.presence({exam: {cid: 'self-u_owner', self: true, run, say: [{n: 50, k: 'fakekey01', text: '冒用的訊息一'}]}});
  await anon.presence({exam: {cid: 'self-u_owner', self: true, run, say: [{n: 51, k: 'fakekey02', text: '冒用的訊息二'}]}});
  await sleep(800);
  c.check('冒用者的發言沒有進到自我測試的場次', !hd.querySelector('#chat').textContent.includes('冒用的訊息'));
  c.check('沒有執行期錯誤', ![host, me].some(t => t.errors.length), [host, me].flatMap(t => t.errors));
  return c.done();
};
