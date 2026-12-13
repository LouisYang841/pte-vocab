import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel:'chrome'});
const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.setDefaultTimeout(6000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const act = (name,n) => page.click(`[data-act="${name}"]${n===undefined?'':`[data-n="${n}"]`}`);
const advance=()=>act('advance');
const rows=()=>page.locator('.row').evaluateAll(rs=>rs.map(r=>r.id));
const complete=()=>page.evaluate(()=>{
  for (const input of document.querySelectorAll('.answer input')) {
    input.value=window.VOCABULARY[input.dataset.id-1].meaning.split('；')[0];
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
});
async function startWithoutShift() {
  const positions=()=>page.locator('.row strong,.num,.sound').evaluateAll(els=>els.map(el=>{
    const {x,y}=el.getBoundingClientRect(); return [x,y+scrollY];
  }));
  const before=await positions();
  await advance();
  assert.deepEqual(await positions(),before);
  assert(await page.locator('.row').evaluateAll(rows=>rows.every(row=>{
    const word=row.querySelector('strong').getBoundingClientRect();
    const input=row.querySelector('input').getBoundingClientRect();
    return input.left>=word.right && Math.abs(input.top+input.height/2-word.top-word.height/2)<1;
  })));
}
async function shot(name) {
  await page.waitForTimeout(650);
  await page.screenshot({path:`screenshots/${name}.png`});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.tile,.pair,.row,header,button')].filter(el=>el.scrollWidth>el.clientWidth+1 && !el.classList.contains('miss')).map(el=>el.textContent)),[]);
}
try {
  await page.goto('http://127.0.0.1:8080/');
  await shot('setup');
  const selected='.presets [aria-pressed=true]';
  assert.equal(await page.innerText(selected),'25');
  await act('preset',50);
  assert.equal(await page.inputValue('#range'),'50');
  assert.equal(await page.innerText(selected),'50');
  await page.fill('#size','33');
  assert.equal(await page.locator(selected).count(),0);
  await page.fill('#range','25');
  assert.equal(await page.innerText(selected),'25');
  await act('sample');
  assert.equal((await rows()).length,25);
  await act('choose');
  assert.equal(await page.locator('.tile').count(),51);
  await act('open',1);
  await startWithoutShift();
  await page.fill('#w1 input','积');
  await page.press('#w1 input','Enter');
  assert(await page.locator('#w2 input').evaluate(x=>x===document.activeElement));
  assert.equal(await page.locator('.ok,.miss,[data-act=advance]').count(),0);
  await shot('recall');
  await page.reload(); await act('open',1);
  assert.equal(await page.inputValue('#w1 input'),'积');
  await complete();
  await page.fill('#w1 input','积');
  await page.fill('#w2 input','熟悉');
  await page.fill('#w3 input','酸疼');
  await page.fill('#w4 input','');
  page.once('dialog',d=>d.accept());
  await act('check');
  assert.equal(await page.locator('.miss').count(),3);
  assert.match(await page.innerText('#w2'),/近义通过/);
  page.once('dialog',d=>d.accept());
  await act('accept',3);
  await advance();
  assert.deepEqual(await rows(),['w1','w4']);
  await advance(); await complete(); await act('check'); await advance();
  assert.equal(await page.locator('.answer').count(),25);
  await complete();
  await page.fill('#w2 input','熟悉');
  await page.fill('#w3 input','酸疼');
  await page.fill('#w4 input','甜');
  await page.click('#ai');
  await page.fill('#endpoint','https://judge.example/v1/chat/completions');
  await page.fill('#secret','test-private-token');
  await page.click('#enable');
  const requests=[];
  await page.route('https://judge.example/**',async route=>{
    const req=route.request();
    const items=JSON.parse(req.postDataJSON().messages[1].content);
    requests.push({items,key:req.headers().authorization});
    const results=items.map(({id})=>({id,grade:id===4?'wrong':id===2?'close':'correct',comment:'解释 <img src=x>'})).reverse();
    if(requests.length===1) results.pop();
    await route.fulfill({json:{choices:[{message:{content:JSON.stringify({results})}}]}});
  });
  await act('check');
  await page.waitForFunction(()=>document.querySelector('#problem')?.textContent.includes('不完整'));
  assert.equal(await page.inputValue('#w4 input'),'甜');
  await act('check'); await page.waitForSelector('#w4.miss');
  assert.equal(requests.length,2);
  assert.equal(requests[1].items.length,25);
  assert.equal(requests[1].key,'Bearer test-private-token');
  assert.equal(await page.locator('.miss').count(),1);
  assert.equal(await page.locator('img').count(),0);
  assert.match(await page.innerText('#w2'),/近义通过.*熟悉/s);
  assert.match(await page.innerText('#w4'),/解释/);
  assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('test-private-token')));
  await shot('graded');
  await page.reload(); await act('open',1);
  await advance(); assert.deepEqual(await rows(),['w4']);
  await advance(); await complete(); await act('check'); await advance();
  await complete(); await act('check'); await advance();
  await shot('result'); await act('index');
  assert.equal(await page.locator('.passed').count(),1);
  await page.evaluate(()=>{
    const k='pte-vocab.book.v1',d=JSON.parse(localStorage[k]);
    for(let i=1;i<=18;i++) d.books[25].passes[i]={time:Date.now()-i*2*86400000,count:1,misses:{}};
    localStorage[k]=JSON.stringify(d);
  });
  await page.reload(); await shot('heat');
  await act('open',51);
  assert.equal((await rows()).length,12);
  await page.setViewportSize({width:320,height:640});
  await startWithoutShift(); await shot('small');
  await act('setup'); await shot('small-setup'); await act('preset',10); await act('sample'); await act('choose');
  assert.equal(await page.locator('.passed').count(),0);
  await act('setup'); await act('preset',25); await act('sample'); await act('choose');
  assert.equal(await page.locator('.passed').count(),18);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
