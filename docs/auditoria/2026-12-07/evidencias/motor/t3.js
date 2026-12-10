const A=require('./h.js');
const play=A.FILMS.filter(f=>!A.RETIRED.has(f.id));
let selfFail=[],cross=[],empty=[];
for(const f of play){ const r=A.matchTitle(f.t,f.id); if(r!=='ok') selfFail.push(f.id+' '+f.t+' => '+r); if(!A.normTitle(f.t)) empty.push(f.id);}
for(const f of play) for(const o of A.FILMS){ if(o.id===f.id) continue; const r=A.matchTitle(o.t,f.id); if(r==='ok') cross.push(`guess "${o.t}"(${o.id}${A.RETIRED.has(o.id)?' R':''}) accepted for ${f.id} "${f.t}"`);}
console.log('selfFail',selfFail.length,selfFail.slice(0,20));console.log('cross',cross.length,cross.slice(0,40));console.log('empty',empty);
// typo neighbors: guesses that are near another title
const tests=[['Alien','ro082'],['Aliens','ro082'],['alien el octavo','ro082'],['El octavo pasajero','ro082'],['Star Wars','az035'],['star wars 4','az035'],['Una nueva esperanza','az035'],['Batman','az023'],['El caballero oscuro','az023'],['It','am003'],['Eso','am003'],['Up','ro052'],['Upp','ro052'],['Matriz','az045'],['Matrx','az045'],['Titanc','az030'],['Tiburon','az006'],['the','az030'],['el','az030'],['la la','az030'],['','az030'],['x'.repeat(10000),'az030'],['Terminator','az004'],['Terminator 2','az004'],['T2','az004'],['Harry Potter','az003'],['La piedra filosofal','az003'],['El padrino 2','am076'],['El padrino II','am076'],['padrino parte 2','am076'],['Rocky','az034'],['Shrek','ve103'],['Superman','nu103'],['Superman','gr053'],['Batman','gr019'],['The Batman','gr019'],['Batman','nu032']];
for(const [g,id] of tests){ const t0=Date.now(); const r=A.matchTitle(g,id); console.log(JSON.stringify(g.slice(0,30)),id,A.BY_ID[id].t,'=>',r,(Date.now()-t0)+'ms');}
