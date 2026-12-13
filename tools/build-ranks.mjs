// node tools/build-ranks.mjs ecdict.csv > studio/ranks.js
// Same pinned ECDICT CSV and MIT license as tools/build-presets.mjs.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import Papa from '../studio/vendor/papaparse.min.js';
const input=fs.readFileSync(process.argv[2]);
const hash=createHash('sha1').update(`blob ${input.length}\0`).update(input).digest('hex');
if(hash!=='0e527e22e0e0d22f012b0ed251a8dddd5891773b') throw Error('Unexpected ECDICT revision');
const words=new Set(JSON.parse(fs.readFileSync('vocabulary.js','utf8').split(' = ')[1].trim().replace(/;$/,'')).map(x=>x.word.toLowerCase()));
for(const line of fs.readFileSync('studio/presets.js','utf8').split('\n')) if(line.startsWith('[')) words.add(JSON.parse(line.replace(/,$/,''))[1].toLowerCase());
const freq=new Map();
for(const line of input.toString('utf8').split(/\r?\n/)) {
  const word=line.slice(0,line.indexOf(',')).toLowerCase();
  if(!words.has(word)) continue;
  const row=Papa.parse(line,{delimiter:','}).data[0];
  const rank=Number(row[8]); // BNC rank; absent is unknown, not evidence of difficulty.
  if(rank>0 && (!freq.has(word)||rank<freq.get(word))) freq.set(word,rank);
}
console.error(freq.size,words.size);
console.log('// BNC ranks via ECDICT, MIT. See vendor/ECDICT-LICENSE.txt.');
console.log('const bookRanks = new Map('+JSON.stringify([...freq])+');');
