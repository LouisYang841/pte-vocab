'use strict';
const diagnostic=(()=>{
  // Frequency is a proxy for familiarity, not a CEFR score. Unranked words are never inferred.
  const labels=['核心','常用','进阶','拓展','低频','未分档'];
  const limits=[1000,2500,5000,10000,Infinity];
  const band=w=>{
    const rank=bookRanks.get(w.word.toLowerCase());
    return rank ? limits.findIndex(limit=>rank<=limit) : 5;
  };
  function hash(word) {
    let h=2166136261;
    for (const c of word) h=Math.imul(h^c.codePointAt(0),16777619);
    return h>>>0;
  }
  function units(words) {
    // Only change presentation order; word IDs still refer to the original list.
    return words.map(w=>({id:w.id,b:band(w),h:hash(w.word)}))
      .sort((a,b)=>a.b-b.b || a.h-b.h || a.id-b.id).map(w=>w.id);
  }
  function shuffle(arr) {
    for (let i=arr.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
    return arr;
  }
  const key=(id,sample=false,reverse=false)=>`yuwen-studio.${sample?'sample':'screen'}.v1.${id}${reverse?'.zh-en':''}`;
  function run(source,{sample,reverse,frame,shelf,create}) {
    const root=document.querySelector('#library');
    const find=id=>root.querySelector('#'+id);
    const words=source.words, title=sample?'本书摸底':'逐词筛选';
    const groups=labels.map(()=>[]);
    for(const w of words) groups[band(w)].push(w);
    const ranked=source.lang.startsWith('en') && groups.slice(0,5).some(g=>g.length>=6);
    const storageKey=key(source.id,sample,reverse);
    let state;
    try { state=JSON.parse(localStorage.getItem(storageKey)); } catch {}
    function save() {
      try { localStorage.setItem(storageKey,JSON.stringify(state)); }
      catch { find('libError').textContent='无法保存筛选进度，关闭后将丢失。'; }
    }
    function reset() {
      let order=words.map(w=>w.id);
      if(sample) {
        const picked=ranked?groups.slice(0,5).flatMap(g=>shuffle([...g]).slice(0,6).map(w=>w.id)):[];
        const used=new Set(picked);
        order=shuffle([...picked,...shuffle(order.filter(id=>!used.has(id))).slice(0,30-picked.length)]);
      }
      state={order,answers:[]};
      question(); save();
    }
    function intro() {
      const n=state?.answers.length||0;
      frame(title,`<h2>${escapeHTML(source.title)}</h2>
        <p>${sample?`从本书 ${words.length} 条中抽测 ${Math.min(30,words.length)} 题。${ranked?'按英语词频分档。某档至少测 6 题且全对，才建议跳过该档未测词。未分档的词不会被推断为已掌握。':'只剔除本次答对的词，不推断其他词。'}`:'按原书顺序逐条筛选，可随时用已答部分生成精练本。'}</p>
        <p>不确定请选择「不知道」。本机判分，不调用 AI，不更改原书。结果只用于筛词，不代表英语等级。</p>
        <button class="primary wide" id="begin">${n?(n===state.order.length?'查看结果':`继续 · 已答 ${n} / ${state.order.length}`):'开始 →'}</button>
        ${n?'<button id="restart">重新开始</button>':''}<button id="returnShelf">返回本书</button>`);
      find('begin').onclick=()=>n?question():reset();
      if(n) find('restart').onclick=()=>{ if(confirm('重新开始筛选？已生成的词书不受影响。')) reset(); };
      find('returnShelf').onclick=shelf;
    }
    function question() {
      const i=state.answers.length,total=state.order.length;
      if(i===total) return report();
      const target=words[state.order[i]-1];
      const options=[target];
      const group=groups[band(target)];
      for(const pool of sample && ranked?[group,words]:[words]) {
        const offset=Math.floor(Math.random()*pool.length);
        for(let k=-12;k<pool.length && options.length<4;k++) {
          const w=pool[k<0?Math.floor(Math.random()*pool.length):(offset+k)%pool.length];
          if(!options.some(o=>o.word===w.word || o.meaning===w.meaning)) options.push(w);
        }
      }
      if(options.length===1) options.push(words.find(w=>reverse?w.word!==target.word:w.meaning!==target.meaning));
      frame(title,`<div class="line key"><span>第 ${i+1} / ${total} 题</span><span>自动保存</span></div>
        <div class="track"><i style="width:${100*i/total}%"></i></div>
        <h1 class="prompt">${escapeHTML(reverse?target.meaning:target.word)} <small>${escapeHTML(target.pos||'')}</small></h1>
        <div class="options">${shuffle(options).map(w=>`<button data-choice="${w.id}">${escapeHTML(reverse?w.word:w.meaning)}</button>`).join('')}<button data-choice="0">不知道</button></div>
        <div class="line"><button id="returnShelf">保存并退出</button>${!sample&&i?'<button id="partial">查看已答结果</button>':''}</div>`);
      root.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{
        if(state.answers.length!==i) return;
        state.answers.push(Number(btn.dataset.choice));
        question(); save();
      });
      find('returnShelf').onclick=shelf;
      if(find('partial')) find('partial').onclick=report;
    }
    function report() {
      const asked=state.order.slice(0,state.answers.length);
      const missed=asked.filter((id,i)=>id!==state.answers[i]);
      const tested=new Set(asked),wrong=new Set(missed);
      const chosen=new Set(missed);
      const tiers=groups.map((group,b)=>{
        const seen=group.filter(w=>tested.has(w.id));
        const right=seen.filter(w=>!wrong.has(w.id)).length;
        const rest=group.filter(w=>!tested.has(w.id));
        const skip=ranked && b<5 && seen.length>=6 && right===seen.length;
        if(sample && !skip) rest.forEach(w=>chosen.add(w.id));
        return {seen,right,rest,skip};
      });
      const chart=sample&&ranked?tiers.map(({seen,right,rest,skip},b)=>{
        if(!seen.length && !rest.length) return '';
        return `<div class="tier"><div class="line"><b>${labels[b]}</b><small>${seen.length?`${right} / ${seen.length} 正确`:'未抽测'}</small></div>
          ${rest.length?`<label><input type="checkbox" data-keep="${b}" ${skip?'':'checked'}>保留 ${rest.length} 个未测词</label>
          <details><summary>查看词例${skip?' · 建议跳过':''}</summary><small>${rest.slice(0,10).map(w=>escapeHTML(w.word)).join(' · ')}</small></details>`:''}</div>`;
      }).join(''):'';
      frame('筛选结果',`<h2>${escapeHTML(source.title)}</h2><h1>${asked.length-missed.length} / ${asked.length} 正确</h1>${chart}
        <p>${sample?'已剔除答对的词。勾选的未测词和错词会进入精练本，原书不会被删改。':'仅统计已答内容，未答词不会被当成错词。'}</p>
        <button class="primary wide" id="make"></button><p id="empty"></p>
        <div class="line"><button id="again">${asked.length<state.order.length?'继续筛选':'重新测一次'}</button><button id="returnShelf">返回本书</button></div>
        ${missed.length?`<h2>待复习 · ${missed.length}</h2><p>取消勾选可从新词书中排除。</p><div id="mistakes"></div>`:'<p>本次没有错词。</p>'}`);
      const make=find('make');
      function refresh() {
        make.hidden=!chosen.size;
        find('empty').textContent=chosen.size?'':'当前没有要加入的词。可调整上方筛选或返回原书。';
        make.textContent=`生成个人词书 · ${chosen.size} 条`;
      }
      root.querySelectorAll('[data-keep]').forEach(input=>input.onchange=()=>{
        for(const w of tiers[Number(input.dataset.keep)].rest) {
          if(input.checked) chosen.add(w.id); else chosen.delete(w.id);
        }
        refresh();
      });
      refresh();
      function draw(start) {
        const batch=missed.slice(start,start+40);
        for(const id of batch) {
          const w=words[id-1];
          const label=document.createElement('label');
          label.className='mistake';
          label.innerHTML=`<input type="checkbox" checked><span>${escapeHTML(w.word)} · ${escapeHTML(w.meaning)}</span>`;
          label.querySelector('input').onchange=e=>{ if(e.target.checked) chosen.add(id); else chosen.delete(id); refresh(); };
          find('mistakes').append(label);
        }
        if(start+batch.length<missed.length) {
          const more=document.createElement('button'); more.textContent='查看更多';
          more.onclick=()=>{ more.remove(); draw(start+batch.length); };
          find('mistakes').append(more);
        }
      }
      if(missed.length) draw(0);
      make.onclick=async()=>{
        const list=words.filter(w=>chosen.has(w.id)).map(({word,meaning,pos},i)=>({word,meaning,pos,id:i+1}));
        make.disabled=true;
        try { await create({title:`${source.title} · 精练 ${list.length} 词`,lang:source.lang,words:list},make); }
        catch { make.disabled=false; find('libError').textContent='保存失败，请检查浏览器存储权限。'; }
      };
      find('again').onclick=()=>asked.length<state.order.length?question():reset();
      find('returnShelf').onclick=shelf;
    }
    intro();
  }
  return {run,key,units,band,labels};
})();
