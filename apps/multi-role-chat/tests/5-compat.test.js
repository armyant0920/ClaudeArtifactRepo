// Data saved by v0.1 (no scene fields, no thoughts, no docs) must still load and run.
// Production keeps its data across code versions, so this must stay green.
const {load, checker} = require('../../../tests/lib/harness');
const fs = require('fs'), path = require('path');

module.exports = async html => {
  const c = checker('compat');
  const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'v0.1-storage.json'), 'utf8'));
  const t = load(html, {
    storage: {mrc_roles: JSON.stringify(old.roles), mrc_rooms: JSON.stringify(old.rooms), mrc_cur: old.rooms[0].id},
    sample: async input => '{"urgency":4,"messages":["收到"]}'
  });
  const {$, d, calls} = t;
  await t.waitFor(() => $('#rbar h2'));
  c.check('v0.1 的聊天室讀得出來', $('#rbar h2').textContent.includes(old.rooms[0].name));
  c.check('舊訊息完整顯示', d.querySelectorAll('.msg').length === old.rooms[0].messages.filter(m => m.who !== 'sys').length);
  c.check('舊聊天室沿用「主持人」稱呼', [...d.querySelectorAll('.msg.me .who span')].every(s => s.textContent === '主持人'));
  $('#inp').value = '繼續討論'; t.submit($('#form'));
  await t.waitFor(() => $('#stat').textContent.includes('等主持人發言'));
  c.check('舊聊天室可以繼續對話', calls.length > 0 && calls[0].input.includes('[主持人] 繼續討論'));
  t.click($('#editRoom'));
  c.check('舊聊天室能打開場景設定', $('#rmName').value === old.rooms[0].name);
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
