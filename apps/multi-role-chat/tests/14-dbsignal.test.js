// Invitee signal through the db (beta.23). The realtime room does not always put two accounts together: an invitee can be
// "connected" yet see nobody, and the owner sees nobody either. The invitee's hello, messages and whispers therefore also go
// to a db doc inbox/<his id> that only he may write (shared with interact or above); the hosting tab reads that collection
// and beats in exam/hb so the invitee knows the host is there. A view-only invitee is told what permission is missing.
const {load, checker, sleep} = require('../../../tests/lib/harness');
const {createBackend} = require('../../../tests/lib/platform');
const deploy = require('../../../deploy.json');

module.exports = async html => {
  const c = checker('dbsignal');
  const backend = createBackend({rules: deploy.apps['multi-role-chat'].capabilities.db.rules});
  backend.names = {u_far: '遠方的人', u_ro: '只能看的人', u_fobs: '遠方觀察員'};
  const host = load(html, {backend, who: {uid: 'u_owner', level: 'owner'}, sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1] || '?';
    return JSON.stringify({addressedTo: '大家', finished: true, thought: '', urgency: 5, messages: [name + ' 回應遠方的人'], expectReply: '主持人'});
  }});
  const H = host.$, hd = host.d;
  await host.waitFor(() => H('#store').textContent.includes('已同步'));
  await sleep(200);
  host.click(H('#demo'));
  host.click(H('#editRoom')); H('#rmQuiet').value = '0'; host.click(H('#roomCreate'));
  host.click(H('#examOpen'));
  await host.waitFor(() => backend.docs.get('exam/current')?.open === true);
  await host.waitFor(() => backend.docs.get('exam/hb')?.t > 0, 8000);
  c.check('主持分頁在 exam/hb 寫心跳', backend.docs.get('exam/hb')?.t > 0);

  // an invitee the room puts with nobody, shared with a level that may write
  const far = load(html, {backend, who: {uid: 'u_far', level: 'interact', isolated: true}, sample: async () => { throw new Error('invitee must not call Claude') }});
  const F = far.$;
  await far.waitFor(() => far.d.body.classList.contains('exam'), 8000);
  await far.waitFor(() => F('#xh').textContent.includes('已進入大廳'), 8000);
  c.check('即時連線看不到任何人時，受邀者靠心跳知道出題者在線', F('#xh').textContent.includes('已進入大廳') && F('.pdiag').textContent.includes('看得到 1 個連線'));
  await host.waitFor(() => hd.querySelector('[data-asgn="cand"][data-cid="u_far"]'), 8000);
  c.check('主持分頁經資料庫看到他進大廳', !!hd.querySelector('[data-asgn="cand"][data-cid="u_far"]') && H('#side').textContent.includes('經資料庫連上的人：1'));
  c.check('他的文件只有他自己的 ID 和受試訊號', backend.docs.get('inbox/u_far')?.exam?.cid === 'u_far');

  host.click(hd.querySelector('[data-asgn="cand"][data-cid="u_far"]'));
  await far.waitFor(() => !F('#xsend').disabled, 8000);
  c.check('指派後他可以發言', !F('#xsend').disabled);
  F('#xinp').value = 'FAR-HELLO 我從另一個帳號來';
  far.submit(F('#xform'));
  await host.waitFor(() => host.calls.some(x => x.input.includes('FAR-HELLO')), 15000);
  c.check('他的訊息經資料庫送到主持分頁，角色被呼叫', host.calls.some(x => x.input.includes('FAR-HELLO')));
  await far.waitFor(() => far.d.querySelector('#xchat').textContent.includes('回應遠方的人'), 15000);
  c.check('他看到角色的回應', far.d.querySelector('#xchat').textContent.includes('回應遠方的人'));
  await sleep(800);
  const hits = host.calls.filter(x => x.input.includes('FAR-HELLO')).length;
  const lines = [...hd.querySelectorAll('.msg')].filter(m => m.textContent.includes('FAR-HELLO')).length;
  c.check('同一則訊息只進聊天室一次', lines === 1);
  c.check('受邀者端從未呼叫 Claude', far.calls.length === 0 && hits > 0);

  // the same invitee shared view-only cannot write: he is told what to ask for
  const ro = load(html, {backend, who: {uid: 'u_ro', level: 'view', isolated: true}, sample: async () => '{}'});
  await ro.waitFor(() => ro.d.body.classList.contains('exam'), 8000);
  await ro.waitFor(() => ro.$('#xh').textContent.includes('只能檢視'), 8000);
  c.check('只能檢視的受邀者看到要改成可以互動的說明', ro.$('#xh').textContent.includes('可以互動'));
  c.check('只能檢視的受邀者沒有寫進資料庫', !backend.docs.get('inbox/u_ro'));

  // nobody can write someone else's inbox doc
  const db = backend.dbFor({uid: 'u_far', level: 'interact'});
  let denied = false;
  try { await db.doc('inbox/u_owner').set({exam: {cid: 'u_owner'}}) } catch (e) { denied = true }
  c.check('不能寫別人的 inbox 文件', denied);

  for (const p of [host, far, ro]) c.check('沒有頁面錯誤', !p.errors.length, p.errors.join('; '));
  return c.done();
};
