'use strict';
const topics=(()=>{
  const lookup=new Map();
  const titles=Object.keys(topicGroups);
  for(const title of titles) for(const term of topicGroups[title]) lookup.set(term,title);
  const cache=new WeakMap();
  function groups(record) {
    if(cache.has(record)) return cache.get(record);
    if(!record.lang?.startsWith('en')) return [];
    const buckets=new Map(titles.map(title=>[title,[]]));
    for(const word of record.words) {
      const title=lookup.get(word.word.trim().toLowerCase())||'通用词汇';
      buckets.get(title).push(word);
    }
    // Sort inside each topic by frequency band, keeping a stable mixed order inside each band.
    const result=[...buckets].filter(([,items])=>items.length).map(([title,items])=>({title,ids:diagnostic.units(items)}));
    cache.set(record,result);
    return result;
  }
  function pages(record,size) {
    const list=[];
    for(const group of groups(record)) {
      for(let i=0;i<group.ids.length;i+=size) {
        list.push({title:group.title,first:i===0,total:group.ids.length,ids:group.ids.slice(i,i+size)});
      }
    }
    return list;
  }
  return {groups,pages};
})();
