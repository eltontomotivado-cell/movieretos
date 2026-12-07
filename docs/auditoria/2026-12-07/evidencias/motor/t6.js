const A=require('./h.js'); const r=require('/home/user/movieretos/public/reto.json');
console.log('start',r.start,'days',r.neon.length, 'end', new Date(Date.UTC(...r.start.split('-').map((x,i)=>i==1?x-1:+x))+ (r.neon.length-1)*864e5).toISOString().slice(0,10));
const ret=r.neon.map((id,i)=>[i,id]).filter(([i,id])=>A.RETIRED.has(id)||!A.BY_ID[id]); console.log('retired/missing neon',ret.length,ret.slice(0,5));
const rd=r.duel.filter(d=>d.some(id=>A.RETIRED.has(id))); console.log('retired duel',rd.length);
const seen={};let rep=0; r.neon.forEach((id,i)=>{ if(seen[id]!=null && i-seen[id]<365) rep++; seen[id]=i;}); console.log('repeats within 365d',rep);
const lens=r.neon.map(id=>A.rtTotal(A.BY_ID[id])); console.log('min/max letters',Math.min(...lens),Math.max(...lens));
// titles where letters counted >0 only digits?
const play=A.FILMS.filter(f=>!A.RETIRED.has(f.id)); console.log('short titles',play.filter(f=>A.rtTotal(f)<=3).map(f=>f.t));
