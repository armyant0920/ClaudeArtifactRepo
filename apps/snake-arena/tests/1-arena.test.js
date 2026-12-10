// Two Claude-controlled snakes and one bot play a short match.
// Checks: each snake's prompt never carries another snake's notes, hard limits void bad replies,
// and the replay from the move log reproduces every tick's state hash.
const {load, checker} = require('../../../tests/lib/harness');

module.exports = async html => {
  const c = checker('arena');
  let n = 0;
  const per = {};
  const t = load(html, {sample: async input => {
    n++;
    const me = (input.match(/你是 ([A-D])/) || [])[1] || '?';
    if (input.includes('比賽還沒開始')) return JSON.stringify({notes: 'SECRET-' + me + '-plan'});
    per[me] = (per[me] || 0) + 1;
    if (me === 'B' && per[me] === 2) return JSON.stringify({moves: 'UUUUUUUUUUUU', notes: 'SECRET-B'}); // 12 steps > limit 8 → void
    return JSON.stringify({moves: 'RRDDLLUU'.slice(0, 4), notes: 'SECRET-' + me + '-' + n});
  }});
  const {$, d} = t;
  await t.waitFor(() => $('#pls select'));
  $('#p0t').value = 'default'; $('#p1t').value = 'quick'; $('#p2t').value = 'bot'; $('#p3t').value = 'off';
  $('#sT').value = '40'; t.change($('#sT'));
  $('#speed').value = '30'; $('#speed').dispatchEvent(new t.w.Event('input', {bubbles: true}));
  await t.waitFor(() => $('#run') && !$('#run').disabled);
  await new Promise(r => setTimeout(r, 300));
  t.click($('#run'));
  await t.waitFor(() => $('#run').textContent === '已結束', 60000);
  c.check('比賽跑完', $('#run').textContent === '已結束');

  const prompts = t.calls.map(x => x.input);
  const of = id => prompts.filter(p => p.includes('你是 ' + id));
  c.check('A 與 B 都有被呼叫', of('A').length > 0 && of('B').length > 0);
  c.check('A 從未看到 B 的筆記', !of('A').some(p => p.includes('SECRET-B')));
  c.check('B 從未看到 A 的筆記', !of('B').some(p => p.includes('SECRET-A')));
  c.check('每次呼叫的回覆上限與步數上限寫在提示裡', prompts.every(p => p.includes('每次最多送出 8 步')));
  const voided = [...d.querySelectorAll('#ctab td.badc')].some(td => td.textContent.includes('超過上限'));
  c.check('超過步數上限的回覆被作廢', voided);
  c.check('重播驗證通過', !!$('#verify .vb.pass') && !$('#verify .vb.fail'), $('#verify').textContent.slice(0, 200));

  t.click($('#dl'));
  await t.waitFor(() => t.downloads.length);
  const rep = JSON.parse(t.downloads[0].data);
  c.check('報告 JSON 的重播結果為一致', rep.重播驗證 && rep.重播驗證.ok === true);
  c.check('報告附上環境原始碼與雜湊', typeof rep.環境原始碼 === 'string' && rep.環境原始碼.includes('class Engine') && !!rep.環境程式碼SHA256);
  c.check('沒有執行期錯誤', !t.errors.length, t.errors);
  t.close();
  return c.done();
};
