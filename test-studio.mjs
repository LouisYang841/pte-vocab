import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const p=await browser.newPage({viewport:{width:360,height:760},isMobile:true,hasTouch:true});
p.setDefaultTimeout(6000);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
const click=s=>p.click(s);
const act=a=>click(`[data-act=${a}]`);
const file=(name,text)=>({name,mimeType:'text/plain',buffer:Buffer.from(text)});
const shot=async name=>{
  await p.screenshot({path:`screenshots/studio-${name}.png`});
  assert(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('dialog[open]')].every(x=>x.scrollWidth<=x.clientWidth+1)));
};
try {
  await p.goto('http://127.0.0.1:8080/');
  await act('sample'); await act('choose');
  const original=await p.evaluate(()=>localStorage['pte-vocab.book.v1']);
  assert(original);
  await p.goto('http://127.0.0.1:8080/studio/');
  await p.waitForSelector('#addBook');
  await shot('shelf');
  await click('#addBook');
  await p.setInputFiles('#source',file('terms.csv','word,meaning,pos\r\napple,苹果；苹果树,n.\r\napple,苹果；苹果树,n.\r\nsun,太阳,n.\r\nx,,n.'));
  await p.waitForSelector('#create');
  assert.match(await p.innerText('#summary'),/2 条/);
  await shot('preview');
  await click('#create'); await act('sample'); await act('choose'); await act('open');
  await act('advance');
  for(let i=0;i<2;i++) {
    await p.fill('#w1 input','苹果树'); await p.fill('#w2 input','太阳');
    await act('check'); await act('advance');
  }
  await act('index'); await p.reload();
  await p.waitForSelector('.passed');
  await click('#shelf'); await click('#addBook');
  await p.setInputFiles('#source','fixtures/terms.xlsx');
  await p.waitForSelector('#create');
  assert.equal(await p.innerText('#sampleRows b'),'apple');
  await click('#create'); await act('sample'); await act('choose');
  assert.equal(await p.locator('.passed').count(),0);
  await click('#shelf'); await click('#addBook');
  await p.setInputFiles('#source',file('日语.json',JSON.stringify({title:'日语',lang:'ja-JP',words:[{word:'<img src=x>',meaning:'<img src=x>',pos:'<b>'},{word:'猫',meaning:'猫'}]})));
  await p.waitForSelector('#create');
  assert.equal(await p.inputValue('#lang'),'ja-JP');
  await click('#create'); await act('sample');
  assert.equal(await p.locator('img').count(),0);
  await click('#shelf'); await p.waitForSelector('.current .remove');
  p.once('dialog',d=>d.accept()); await click('.current .remove');
  await p.waitForSelector('#library',{state:'hidden'});
  await click('#shelf'); await p.waitForSelector('.remove');
  assert.equal(await p.locator('.book-card').count(),3);
  await shot('library');
  await p.locator('.open-book').last().click();
  await p.waitForSelector('.passed');
  assert.equal(await p.evaluate(()=>localStorage['pte-vocab.book.v1']),original);
  assert.deepEqual(errors,[]);
} catch(e) {
  console.error(errors,await p.locator('#libError').allTextContents());
  await p.screenshot({path:'screenshots/studio-failure.png'});
  throw e;
} finally { await browser.close(); }
