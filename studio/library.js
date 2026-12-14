'use strict';
const library = (() => {
  const dialog=document.querySelector('#library');
  const builtIn={id:'pte',title:'PTE Vocabulary',lang:'en-GB',words:window.VOCABULARY};
  const presets=new Map([[builtIn.id,builtIn]]);
  const sourceUrl='https://github.com/skywind3000/ECDICT/tree/39cfb9672c0906b63569e0453c2e6abfb9ab182a';
  // Keep the PTE book usable even if a stale service or browser cache misses the data file.
  if (typeof examEntries!=='undefined') {
    for (const [id,title,mask] of [['ielts','IELTS · 雅思',1],['cet4','CET-4 · 大学英语四级',2],['cet6','CET-6 · 大学英语六级',4]]) {
      const words=examEntries.filter(([flags])=>flags&mask)
        .map(([,word,pos,meaning],i)=>({id:i+1,word,pos,meaning}));
      presets.set(id,{id,title,lang:'en-GB',words,ecdict:true});
    }
  }
  const currentKey='yuwen-studio.active.v1';
  const suffix={original:'',units:'.units1',topics:'.topics1'};
  function order(id) {
    try {
      const mode=localStorage.getItem('yuwen-studio.order.'+id);
      if (Object.hasOwn(suffix,mode)) return mode;
      if (localStorage.getItem(`yuwen-studio.progress.v1.${id}`)) return 'original';
    } catch {}
    return presets.has(id)?'units':'original';
  }
  const directionKey=id=>'yuwen-studio.direction.'+id;
  function bilingual(record) {
    if(presets.has(record.id)) return true;
    const sample=record.words.slice(0,20);
    return record.lang.startsWith('en') && sample.filter(w=>/[a-z]/i.test(w.word) && !/\p{Script=Han}/u.test(w.word) && /\p{Script=Han}/u.test(w.meaning)).length>sample.length/2;
  }
  function reverse(record) {
    if(!bilingual(record)) return false;
    try { return localStorage.getItem(directionKey(record.id))!=='forward'; } catch { return true; }
  }
  function changeDirection(value) {
    if (!bilingual(active) || reverse(active)===(value==='reverse')) return;
    try { localStorage.setItem(directionKey(active.id),value); }
    catch { warning.textContent='无法保存学习方向。'; return; }
    activate(active);
  }
  const progressKey=(record,mode=order(record.id),rev=reverse(record))=>`yuwen-studio.progress.v1.${record.id}${suffix[mode]}${rev?'.zh-en':''}`;
  function changeOrder(mode) {
    if (!Object.hasOwn(suffix,mode) || mode===order(active.id)) return;
    try { localStorage.setItem('yuwen-studio.order.'+active.id,mode); }
    catch { warning.textContent='无法保存排列设置。'; return; }
    activate(active);
  }
  let active=builtIn;
  const $=id=>dialog.querySelector('#'+id);
  const clean=x=>typeof x==='string'||typeof x==='number'?String(x).trim():'';
  function storage(action,arg) {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('yuwen-library',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('books',{keyPath:'id'});
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const tx=db.transaction('books',action==='get'||action==='getAll'?'readonly':'readwrite');
        const store=tx.objectStore('books');
        const result=action==='getAll'?store.getAll():store[action](arg);
        tx.oncomplete=()=>resolve(result.result);
        tx.onabort=()=>reject(tx.error);
        db.close();
      };
    });
  }
  function activate(record) {
    active=record;
    try { localStorage.setItem(currentKey,record.id); } catch {}
    if (dialog.open) dialog.close();
    loadBook(record,progressKey(record));
  }
  async function start() {
    let last,id;
    try {
      id=localStorage.getItem(currentKey);
      if (id) last=presets.get(id) || await storage('get',id);
    } catch { warning.textContent='暂时无法读取上次的词书。'; }
    activate(last||builtIn);
    if (!id) shelf();
  }
  function frame(title,body) {
    dialog.innerHTML=`<div class="line"><h2>${title}</h2><button id="dismiss">关闭</button></div>${body}<p id="libError" role="alert"></p>`;
    $('dismiss').onclick=()=>dialog.close();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  }
  const error=text=>{ $('libError').textContent=text; };
  function download(filename,content,type) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([content],{type}));
    a.download=filename;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function assess(sample) {
    const record=active;
    diagnostic.run(record,{sample,reverse:reverse(record),frame,shelf:()=>dialog.close(),create:async (values,control)=>{
      if (order(record.id)==='units') {
        const list=values.words;
        values.words=diagnostic.units(list).map((id,i)=>({...list[id-1],id:i+1}));
      }
      const created={...values,id:crypto.randomUUID(),created:Date.now(),ecdict:!!record?.ecdict};
      await storage('add',created);
      if(bilingual(record)) {
        try { localStorage.setItem(directionKey(created.id),reverse(record)?'reverse':'forward'); } catch {}
      }
      if (order(record.id)==='topics' && topics.groups(created).length>1) {
        try { localStorage.setItem('yuwen-studio.order.'+created.id,'topics'); } catch {}
      }
      if (dialog.open && control.isConnected) activate(created);
    }});
  }
  function addCard(record) {
    const {id,title,words}=record;
    const preset=presets.has(id);
    let summary=`${words.length.toLocaleString('en-US')} 条`;
    try {
      const state=JSON.parse(localStorage.getItem(progressKey(record)));
      if (state?.size) {
        const total=order(id)==='topics'?topics.pages(record,state.size).length:Math.ceil(words.length/state.size);
        summary+=` · 通关 ${Object.keys(state.books[state.size].passes).length}/${total} 页`;
      }
    } catch {}
    const card=document.createElement('div');
    card.className='book-card'+(active.id===id?' current':'');
    if (preset) card.dataset.preset=id;
    card.innerHTML=`<button class="open-book"><strong>${escapeHTML(title)}</strong><small>${summary} · ${preset?'内置':'自建'}${id===active.id?' · 当前':''}</small></button><div class="line"><button class="export">导出 JSON</button>${preset?'':'<button class="remove">删除</button>'}</div>`;
    card.querySelector('.open-book').onclick=()=>activate(record);
    card.querySelector('.export').onclick=async()=>{
      const out={title,lang:record.lang,words};
      if (record.ecdict) {
        try {
          const response=await fetch('vendor/ECDICT-LICENSE.txt');
          if (!response.ok) throw Error();
          out.source=sourceUrl;
          out.license=await response.text();
        } catch { return error('未能加载 ECDICT 许可，请联网后重试导出。'); }
      }
      download(title+'.json',JSON.stringify(out,null,2),'application/json');
    };
    if (!preset) card.querySelector('.remove').onclick=async()=>{
      if (!confirm(`删除《${title}》及其全部本机进度？此操作无法撤销。`)) return;
      try {
        await storage('delete',id);
        for(const rev of [true,false]) {
          for(const mode of Object.keys(suffix)) localStorage.removeItem(progressKey(record,mode,rev));
          localStorage.removeItem(diagnostic.key(id,false,rev));
          localStorage.removeItem(diagnostic.key(id,true,rev));
        }
        localStorage.removeItem(directionKey(id));
        localStorage.removeItem('yuwen-studio.order.'+id);
        if (active.id===id) activate(builtIn); else shelf();
      } catch { error('删除失败，请检查浏览器存储。'); }
    };
    $('books').append(card);
  }
  async function shelf() {
    frame('我的书架',`<p>这是独立的多词书版，不影响原 PTE 版。每本书的进度和热度单独保存。词书仅保存在本浏览器，JSON 导出不含进度。</p>
      <p>先选一本书，再按本书词汇摸底，或直接开始学习。</p>
      <button id="addBook" class="wide primary">＋ 导入词书</button><div id="books"></div>
      <p>雅思、四级和六级为 <a href="${sourceUrl}" target="_blank" rel="noopener">ECDICT</a> 标签选词，释义已精简，非官方完整考纲。<a href="vendor/ECDICT-LICENSE.txt" target="_blank" rel="noopener">MIT 许可</a></p>`);
    const list=$('books');
    $('addBook').onclick=importForm;
    presets.forEach(addCard);
    try {
      const books=await storage('getAll');
      if ($('books')===list) books.sort((a,b)=>b.created-a.created).forEach(addCard);
    } catch { if ($('books')===list) error('无法读取自定义词书，请允许本地存储。'); }
  }
  const aliases=[['word','english','单词','英文','题目','term','front','question','词汇'],['meaning','中文','释义','中文释义','翻译','translation','definition','answer','答案','back'],['pos','词性','part of speech']];
  function detect(headers) {
    return aliases.map(names=>headers.findIndex(h=>names.includes(clean(h).toLowerCase())));
  }
  async function readFile(file) {
    if (!file || file.size>5*1024*1024) throw Error('请选择 5 MB 以内的词库文件。');
    const ext=file.name.split('.').pop().toLowerCase();
    let rows,title=file.name.replace(/\.[^.]+$/,''),lang='en-GB',fixed=false,ecdict=false;
    if (ext==='xlsx') {
      try { rows=await readXlsxFile(file); } catch { throw Error('无法读取 Excel，请另存为 .xlsx 或 UTF-8 CSV。'); }
    } else if (ext==='json') {
      let obj;
      try { obj=JSON.parse(await file.text()); } catch { throw Error('JSON 格式不正确。'); }
      rows=Array.isArray(obj)?obj:obj?.words;
      if (!Array.isArray(rows)) throw Error('JSON 需要数组，或包含 words 数组的对象。');
      ecdict=obj.source===sourceUrl;
      title=clean(obj.title)||title;
      lang=clean(obj.lang)||lang;
      if (rows.length && rows.every(r=>r && typeof r==='object' && !Array.isArray(r))) {
        const keys=[...new Set(rows.flatMap(Object.keys))];
        if (keys.length>100 || rows.length>10000) throw Error('最多支持 100 列、10,000 条。');
        rows=[keys,...rows.map(r=>keys.map(k=>Object.hasOwn(r,k)?r[k]:''))];
        fixed=true;
      }
    } else if (['csv','tsv'].includes(ext)) {
      const result=Papa.parse(await file.text(),{delimiter:ext==='tsv'?'\t':'',delimitersToGuess:[',','\t',';'],skipEmptyLines:'greedy'});
      if (result.errors.some(e=>e.type==='Quotes')) throw Error('CSV 引号不完整，请检查文件。');
      rows=result.data;
    } else throw Error('请选择 CSV、TSV、XLSX 或 JSON 文件。');
    if (!rows.every(Array.isArray)) throw Error('每条数据需使用相同的数组或对象格式。');
    rows=rows.filter(r=>r.some(clean));
    if (!rows.length || !rows.some(r=>r.length>=2)) throw Error('未找到两列数据，请检查题目和答案列。');
    if (rows.length>10001 || rows.some(r=>r.length>100)) throw Error('最多支持 100 列、10,000 条。');
    return {rows,title,lang,fixed,ecdict};
  }
  function importForm() {
    frame('导入词书',`<p>CSV / TSV（UTF-8）、Excel（.xlsx 首张表）或 JSON，最大 5 MB。至少两列：题目、答案。多项答案可用分号隔开。</p>
      <button id="template" class="secondary">下载 CSV 示例</button>
      <input type="file" id="source" accept=".xlsx,.csv,.tsv,.json" aria-label="选择词库文件">
      <small>文件在本机解析。启用 AI 后，提交练习时才会向所选服务发送该轮内容。</small>
      <div id="mapping"></div><button id="back">‹ 返回书架</button>`);
    $('back').onclick=shelf;
    $('template').onclick=()=>download('example.csv','\ufeffword,meaning,pos\r\naccumulate,积累；累积,v.\r\ncurious,好奇的,adj.\r\n','text/csv;charset=utf-8');
    const source=$('source');
    source.onchange=async()=>{
      if (!source.files[0]) return;
      source.disabled=true;
      $('mapping').textContent='正在读取…'; error('');
      try {
        const parsed=await readFile(source.files[0]);
        if (source.isConnected) mapping(parsed);
      } catch (e) {
        if (source.isConnected) { $('mapping').textContent=''; error(e.message); }
      } finally { source.disabled=false; source.value=''; }
    };
  }
  function mapping({rows,title,lang,fixed,ecdict}) {
    const indices=detect(rows[0]);
    const cols=Math.max(...rows.map(r=>r.length));
    const fields=['question','meaning','pos'];
    $('mapping').innerHTML=`<label>词书名称<input id="title" maxlength="60"></label>
      <label>题目朗读语言<select id="lang"><option value="en-GB">英语（英）</option><option value="en-US">英语（美）</option><option value="ja-JP">日语</option><option value="zh-CN">中文</option><option value="ko-KR">韩语</option><option value="fr-FR">法语</option><option value="de-DE">德语</option><option value="es-ES">西班牙语</option><option value="off">不朗读</option></select></label>
      <label><input id="hasHeader" type="checkbox">首行是列名</label>
      ${fields.map((field,i)=>`<label>${['题目','答案','词性（选填）'][i]}<select id="${field}"></select></label>`).join('')}
      <h2 id="summary"></h2><div id="sampleRows"></div><button id="create" class="primary wide">确认导入</button>`;
    $('title').value=title.slice(0,60);
    if ([...$('lang').options].some(o=>o.value===lang)) $('lang').value=lang;
    const header=$('hasHeader');
    header.checked=fixed || indices.slice(0,2).every(i=>i>=0);
    header.disabled=fixed;
    let entries=[];
    function preview() {
      const [q,a,p]=fields.map(id=>Number($(id).value));
      entries=[];
      const seen=new Set();
      let invalid=0,duplicates=0;
      const distinct=q!==a && p!==q && p!==a;
      if (distinct) for (const r of rows.slice(Number(header.checked))) {
        const word=clean(r[q]),meaning=clean(r[a]),pos=clean(r[p]);
        if (!word||!meaning||word.length>300||meaning.length>300||pos.length>40) { invalid++; continue; }
        const key=JSON.stringify([word,meaning,pos]);
        if (seen.has(key)) { duplicates++; continue; }
        seen.add(key);
        entries.push({id:entries.length+1,word,meaning,pos});
      }
      $('summary').textContent=distinct?`预览 · ${entries.length} 条`:'请为每项选择不同的列';
      $('sampleRows').innerHTML=entries.slice(0,5).map(w=>`<div><b>${escapeHTML(w.word)}</b><span>${escapeHTML(w.pos)} ${escapeHTML(w.meaning)}</span></div>`).join('')+`<p>跳过 ${invalid} 条空缺或超长记录，${duplicates} 条重复记录。题目和答案各限 300 字。</p>`;
      $('create').disabled=!entries.length || entries.length>10000;
    }
    function populate() {
      fields.forEach((field,i)=>{
        const select=$(field);
        select.replaceChildren();
        if (i===2) select.add(new Option('无','-1'));
        for (let j=0;j<cols;j++) select.add(new Option(`第 ${j+1} 列 · ${clean(rows[0][j]).slice(0,30)}`,j));
        select.value=header.checked&&indices[i]>=0?indices[i]:[0,1,-1][i];
        select.onchange=preview;
      });
      preview();
    }
    header.onchange=populate;
    populate();
    $('create').onclick=async()=>{
      const name=$('title').value.trim();
      if (!name) return error('请填写词书名称。');
      const record={id:crypto.randomUUID(),title:name,lang:$('lang').value,words:entries,created:Date.now(),ecdict};
      const create=$('create'); create.disabled=true;
      try {
        await storage('add',record);
        if (dialog.open && create.isConnected) activate(record);
      } catch { create.disabled=false; error('保存失败，请检查浏览器的存储空间和权限。'); }
    };
  }
  document.querySelector('#shelf').onclick=shelf;
  dialog.addEventListener('close',()=>{ if (!dialog.open) dialog.replaceChildren(); });
  return {start,active:()=>active,assess,changeOrder,order,bilingual,reverse,changeDirection,isPreset:id=>presets.has(id)};
})();
