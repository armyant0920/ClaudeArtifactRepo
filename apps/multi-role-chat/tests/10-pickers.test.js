// Long lists of people (beta.13): one picker everywhere — count, select all / clear all, a filter on name and alias
// once the list is longer than 6, and select all / clear all act only on what the filter shows.
const {load, checker, sleep} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('pickers');
  const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet'];
  const roles = names.map((n, i) => ({id: 'r' + i, name: n, color: '#1673c9', tier: 'default', persona: '', skills: '', memory: '', style: '', aliases: i === 0 ? ['阿法'] : []}));
  const t = load(html, {storage: {mrc_roles: JSON.stringify(roles)}, sample: async () => '{"urgency":0,"messages":[]}'});
  const {$, d} = t;
  await t.waitFor(() => $('#store').textContent.includes('只存在'));
  await sleep(200);
  const type = (inp, v) => { inp.value = v; inp.dispatchEvent(new t.w.Event('input', {bubbles: true})) };
  const shown = sel => [...d.querySelectorAll(sel)].filter(x => !x.closest('[hidden]'));
  const count = () => $('#roomForm .pk .pkn').textContent;

  t.click($('#newRoom'));
  c.check('開新聊天室的參與者清單：預設全選並顯示數量與篩選', count() === '已選 10 / 10' && !!$('#roomForm .pk input.pkf'));
  c.check('參與者超過 4 位時，私下交代收合成一行一位', d.querySelectorAll('#roomForm details.brief').length === 10 && !d.querySelector('#roomForm details.brief[open]'));
  type($('#roomForm .pk input.pkf'), '阿法');
  c.check('可以用別名篩選', shown('#roomForm .pkg label').length === 1 && shown('#roomForm .pkg label')[0].textContent.includes('Alpha'));
  t.click($('#roomForm [data-pkset="0"]'));
  c.check('篩選時「全清除」只影響看得到的', count() === '已選 9 / 10' && shown('#roomForm .pkg label').length === 1);
  type($('#roomForm .pk input.pkf'), '');
  t.click($('#roomForm [data-pkset="0"]'));
  c.check('全清除', count() === '已選 0 / 10');
  for (const n of ['echo', 'golf']) { type($('#roomForm .pk input.pkf'), n); t.click($('#roomForm [data-pkset="1"]')) }
  type($('#roomForm .pk input.pkf'), '');
  c.check('篩選後全選，可以一個一個加進來', count() === '已選 2 / 10' && d.querySelectorAll('#roomForm details.brief').length === 2);
  t.click($('#roomCreate'));
  await sleep(100);
  c.check('只有選到的人進聊天室', d.querySelectorAll('#side .pc').length === 2);

  t.click($('#side .pk [data-pkset="0"]'));
  await sleep(700);
  const saved = JSON.parse(t.w.localStorage.getItem('mrc_rooms') || '[]')[0] || {};
  c.check('側欄的內心獨白清單可以一次全部關掉', (saved.thoughtHide || []).length === 2 && $('#side .pk .pkn').textContent === '已選 0 / 2');

  t.click($('#openRoles'));
  type($('#rlist input.pkf'), 'juliet');
  c.check('角色庫可以篩選', shown('#rlist .ri').length === 1 && shown('#rlist .ri')[0].textContent.includes('Juliet'));
  $('#dlgRoles').close();

  t.click($('#openRoles')); t.click($('#expRoles'));
  t.click($('#expBody [data-pkset="0"]'));
  t.click($('#expSave'));
  await sleep(50);
  c.check('匯出角色也用同一個清單，全清除後不能匯出', $('#expBody .pkn').textContent === '已選 0 / 10' && $('#toast').textContent.includes('至少選一個角色'));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
