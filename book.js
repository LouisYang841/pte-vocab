'use strict';
const words = window.VOCABULARY;
const app = document.querySelector('#app');
const warning = document.querySelector('#warning');
const key = 'pte-vocab.book.v1';
let data = { size: 0, books: {} };
try { data = JSON.parse(localStorage.getItem(key)) || data; }
catch { warning.textContent = '本地记录不可用，请检查浏览器的存储权限。'; }
let book = data.books[data.size], page, session, screen;
const pad = n => String(n).padStart(2, '0');
const count = size => Math.ceil(words.length / size);
const ids = p => words.slice((p-1)*data.size, p*data.size).map(w => w.id);
const save = () => {
  try { localStorage.setItem(key, JSON.stringify(data)); }
  catch { warning.textContent = '无法保存记录，关闭网页后本次进度可能丢失。'; }
};
function view(name, html) {
  screen = name;
  app.innerHTML = html;
  window.scrollTo(0,0);
}
function button(act, label, style='primary', n='') {
  return `<button class="${style}" data-act="${act}" data-n="${n}">${label}</button>`;
}
const colors = [[255,73,59],[255,162,38],[255,227,110],[80,218,219],[68,124,250],[70,96,220]];
function tone(days) {
  const x = Math.min(30, Math.max(0, days)) / 6;
  const i = Math.min(4, Math.floor(x));
  return `rgb(${colors[i].map((v,j) => Math.round((v+(colors[i+1][j]-v)*(x-i))*.66)).join(' ')})`;
}
const style = (d,i) => `style="--t:${tone(d)};--delay:${Math.min(i,24)*18}ms"`;
const legend = '<div class="line key"><span>刚通关 · 热</span><div class="legend"></div><span>30 天以上 · 冷</span></div>';
function setup(n = data.size || 25) {
  view('setup', `<div class="eyebrow">01 / PAGE SIZE</div><h1>一页，记多少词？</h1>
    <p>先看看一整页有多长。建议从 25 个开始，留点时间给错词和全页复测。</p>
    <div class="panel"><div class="line"><label for="size">每页词数</label><input id="size" type="number" inputmode="numeric" min="1" max="100" value="${n}"></div>
    <input type="range" aria-label="调整每页词数" id="range" min="1" max="100" value="${n}">
    <div class="line">${[10,20,25,50,100].map(x=>button('preset',x,'secondary',x)).join('')}</div>
    <div class="demo" aria-hidden="true">${Array.from({length:16},(_,i)=>`<span ${style(i*2,i)}></span>`).join('')}</div>${legend}
    <small>颜色代表上次通关距今多久，不是记忆评分。</small></div>
    <div class="actions">${data.size ? button('home','返回目录','secondary'):''}${button('sample','预览真实词量 →')}</div>
    <p>不同分页方案分别保存进度，切回原词数即可恢复。拼写听写的错词本不受影响。</p>`);
  const size = document.querySelector('#size'), range = document.querySelector('#range');
  range.oninput = () => size.value = range.value;
  size.oninput = () => range.value = size.value;
}
const ring = '<svg class="ring" aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none"><path pathLength="1" d="M80 4 C46 -4 -2 5 2 23 S100 45 98 17 Q95 1 52 3"/></svg>';
const sound = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h4l5-5v16l-5-5H3zM15 8q4 4 0 8M18 4q8 8 0 16"/></svg>';
const variants = {
  accumulate:['累积','积聚','积攒'], accustom:['使习惯','使习惯于','习惯','使适应'],
  ache:['疼','疼痛','隐痛'], acknowledge:['认可','确认','承认了']
};
const nearMeaning = (word,text) => word==='accustom' && text==='熟悉';
function feedback(w,miss) {
  const text=session.responses?.[w.id];
  if (!text) return '';
  const safe=text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const custom=data.aliases?.[w.id]?.includes(text);
  if (nearMeaning(w.word,text)) return '<div class="note">≈ 熟悉 · 近义通过。accustom 指使人习惯于，强调适应的过程；熟悉通常用 be familiar with。</div>';
  if (!miss && !custom) return '';
  const control=custom ? button('forget','移除此译法','alias',w.id) : /\p{Script=Han}/u.test(text) ? button('accept','也接受此译法','alias',w.id) : '';
  return `<div class="note">${custom?'个人译法':'未匹配'}：${safe} ${control}</div>`;
}
function row(id, quiz=false, miss=false) {
  const w = words[id-1];
  const pending = quiz && !miss && !session.correct.includes(id);
  const answer = pending ? `<form class="answer" data-id="${id}">
    <input required maxlength="80" autocomplete="off" enterkeyhint="next" aria-label="${w.word} 的中文释义" placeholder="输入中文释义">
    <button type="submit">核对</button></form>` : '';
  return `<div class="row ${miss?'miss':''}" id="w${id}"><span class="num">${id}</span>
    <div class="pair"><strong>${w.word}${miss?ring:''}</strong>${pending ? button('skip','不会','skip',id) : `<em>${quiz&&!miss?'<b class="ok">✓</b> ':''}<small>${w.pos}</small> ${w.meaning}</em>`}</div>
    <button class="sound" aria-label="朗读 ${w.word}" data-act="speak" data-n="${id}">${sound}</button>${answer}${quiz&&!pending?feedback(w,miss):''}</div>`;
}
function sample() {
  const input = document.querySelector('#size');
  if (!input.value || !input.reportValidity()) return input.focus();
  const n = Number(input.value);
  view('sample', `<div class="eyebrow">02 / PREVIEW</div><h1>每页 ${n} 词 · 共 ${count(n)} 页</h1>
    <div class="line sticky"><span>第 1 页 · 词量预览</span>${button('setup','调整词数','',n)}</div>
    <div class="sheet">${words.slice(0,n).map(w=>row(w.id)).join('')}</div>
    <p>这是一整页。回忆时还会循环练习错词，最后再复测全页。</p>
    <div class="actions">${button('setup','重新选择','secondary',n)}${button('choose',`确定每页 ${n} 词`,'primary',n)}</div>`);
}
// Calendar days, independent of daylight saving changes.
function day(time) {
  const d = new Date(time);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
function home(glow=0) {
  if (!book) return setup();
  const total = count(data.size), today = day(Date.now());
  let done=0, passed=0;
  const tiles = Array.from({length:total}, (_,i) => {
    const p=i+1, record=book.passes[p], busy=book.sessions[p];
    const days=record ? Math.max(0,today-day(record.time)) : 0;
    if (record) { done+=ids(p).length; passed++; }
    const age = !days?'今天':days===1?'昨天':`${days} 天前`;
    return `<button id="p${p}" class="tile ${record?'passed':''} ${busy?'busy':''} ${glow===p?'ignite':''}" ${style(days,i)} data-act="open" data-n="${p}">
      <b>${pad(p)}</b><small>${i*data.size+1}–${Math.min(words.length,p*data.size)}</small>
      <span>${record?age:busy?'学习中':'未学习'}</span>${busy?'<small>继续 →</small>':''}</button>`;
  }).join('');
  const last=Object.keys(book.sessions).sort((a,b)=>book.sessions[b].updated-book.sessions[a].updated)[0];
  view('home',`<div class="eyebrow">PTE / WORD INDEX</div><h1>我的单词书</h1>
    <div class="line"><p>已通关 ${passed} / ${total} 页</p><p>${done} / ${words.length} 词</p></div>
    <div class="track"><i style="width:${100*done/words.length}%"></i></div>
    ${last?`<div class="actions">${button('open',`继续第 ${pad(last)} 页 · ${phaseName(book.sessions[last])} →`,'primary',last)}</div>`:''}
    ${legend}<small>灰色未学习 · 蓝线学习中 · 仅全页复测零错误才升温</small>
    <div class="grid">${tiles}</div>`);
  if (glow) document.querySelector('#p'+glow).scrollIntoView({block:'center'});
}
const phaseName = s => ({preview:'预览',recall:'回忆',sweep:'全页复测'})[s.phase];
function openPage(p, restart=false) {
  page=p;
  if (restart) delete book.sessions[p];
  session = book.sessions[p] ||= {phase:'preview',list:ids(p),marked:[],misses:{},round:1,sweeps:0};
  persist();
  study();
}
function persist() {
  session.updated=Date.now();
  save();
}
function study() {
  const s=session, preview=s.phase==='preview', sweep=s.phase==='sweep';
  s.correct ||= [];
  const prev=book.passes[page];
  view('study',`<div class="eyebrow">PAGE ${pad(page)} / ${count(data.size)} ${prev?` · 已通关 ${prev.count} 次`:''}</div>
    <h1>${sweep?`全页复测 · 第 ${s.sweeps} 次`:`第 ${s.round} 轮 · ${s.round>1?'错词':''}${phaseName(s)}`}</h1>
    <p>${preview?'先浏览英汉对照，准备好后在页底遮住中文。':'输入中文后按回车或核对。答出一项释义即可。未匹配时，可为这个词保存自己的译法。'}</p>
    <div class="line sticky">${button('home','‹ 目录','')}<span>${s.list.length} 词 ${preview?'':` · 已圈 <b id="marked">${s.marked.length}</b>`}</span>${button('reset','重来','')}</div>
    <div class="sheet">${s.list.map(id=>row(id,!preview,s.marked.includes(id))).join('')}</div>
    <div class="actions"><button class="primary" data-act="advance" ${left()?'disabled':''}>${nextLabel()}</button></div>`);
}
function left() {
  return session.phase==='preview'?0:session.list.length-session.marked.length-session.correct.length;
}
function nextLabel() {
  if (session.phase==='preview') return '遮住中文，开始回忆 →';
  if (left()) return `还有 ${left()} 词未作答`;
  if (session.marked.length) return `预览 ${session.marked.length} 个错词 →`;
  return session.phase==='sweep'?'全部答对，确认通关 ✓':'全部答对，开始全页复测 →';
}
const normalize = text => text.normalize('NFKC').replace(/\s+/g,'').replace(/[。.!！]+$/,'');
function answer(id, text) {
  const el=document.querySelector('#w'+id);
  if (!el?.querySelector('form')) return;
  const w=words[id-1], target=normalize(w.meaning);
  const ok = text && (target===text || target.split(/[;、,\/]/).includes(text) ||
    variants[w.word]?.includes(text) || nearMeaning(w.word,text) || data.aliases?.[id]?.includes(text));
  (session.responses ||= {})[id]=text;
  (ok?session.correct:session.marked).push(id);
  refreshAnswer(id,ok);
}
function toggleAlias(id,accept) {
  const text=session.responses?.[id];
  if (!text || !/\p{Script=Han}/u.test(text)) return;
  const aliases=(data.aliases ||= {})[id] ||= [];
  if (accept) {
    if (!confirm(`以后「${words[id-1].word}」也接受「${text}」？仅保存到本浏览器。`)) return;
    aliases.push(text);
  } else data.aliases[id]=aliases.filter(x=>x!==text);
  session.marked=session.marked.filter(n=>n!==id);
  session.correct=session.correct.filter(n=>n!==id);
  (accept?session.correct:session.marked).push(id);
  refreshAnswer(id,accept);
}
function refreshAnswer(id,ok) {
  persist();
  document.querySelector('#w'+id).outerHTML=row(id,true,!ok);
  document.querySelector('#marked').textContent=session.marked.length;
  const next=document.querySelector('[data-act="advance"]');
  next.disabled=left()>0;
  next.textContent=nextLabel();
  const result=document.querySelector('#w'+id);
  const input=document.querySelector(`#w${id} ~ .row input`) || document.querySelector('.answer input');
  if (input) input.focus({preventScroll:true});
  result.scrollIntoView({block:'center'});
}
app.addEventListener('submit',e=>{
  e.preventDefault();
  const input=e.target.querySelector('input');
  if (!normalize(input.value)) return input.focus();
  answer(Number(e.target.dataset.id),normalize(input.value));
});
function advance() {
  if (left()) return;
  const s=session;
  s.correct=[];
  s.responses={};
  if (s.phase==='preview') s.phase='recall';
  else if (s.marked.length) {
    s.list=s.list.filter(id=>s.marked.includes(id));
    for (const id of s.list) s.misses[id]=(s.misses[id]||0)+1;
    s.marked=[];
    s.round++;
    s.phase='preview';
  } else if (s.phase==='sweep') return finish();
  else {
    s.phase='sweep';
    s.sweeps++;
    s.list=ids(page);
  }
  persist();
  study();
}
function finish() {
  const record=book.passes[page] ||= {count:0,misses:{}};
  record.time=Date.now();
  record.count++;
  const difficult=Object.entries(session.misses).sort((a,b)=>b[1]-a[1]);
  for (const [id,n] of difficult) record.misses[id]=(record.misses[id]||0)+n;
  delete book.sessions[page];
  save();
  view('result',`<div class="panel result"><div class="orb">✓</div><h1>第 ${pad(page)} 页已升温</h1>
    <p>${session.list.length} 词全部通过 · 第 ${record.count} 次通关</p>
    <div class="line"><span>${session.round} 轮回忆</span><span>${session.sweeps} 次复测</span><span>${difficult.length} 个错词</span></div></div>
    <div class="actions">${button('index','查看热度','primary')}${page<count(data.size)?button('open','下一页 →','secondary',page+1):''}</div>
    ${difficult.length?'<h2>本次圈词</h2>'+difficult.map(([id,n])=>`<div class="line"><span>${words[id-1].word} · ${words[id-1].meaning}</span><small>× ${n}</small></div>`).join(''):''}`);
}
function speak(id) {
  if (!window.speechSynthesis) return alert('当前浏览器不支持朗读。');
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(words[id-1].word);
  u.lang='en-GB';
  speechSynthesis.speak(u);
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-act]');
  if (!btn) return;
  const n=Number(btn.dataset.n);
  switch(btn.dataset.act) {
    case 'home': home(); break;
    case 'index': home(page); break;
    case 'setup': setup(n || undefined); break;
    case 'preset': document.querySelector('#size').value=document.querySelector('#range').value=n; break;
    case 'sample': sample(); break;
    case 'choose':
      data.size=n;
      book=data.books[n] ||= {passes:{},sessions:{}};
      save(); home(); break;
    case 'open': openPage(n); break;
    case 'reset': if(confirm('重新开始本页？本次圈词将清除，历史通关记录保留。')) openPage(page,true); break;
    case 'accept': toggleAlias(n,true); break;
    case 'forget': toggleAlias(n,false); break;
    case 'skip': answer(n,''); break;
    case 'advance': advance(); break;
    case 'speak': speak(n); break;
  }
});
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden && screen==='home') { const y=scrollY; home(); window.scrollTo(0,y); }
});
home();
