'use strict';
// Original practice material, grouped by approximate difficulty rather than certified CEFR levels.
const diagnostic = (()=>{
  const bands = ['A1','A2','B1','B2','C1','C2'];
  const groups = [
    ['water 水','bread 面包','window 窗户','chair 椅子','garden 花园','family 家庭','morning 早晨','sister 姐妹',
     'open 打开','drink 喝','write 写','buy 购买','sleep 睡觉','eat 吃','read 阅读','help 帮助'],
    ['ticket 票','weather 天气','guest 客人','journey 旅程','neighbor 邻居','address 地址','station 车站','medicine 药物',
     'borrow 借入','invite 邀请','arrive 到达','forget 忘记','repair 修理','describe 描述','return 返回','choose 选择'],
    ['advantage 优势','purpose 目的','permission 许可','behavior 行为','decision 决定','experience 经验','environment 环境','solution 解决办法',
     'improve 改善','suggest 建议','avoid 避免','compare 比较','discover 发现','reduce 减少','explain 解释','achieve 实现'],
    ['evidence 证据','outcome 结果','priority 优先事项','assumption 假设','impact 影响','approach 方法','estimate 估计值','revenue 收入',
     'assess 评估','justify 证明合理','establish 建立','interpret 解读','maintain 维持','obtain 获得','distinguish 区分','contribute 贡献'],
    ['incentive 激励因素','consensus 共识','constraint 限制条件','credibility 可信度','ambiguity 歧义','discrepancy 不一致之处','implication 潜在影响','bias 偏差',
     'empirical 基于实证的','preliminary 初步的','arbitrary 任意的','inherent 固有的','plausible 貌似合理的','negligible 微不足道的','coherent 连贯的','implicit 含蓄的'],
    ['equivocal 模棱两可的','meticulous 一丝不苟的','perfunctory 敷衍的','tenuous 薄弱的','incontrovertible 无可争辩的','incongruous 不协调的','ostensible 表面上的','prescient 有先见之明的',
     'corroborate 佐证','obfuscate 使晦涩难懂','exacerbate 加剧','circumvent 规避','repudiate 断然否认','scrutinize 仔细审查','preclude 排除可能性','extrapolate 外推']
  ];
  const bank=groups.flatMap((group,b)=>group.map((item,i)=>{
    const [word,meaning]=item.split(' ');
    const pos=b===5?(i<8?'adj.':'v.'):(i<8?'n.':b===4?'adj.':'v.');
    return {word,meaning,pos,id:b*16+i+1,band:b};
  }));
  function shuffle(array) {
    for (let i=array.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [array[i],array[j]]=[array[j],array[i]];
    }
    return array;
  }
  const key=id=>'yuwen-studio.screen.v1.'+(id||'diagnostic');
  function run(source,{frame,shelf,create}) {
    const root=document.querySelector('#library');
    const find=id=>root.querySelector('#'+id);
    const words=source?.words||bank;
    const title=source?'快速筛词':'英语词汇摸底';
    const storageKey=key(source?.id);
    let state;
    try { state=JSON.parse(localStorage.getItem(storageKey)); } catch {}
    function save() {
      try { localStorage.setItem(storageKey,JSON.stringify(state)); }
      catch { find('libError').textContent='无法保存筛词进度，关闭后将丢失。'; }
    }
    function reset() {
      const order=source?words.map(w=>w.id):shuffle(bands.flatMap((_,i)=>shuffle(bank.filter(w=>w.band===i)).slice(0,5).map(w=>w.id)));
      state={order,answers:[]};
      save(); question();
    }
    function intro() {
      const n=state?.answers.length||0;
      frame(title,`<p>${source?`《${escapeHTML(source.title)}》· ${words.length} 条。按原顺序筛选，可随时查看已答部分。选项从本书抽取，若有歧义可在结果中调整。`:'从 96 个练习词中按难度抽取 30 题，约 5 分钟。请选出最合适的中文释义。'}</p>
        <p>不确定就选「不知道」。在本机判分，不调用 AI，不改变原书进度。${source?'':'难度分档仅供选词，不是正式 CEFR 测评，不能预测考试分数。'}</p>
        <button class="primary wide" id="begin">${n?(n===state.order.length?'查看结果':`继续 · 已答 ${n} / ${state.order.length}`):'开始 →'}</button>
        ${n?'<button id="restart">重新开始</button>':''}<button id="returnShelf">返回书架</button>`);
      find('begin').onclick=()=>n?question():reset();
      if(n) find('restart').onclick=()=>{ if(confirm('清除本次筛选结果并重新开始？已生成的词书不受影响。')) reset(); };
      find('returnShelf').onclick=shelf;
    }
    function question() {
      const i=state.answers.length,total=state.order.length;
      if (i===total) return report();
      const target=words[state.order[i]-1];
      const pool=source?words:bank.filter(w=>w.band===target.band && w.pos===target.pos);
      const options=[target];
      // Random distractors without shuffling a whole 10,000-entry book per question.
      const offset=Math.floor(Math.random()*pool.length);
      for (let k=-12;k<pool.length && options.length<4;k++) {
        const w=pool[k<0?Math.floor(Math.random()*pool.length):(k+offset)%pool.length];
        if (!options.some(o=>o.word===w.word || o.meaning===w.meaning)) options.push(w);
      }
      if(options.length===1 && source) {
        const alternate=pool.find(w=>w.meaning!==target.meaning);
        if(alternate) options.push(alternate);
      }
      frame(title,`<div class="line key"><span>第 ${i+1} / ${total} 题</span><span>自动保存</span></div>
        <div class="track"><i style="width:${100*i/total}%"></i></div>
        <h1 class="prompt">${escapeHTML(target.word)} <small>${escapeHTML(target.pos||'')}</small></h1>
        <div class="options">${shuffle(options).map(w=>`<button data-choice="${w.id}">${escapeHTML(w.meaning)}</button>`).join('')}<button data-choice="0">不知道</button></div>
        <div class="line"><button id="returnShelf">保存并退出</button>${source&&i?'<button id="partial">查看已答结果</button>':''}</div>`);
      root.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{
        if (state.answers.length!==i) return;
        state.answers.push(Number(btn.dataset.choice));
        save(); question();
      });
      find('returnShelf').onclick=shelf;
      if (find('partial')) find('partial').onclick=report;
    }
    function report() {
      const asked=state.order.slice(0,state.answers.length);
      const missed=asked.filter((id,i)=>id!==state.answers[i]);
      const known=new Set(asked), wrong=new Set(missed);
      const scores=bands.map((_,i)=>asked.filter(id=>words[id-1].band===i && !wrong.has(id)).length);
      const focus=bands.filter((_,i)=>scores[i]<4);
      const extra=source?[]:bank.filter(w=>!known.has(w.id)&&scores[w.band]<4);
      const chart=source?'':bands.map((level,i)=>`<div class="score-band"><b>${level}</b><div class="track"><i style="width:${scores[i]*20}%"></i></div><span>${scores[i]} / 5</span></div>`).join('');
      frame('筛选结果',`<h1>${asked.length-missed.length} / ${asked.length} 正确</h1>${chart}
        <p>${source?'仅统计已答内容，未答题目不会被当成错词。':(focus.length?`建议练习 ${focus.join('、')}（每档答对不足 4 题）。`:'各档均至少答对 4 题。')+'每档仅 5 道识别题，不代表综合英语水平。'}</p>
        ${extra.length?`<label><input type="checkbox" id="extend" checked>加入建议档未测的 ${extra.length} 词</label>`:''}
        <button class="primary wide" id="make"></button>
        <div class="line"><button id="again">${asked.length<state.order.length?'继续筛选':'重新测一次'}</button><button id="returnShelf">返回书架</button></div>
        ${missed.length?`<h2>待复习 · ${missed.length}</h2><p>取消勾选可从新词书中排除。</p><div id="mistakes"></div>`:'<p>本次没有错词。</p>'}`);
      const chosen=new Set(missed);
      const extend=find('extend'),make=find('make');
      function refresh() {
        const n=chosen.size+(extend?.checked?extra.length:0);
        make.hidden=!n;
        make.textContent=`生成个人词书 · ${n} 条`;
      }
      if (extend) extend.onchange=refresh;
      refresh();
      function draw(start) {
        const batch=missed.slice(start,start+40);
        for (const id of batch) {
          const w=words[id-1];
          const label=document.createElement('label');
          label.className='mistake';
          label.innerHTML=`<input type="checkbox" checked><span>${escapeHTML(w.word)} · ${escapeHTML(w.meaning)}</span>`;
          label.querySelector('input').onchange=e=>{ if(e.target.checked) chosen.add(id); else chosen.delete(id); refresh(); };
          find('mistakes').append(label);
        }
        if (start+batch.length<missed.length) {
          const more=document.createElement('button'); more.textContent='查看更多';
          more.onclick=()=>{ more.remove(); draw(start+batch.length); };
          find('mistakes').append(more);
        }
      }
      if (missed.length) draw(0);
      make.onclick=async()=>{
        const selected=new Set(chosen);
        if (extend?.checked) extra.forEach(w=>selected.add(w.id));
        const list=words.filter(w=>selected.has(w.id)).map(({word,meaning,pos},i)=>({word,meaning,pos,id:i+1}));
        make.disabled=true;
        try { await create({title:`${source?.title||'英语摸底'} · 精练 ${list.length} 词`,lang:source?.lang||'en-GB',words:list},make); }
        catch { make.disabled=false; find('libError').textContent='保存失败，请检查浏览器存储权限。'; }
      };
      find('again').onclick=()=>asked.length<state.order.length?question():reset();
      find('returnShelf').onclick=shelf;
    }
    intro();
  }
  return {run,key};
})();
