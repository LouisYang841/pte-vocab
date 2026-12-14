'use strict';
let words, key, data, book, page, session, screen, customBook, bookTitle, reverse;
const app = document.querySelector('#app');
const warning = document.querySelector('#warning');
function loadBook(record,storageKey) {
  words=record.words;
  reverse=library.reverse(record);
  mode=library.order(record.id);
  topicPages=null;
  pageOrder=mode==='topics'?topics.groups(record).flatMap(g=>g.ids):mode==='units'?diagnostic.units(words):null;
  positions=new Map(pageOrder?.map((id,index)=>[id,index+1]));
  customBook=record.id!=='pte';
  bookTitle=escapeHTML(record.title);
  document.title=`余温 · ${record.title}`;
  key=storageKey;
  data={size:0,books:{}};
  try { data=JSON.parse(localStorage.getItem(key)) || data; }
  catch { warning.textContent='本地记录不可用，请检查浏览器的存储权限。'; }
  book=data.books[data.size];
  if(mode==='topics' && book) topicPages=topics.pages(record,data.size);
  page=session=null;
  home();
}
const pad = n => String(n).padStart(2, '0');
const count = size => mode==='topics' ? (size===data.size && topicPages?topicPages:topics.pages(library.active(),size)).length : Math.ceil(words.length / size);
const ids = p => topicPages ? topicPages[p-1].ids : pageOrder ? pageOrder.slice((p-1)*data.size,p*data.size) : words.slice((p-1)*data.size, p*data.size).map(w => w.id);
let pageOrder,positions,mode,topicPages;
function studyChoices() {
  const eligible=words.some(w=>w.meaning!==words[0].meaning) && words.some(w=>w.word!==words[0].word);
  const record=library.active();
  const groups=topics.groups(record);
  const modes=[['original','原书顺序']];
  if(library.isPreset(record.id) || groups.length>1) modes.push(['units','词频单元']);
  if(groups.length>1) modes.push(['topics','主题单元']);
  const order=modes.length>1?`<div class="order-tabs" role="group" aria-label="词书排列">${modes.map(([value,label])=>`<button data-act="order" data-mode="${value}" aria-pressed="${mode===value}">${label}</button>`).join('')}</div>
    <small>${mode==='topics'?`${groups.length} 个主题，主题内按词频排列，独立分页。自动归类仅供参考。`:pageOrder?'按常用程度分组，组内固定混排。':'保留原书排列。'}各排列的进度分别保存。</small>`:'';
  const directions=library.bilingual(record)?`<div class="order-tabs" role="group" aria-label="学习方向"><button data-act="direction" data-dir="reverse" aria-pressed="${reverse}">看中写英</button><button data-act="direction" data-dir="forward" aria-pressed="${!reverse}">看英写中</button></div><small>两个方向分别保存进度。旧记录在「看英写中」。</small>`:'';
  return `<div class="choices">${directions}${eligible?`<div class="actions">${button('diagnose',`本书摸底 · ${Math.min(30,words.length)} 题`)}${button('filter','逐词筛选','secondary')}</div>`:''}${order}</div>`;
}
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
function setup(n = data.size || Math.min(25,words.length)) {
  view('setup', `<div class="eyebrow">${bookTitle} · ${words.length} 条</div><h1>一页，记多少词？</h1>
    ${studyChoices()}
    <p>可先筛掉熟词，也可以直接选择每页词数，预览后开练。</p>
    <div class="panel"><div id="quick-label">快捷选择 <small>· 每页词数</small></div>
    <div class="presets" role="group" aria-labelledby="quick-label">${[10,20,25,50,100].map(x=>button('preset',x,'secondary',x)).join('')}</div>
    <div class="line"><label for="size">自定义 <small>· 1–100 词</small></label><input id="size" type="number" inputmode="numeric" min="1" max="100" value="${n}"></div>
    <input type="range" aria-label="调整每页词数" id="range" min="1" max="100" value="${n}">
    <div class="demo" aria-hidden="true">${Array.from({length:16},(_,i)=>`<span ${style(i*2,i)}></span>`).join('')}</div>${legend}
    <small>颜色代表上次通关距今多久，不是记忆评分。</small></div>
    <div class="actions">${data.size ? button('home','返回目录','secondary'):''}${button('sample','预览真实词量 →')}</div>
    <p>不同分页方案分别保存进度，切回原词数即可恢复。拼写听写的错词本不受影响。</p>`);
  const size = document.querySelector('#size'), range = document.querySelector('#range');
  size.oninput = () => {
    range.value = size.value;
    for (const preset of app.querySelectorAll('.presets button')) {
      preset.setAttribute('aria-pressed',Number(preset.dataset.n) === size.valueAsNumber);
    }
  };
  range.oninput = () => { size.value = range.value; size.oninput(); };
  size.oninput();
}
const ring = '<svg class="ring" aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none"><path pathLength="1" d="M80 4 C46 -4 -2 5 2 23 S100 45 98 17 Q95 1 52 3"/></svg>';
const sound = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9h4l5-5v16l-5-5H3zM15 8q4 4 0 8M18 4q8 8 0 16"/></svg>';
const variants = {
  accumulate:['累积','积聚','积攒'], accustom:['使习惯','使习惯于','习惯','使适应'],
  ache:['疼','疼痛','隐痛'], acknowledge:['认可','确认','承认了']
};
const nearMeaning = (word,text) => word==='accustom' && text==='熟悉';
const escapeHTML = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function feedback(w,miss) {
  const text=session.responses[w.id] || '';
  if (!text) return '<div class="note">未作答 · 已圈出</div>';
  const custom=data.aliases?.[w.id]?.includes(text);
  const result=session.grades?.[w.id];
  const label=custom?'个人译法':miss?'✗ 待复习':result?.grade==='close'?'≈ 近义通过':'✓ 正确';
  const control=custom ? button('forget','移除此译法','alias',w.id) : miss && /[\p{L}\p{N}]/u.test(text) ? button('accept','也接受此译法','alias',w.id) : '';
  return `<div class="note ${miss?'bad':result?.grade==='close'?'':'good'}">${label} · ${escapeHTML(text)} ${control}${!custom && result?.comment?`<br>${escapeHTML(result.comment)}`:''}</div>`;
}
function row(id, quiz=false, miss=false) {
  const w = words[id-1];
  const pending = quiz && !session.checked;
  const term=escapeHTML(reverse?w.meaning:w.word);
  const pos=`<small>${escapeHTML(w.pos)}</small>`;
  const meaning=reverse?escapeHTML(w.word):`${pos} ${escapeHTML(w.meaning)}`;
  // Keep the translation's wrapping as a size reference, even on narrow screens.
  const cell = pending ? `<div class="answer"><em aria-hidden="true">${meaning}</em><input data-id="${id}" maxlength="300" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ${reverse?'lang="en"':''} enterkeyhint="next" aria-label="${term} 的答案" placeholder="${reverse?'英文拼写':customBook?'输入答案':'中文释义'}" value="${escapeHTML(session.responses[id]||'')}"></div>` : `<em>${quiz&&!miss?'<b class="ok">✓</b> ':''}${meaning}</em>`;
  return `<div class="row ${miss?'miss':''}" id="w${id}"><span class="num">${positions.get(id)??id}</span>
    <div class="pair"><strong>${reverse?pos+' ':''}${term}${miss?ring:''}</strong>${cell}</div>
    ${reverse&&pending?'':`<button class="sound" ${library.active().lang==='off'?'hidden':''} aria-label="朗读 ${escapeHTML(w.word)}" data-act="speak" data-n="${id}">${sound}</button>`}${quiz&&!pending?feedback(w,miss):''}</div>`;
}
function sample() {
  const input = document.querySelector('#size');
  if (!input.value || !input.reportValidity()) return input.focus();
  const n = Number(input.value);
  const first=mode==='topics'?topics.pages(library.active(),n)[0]:null;
  view('sample', `<div class="eyebrow">02 / PREVIEW</div><h1>每页${first?'最多':''} ${n} 词 · 共 ${count(n)} 页</h1>
    <div class="line sticky"><span>第 1 页 · ${first?first.title:'词量预览'}</span>${button('setup','调整词数','',n)}</div>
    <div class="sheet">${(first?.ids||pageOrder?.slice(0,n)||words.slice(0,n).map(w=>w.id)).map(id=>row(id)).join('')}</div>
    <p>这是一整页。回忆时还会循环练习错词，最后再复测全页。</p>
    <div class="actions">${button('setup','重新选择','secondary',n)}${button('choose',`确定每页 ${n} 词`,'primary',n)}</div>`);
}
// Calendar days, independent of daylight saving changes.
function day(time) {
  const d = new Date(time);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
function unitName(p) {
  if(topicPages) return topicPages[p-1].title;
  const list=ids(p);
  const label=id=>diagnostic.labels[diagnostic.band(words[id-1])];
  const a=label(list[0]), b=label(list.at(-1));
  return a===b?a:`${a}→${b}`;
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
    const topic=topicPages?.[i];
    const heading=topic?.first?`<h2 class="topic-title" id="topic-${p}">${topic.title}<small>${topic.total} 词</small></h2>`:'';
    return `${heading}<button id="p${p}" class="tile ${record?'passed':''} ${busy?'busy':''} ${glow===p?'ignite':''}" ${style(days,i)} data-act="open" data-n="${p}">
      <b>${pad(p)}</b><small>${topic?`${topic.ids.length} 词`:pageOrder?unitName(p):`${i*data.size+1}–${Math.min(words.length,p*data.size)}`}</small>
      <span>${record?age:busy?'学习中':'未学习'}</span>${busy?'<small>继续 →</small>':''}</button>`;
  }).join('');
  const last=Object.keys(book.sessions).sort((a,b)=>book.sessions[b].updated-book.sessions[a].updated)[0];
  view('home',`<div class="eyebrow">余温 / WORD INDEX</div><h1>${bookTitle}</h1>
    <div class="line"><p>已通关 ${passed} / ${total} 页</p><p>${done} / ${words.length} 词</p></div>
    <div class="track"><i style="width:${100*done/words.length}%"></i></div>
    ${last?`<div class="actions">${button('open',`继续第 ${pad(last)} 页 · ${phaseName(book.sessions[last])} →`,'primary',last)}</div>`:''}
    ${studyChoices()}
    ${legend}<small>灰色未学习 · 蓝线学习中 · 仅全页复测零错误才升温</small>
    ${topicPages?`<select id="topic-jump" aria-label="跳到主题"><option value="">跳到主题…</option>${topicPages.map((t,i)=>t.first?`<option value="${i+1}">${t.title} · ${t.total} 词</option>`:'').join('')}</select>`:''}
    <div class="grid">${tiles}</div>`);
  if(topicPages) document.querySelector('#topic-jump').onchange=e=>{
    document.getElementById('topic-'+e.target.value)?.scrollIntoView({block:'start'});
    e.target.value='';
  };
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
  s.responses ||= {};
  const writing=!preview && !s.checked;
  if(reverse && writing) window.speechSynthesis?.cancel();
  const close=s.list.filter(id=>s.grades?.[id]?.grade==='close').length;
  const prev=book.passes[page];
  view('study',`<div class="eyebrow">${bookTitle} · ${pageOrder?unitName(page)+' · ':''}PAGE ${pad(page)} / ${count(data.size)} ${prev?` · 已通关 ${prev.count} 次`:''}</div>
    <h1>${sweep?`全页复测 · 第 ${s.sweeps} 次`:`第 ${s.round} 轮 · ${s.round>1?'错词':''}${phaseName(s)}`}</h1>
    <p class="study-tip">${preview?(reverse?'先看中文和英文拼写，准备好后遮住英文。':'先浏览题目和答案，准备好后在页底开始回忆。'):writing?(reverse?'看中文，写英文。回车换行，留空自动圈出。':'回车跳到下一词，整页填完再核对。留空会自动圈出。'):`${s.source} · ${s.list.length-s.marked.length-close} 正确 · ${close} 近义通过 · ${s.marked.length} 待复习`}</p>
    <div class="line sticky">${button('home','‹ 目录','')}<span id="progress">${s.list.length} 词</span>${button('reset','重来','')}</div>
    <div class="sheet">${s.list.map(id=>row(id,!preview,s.marked.includes(id))).join('')}</div>
    <div id="problem" role="alert"></div><div class="actions">${writing?button('check','整页核对'):button('advance',nextLabel())}</div>`);
  updateCheck();
}
function updateCheck() {
  const check=app.querySelector('[data-act="check"]');
  if (!check) return;
  const filled=session.list.filter(id=>normalize(session.responses[id]||'')).length;
  document.querySelector('#progress').textContent=`已填 ${filled} / ${session.list.length}`;
  check.textContent=judge.active()?'AI 整页批改':'整页核对 · 本地';
}
function nextLabel() {
  if (session.phase==='preview') return reverse?'遮住英文，开始拼写 →':'遮住答案，开始回忆 →';
  if (session.marked.length) return `预览 ${session.marked.length} 个错词 →`;
  return session.phase==='sweep'?'全部答对，确认通关 ✓':'全部答对，开始全页复测 →';
}
const normalize = text => text.normalize('NFKC').replace(/\s+/g,'').replace(/[。.!！]+$/,'');
const spelling=text=>text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ').replace(/[’‘]/g,"'");
function localGrade({id,answer}) {
  const w=words[id-1];
  if(reverse) return {grade:spelling(w.word).split(/\s*;\s*/).includes(spelling(answer))?'correct':'wrong'};
  const target=normalize(w.meaning), text=normalize(answer);
  if (target===text || target.split(customBook?/[;、]/:/[;、,\/]/).includes(text) || (!customBook && variants[w.word]?.includes(text))) return {grade:'correct'};
  if (!customBook && nearMeaning(w.word,text)) return {grade:'close',comment:'accustom 强调使人习惯于，熟悉通常用 be familiar with。'};
  return {grade:'wrong'};
}
app.addEventListener('input',e=>{
  if (!e.target.matches('.answer input')) return;
  session.responses[e.target.dataset.id]=e.target.value;
  persist(); updateCheck();
});
app.addEventListener('keydown',e=>{
  if (e.key!=='Enter' || e.isComposing || e.keyCode===229 || !e.target.matches('.answer input')) return;
  e.preventDefault();
  const next=e.target.closest('.row').nextElementSibling?.querySelector('input');
  if (next) next.focus(); else e.target.blur();
});
async function checkPage() {
  const s=session;
  if (s.checked || s.phase==='preview' || app.inert) return;
  const items=s.list.map(id=>{
    const {word,pos,meaning}=words[id-1];
    return {id,word:reverse?meaning:word,pos,meaning:reverse?word:meaning,answer:(s.responses[id]||'').trim()};
  });
  const filled=items.filter(x=>normalize(x.answer)), blanks=items.length-filled.length;
  if (blanks && !confirm(`还有 ${blanks} 词未填，将作为错词圈出。确认提交？`)) return;
  const ai=judge.active() && filled.length>0;
  const problem=document.querySelector('#problem'), header=document.querySelector('header');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),90000);
  app.inert=header.inert=true;
  problem.textContent=ai?'AI 正在批改整页，请稍候…':'';
  try {
    const grades=ai?await judge.grade(filled,controller.signal,reverse):Object.fromEntries(filled.map(x=>[x.id,localGrade(x)]));
    s.responses=Object.fromEntries(items.map(x=>[x.id,normalize(x.answer)?x.answer:'']));
    s.grades=grades;
    s.marked=s.list.filter(id=>(!grades[id] || grades[id].grade==='wrong') && !data.aliases?.[id]?.includes(s.responses[id]));
    s.checked=true;
    s.source=ai?'AI 批改':'本地核对';
    persist(); study();
  } catch(err) {
    problem.textContent=(controller.signal.aborted?'批改超时。':err instanceof TypeError?'请求失败，请检查网络、接口地址和跨域权限。':err.message)+' 答案已保留，可重试或切换到本地核对。';
  } finally {
    clearTimeout(timer); app.inert=header.inert=false;
  }
}
function toggleAlias(id,accept) {
  const text=session.responses?.[id];
  if (!text || !/[\p{L}\p{N}]/u.test(text)) return;
  const aliases=(data.aliases ||= {})[id] ||= [];
  if (accept) {
    if (!confirm(`以后「${reverse?words[id-1].meaning:words[id-1].word}」也接受「${text}」？仅保存到本浏览器。`)) return;
    aliases.push(text);
  } else data.aliases[id]=aliases.filter(x=>x!==text);
  session.marked=session.marked.filter(n=>n!==id);
  if (!accept && session.grades[id]?.grade==='wrong') session.marked.push(id);
  persist(); study();
  document.querySelector('#w'+id).scrollIntoView({block:'center'});
}
function advance() {
  const s=session;
  if (s.phase!=='preview' && !s.checked) return;
  s.checked=false;
  s.grades={};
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
    ${difficult.length?'<h2>本次圈词</h2>'+difficult.map(([id,n])=>`<div class="line"><span>${escapeHTML(words[id-1].word)} · ${escapeHTML(words[id-1].meaning)}</span><small>× ${n}</small></div>`).join(''):''}`);
}
function speak(id) {
  if (!window.speechSynthesis) return alert('当前浏览器不支持朗读。');
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(words[id-1].word);
  u.lang=library.active().lang;
  speechSynthesis.speak(u);
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-act]');
  if (!btn) return;
  const n=Number(btn.dataset.n);
  switch(btn.dataset.act) {
    case 'home': home(); break;
    case 'index': home(page); break;
    case 'diagnose': library.assess(true); break;
    case 'filter': library.assess(false); break;
    case 'direction': library.changeDirection(btn.dataset.dir); break;
    case 'order': library.changeOrder(btn.dataset.mode); break;
    case 'setup': setup(n || undefined); break;
    case 'preset': {
      const size = document.querySelector('#size');
      size.value=n;
      size.oninput();
      break;
    }
    case 'sample': sample(); break;
    case 'choose':
      data.size=n;
      if(mode==='topics') topicPages=topics.pages(library.active(),n);
      book=data.books[n] ||= {passes:{},sessions:{}};
      save(); home(); break;
    case 'open': openPage(n); break;
    case 'reset': if(confirm('重新开始本页？本次圈词将清除，历史通关记录保留。')) openPage(page,true); break;
    case 'accept': toggleAlias(n,true); break;
    case 'forget': toggleAlias(n,false); break;
    case 'check': checkPage(); break;
    case 'advance': advance(); break;
    case 'speak': speak(n); break;
  }
});
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden && screen==='home') { const y=scrollY; home(); window.scrollTo(0,y); }
});
const guide=document.querySelector('#guide');
document.querySelector('#tutorial').onclick=()=>{ if (!guide.open) guide.showModal(); };
document.querySelector('#guideClose').onclick=()=>guide.close();
document.querySelector('#guideGo').onclick=()=>{ guide.close(); setup(); };
document.querySelector('#guideShelf').onclick=()=>{ guide.close(); document.querySelector('#shelf').click(); };
library.start();
