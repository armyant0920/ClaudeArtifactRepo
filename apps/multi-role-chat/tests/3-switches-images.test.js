// Document images follow document visibility; switched-off features make no extra calls.
const {load, checker, sleep} = require('../../../tests/lib/harness');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const backup = {format: 'multi-role-chat', version: 1,
  roles: [{id: 'A', name: '甲', persona: 'p'}, {id: 'B', name: '乙', persona: 'q'}],
  rooms: [{id: 'R', name: '規格審查', topic: '審查新產品', roleIds: ['A', 'B'], status: 'open', created: 1, messages: [],
    thoughtsOn: false, goal: '確認規格', goalAuto: false,
    docs: [{id: 'd1', title: '規格圖', text: '', imgs: ['i1'], all: false, vis: ['A']},
           {id: 'd2', title: '報表', text: '月報數字', imgs: ['i2'], all: true}]}],
  images: {i1: png, i2: png}};

module.exports = async html => {
  const c = checker('switches-images');
  const t = load(html, {imageLimits: {maxCount: 5}, sample: async input => {
    const name = (input.match(/名字：(.+)/) || [])[1];
    return '{"urgency":3,"messages":["' + name + ' 看了圖"]}';
  }});
  const {$, d, calls} = t;
  await t.waitFor(() => $('#store').textContent.includes('只存在')); await sleep(300); // storage and platform ready
  t.click($('#openConv'));
  $('#cvText').value = JSON.stringify(backup); t.click($('#cvGo'));
  $('#roomSel').value = 'R'; t.change($('#roomSel'));
  t.click($('#editRoom'));
  c.check('資料附圖顯示在場景設定', d.querySelectorAll('.dimgs img').length === 2);
  c.check('用量估算有算到圖片', /3 張圖/.test($('#rmCost').textContent), $('#rmCost').textContent);
  $('#dlgRoom').close();

  $('#inp').value = '請看規格'; t.submit($('#form'));
  await t.waitFor(() => $('#stat').textContent.includes('等主持人發言'));
  const a = calls.find(x => x.input.includes('名字：甲')), b = calls.find(x => x.input.includes('名字：乙'));
  c.check('甲收到兩張圖（規格圖＋報表）', a && a.images === 2, a && a.images);
  c.check('乙只收到報表那一張', b && b.images === 1, b && b.images);
  c.check('乙的提示裡沒有規格圖這份資料', b && !b.input.includes('《規格圖》'));
  c.check('關閉內心獨白後不要求 thought', !calls.some(x => x.input.includes('"thought"')));
  c.check('自動檢查關閉時沒有判定呼叫', !calls.some(x => x.input.includes('中立觀察者')));
  c.check('沒有顯示內心獨白', d.querySelectorAll('.th').length === 0);
  t.click(d.querySelector('[data-round][data-role]'));
  c.check('審核頁洩漏檢查（含圖片）通過', ($('#auBody .ok') || {}).textContent?.includes('資料或圖片'));
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
