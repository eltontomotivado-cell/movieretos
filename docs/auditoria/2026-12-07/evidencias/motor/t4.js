const A=require('./h.js');
const play=A.FILMS.filter(f=>!A.RETIRED.has(f.id));
const out={};
for(const f of play){ for(const sep of [',', ' (', '.', '!','?']){ const i=f.t.indexOf(sep); if(i>2){ const g=f.t.slice(0,i); const r=A.matchTitle(g,f.id); (out[r]=out[r]||[]).push(`${f.id} "${f.t}" <- "${g}"`);} } }
for(const k in out) console.log(k,out[k].length,out[k].slice(0,25));
// subtitle-only guesses for colon titles
let sub=[];for(const f of play){const m=/^(.*?)(?:\s*:\s*)(.+)$/.exec(f.t); if(m){const r=A.matchTitle(m[1],f.id); if(r==='no') sub.push(`${f.id} "${f.t}" main "${m[1]}" => no`);}}
console.log('main-part rejected',sub.length,sub.slice(0,20));
