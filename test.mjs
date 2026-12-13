import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel:'chrome'});
const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.setDefaultTimeout(5000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const act = (name,n) => page.click(`[data-act="${name}"]${n===undefined?'':`[data-n="${n}"]`}`);
const advance=()=>act('advance');
const rows=()=>page.locator('.row').evaluateAll(rs=>rs.map(r=>r.id));
async function shot(name) {
  await page.waitForTimeout(650);
  await page.screenshot({path:`screenshots/${name}.png`});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.tile,.pair,.row,header,button')].filter(el=>el.scrollWidth>el.clientWidth+1 && !el.classList.contains('miss')).map(el=>el.textContent)),[]);
}
try {
  await page.goto('http://127.0.0.1:8080/');
  await shot('setup');
  await act('sample');
  assert.equal((await rows()).length,25);
  await act('choose');
  assert.equal(await page.locator('.tile').count(),51);
  await act('open',1);
  await advance();
  const complete = () => page.evaluate(()=>{
    for(const form of document.querySelectorAll('.answer')) {
      form.querySelector('input').value=window.VOCABULARY[form.dataset.id-1].meaning.split('；')[0];
      form.requestSubmit();
    }
  });
  const blocked=()=>page.isDisabled('[data-act="advance"]');
  assert(await blocked());
  await act('skip',4);
  await page.fill('#w1 input','积');
  await page.click('#w1 button[type=submit]');
  await page.fill('#w2 input',' 熟悉 ');
  await page.press('#w2 input','Enter');
  assert.equal(await page.locator('.ok').count(),1);
  assert.match(await page.innerText('#w2'),/近义通过/);
  await page.fill('#w3 input','酸疼');
  await page.press('#w3 input','Enter');
  page.once('dialog',dialog=>dialog.accept());
  await act('accept',3);
  assert(await blocked());
  await shot('recall');
  await page.reload(); await act('open',1);
  assert.equal(await page.locator('.miss').count(),2);
  assert.equal(await page.locator('.answer').count(),21);
  assert.match(await page.innerText('#w3'),/个人译法/);
  await complete(); await advance();
  assert.deepEqual(await rows(),['w1','w4']);
  assert.equal(await page.locator('.answer').count(),0);
  await advance(); await complete(); await advance();
  assert.equal(await page.locator('.answer').count(),25);
  assert(await blocked());
  await page.fill('#w3 input','酸疼');
  await page.press('#w3 input','Enter');
  assert.equal(await page.locator('#w3 .ok').count(),1);
  await act('skip',2); await complete(); await advance();
  assert.deepEqual(await rows(),['w2']);
  await advance(); await complete(); await advance(); await complete(); await advance();
  await shot('result');
  await act('index');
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
  await shot('small');
  await act('setup'); await act('preset',10); await act('sample'); await act('choose');
  assert.equal(await page.locator('.passed').count(),0);
  await act('setup'); await act('preset',25); await act('sample'); await act('choose');
  assert.equal(await page.locator('.passed').count(),18);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
