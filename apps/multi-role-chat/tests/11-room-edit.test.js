// Scene settings edit the room you are in (beta.15): the dialog says so, and "另存成新聊天室" makes a separate room
// from the form without touching the original. Deleting a room keeps images another room still uses.
const {load, checker, sleep} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('room-edit');
  const IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const roles = ['甲', '乙'].map((n, i) => ({id: 'r' + i, name: n, color: '#1673c9', tier: 'default', persona: '', skills: '', memory: '', style: '', aliases: []}));
  const base = {roleIds: ['r0', 'r1'], muted: [], status: 'ended', maxTurns: 8, messages: [], briefs: {}};
  const rooms = [
    {...base, id: 'a', name: '認識新同事・受試', topic: '原本的場景', created: 2, docs: [{id: 'd1', title: '共用圖', text: '', imgs: ['img1'], all: true, vis: []}]},
    {...base, id: 'b', name: '認識新同事', topic: '範本', created: 1, docs: [{id: 'd2', title: '共用圖', text: '', imgs: ['img1'], all: true, vis: []}]}
  ];
  const t = load(html, {storage: {mrc_roles: JSON.stringify(roles), mrc_rooms: JSON.stringify(rooms), mrc_cur: 'a', mrc_img_img1: IMG}, sample: async () => '{"urgency":0,"messages":[]}'});
  const {$, d} = t;
  await t.waitFor(() => $('#rbar h2'));
  t.click($('#editRoom'));
  c.check('場景設定標明正在修改哪一間', $('#roomTitle').textContent.includes('認識新同事・受試') && $('#roomForm').textContent.includes('你正在修改「認識新同事・受試」'));
  c.check('範本選單寫明是套用到這一間', $('#roomForm').textContent.includes('套用範本到這一間') && !$('#roomSaveAs').hidden);
  $('#rmTpl').value = 'interview'; t.change($('#rmTpl'));
  d.querySelectorAll('[data-brief]')[0].value = '甲的交代';
  t.click($('#roomSaveAs'));
  await sleep(700);
  const saved = JSON.parse(t.w.localStorage.getItem('mrc_rooms'));
  const nr = saved.find(x => x.id !== 'a' && x.id !== 'b'), old = saved.find(x => x.id === 'a');
  c.check('另存出一間新的面試聊天室', !!nr && nr.name === '面試模擬' && nr.hostName === '應徵者' && (nr.briefs || {}).r0 === '甲的交代' && !nr.exam && nr.messages.filter(m => m.who !== 'sys').length === 0);
  c.check('原本的聊天室沒有被改動', old.topic === '原本的場景' && !old.hostName);
  c.check('另存後畫面切到新的聊天室', $('#rbar h2').textContent.includes('面試模擬'));
  // delete room a: its doc image is still used by room b and the new copy
  t.change(Object.assign($('#roomSel'), {value: 'a'}));
  t.click($('#delRoom')); await sleep(20); $('#dlgAsk').close('yes'); await sleep(300);
  c.check('刪除聊天室時，別的聊天室還在用的圖片不會被刪掉', !!t.w.localStorage.getItem('mrc_img_img1') && !JSON.parse(t.w.localStorage.getItem('mrc_rooms')).some(x => x.id === 'a'));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
