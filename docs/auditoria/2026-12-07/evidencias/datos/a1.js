const c=require('./load.js');
const P=c.PELICULAS;const id=p=>p[0]+String(p[1]).padStart(3,'0');
console.log(Object.keys(c).join(' '));
console.log('n',P.length,'ret',c.RETIRADAS.length,'nucleo',c.NUCLEO_EXTRA.length,'rec',Object.keys(c.RECOMENDADAS).length,'desc',c.DESCUBRIMIENTOS.length);
const ret=new Set(c.RETIRADAS);
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const byT={};for(const p of P){const k=norm(p[2]);(byT[k]=byT[k]||[]).push(id(p)+'/'+p[3]+(ret.has(id(p))?'R':''));}
for(const k in byT)if(byT[k].length>1)console.log('DUPT',k,byT[k].join(' '));
for(const l of ['NUCLEO_EXTRA','DESCUBRIMIENTOS'])for(const x of c[l])if(ret.has(x))console.log('RET in',l,x);
for(const x in c.RECOMENDADAS)if(ret.has(x))console.log('RET in REC',x);
const ids=new Set(P.map(id));
for(const h of c.HISTORIAS){ if(h.p&&(ret.has(h.p)||!ids.has(h.p)))console.log('hist p ret',h.p); }
// in play counts
const inplay=P.filter(p=>!ret.has(id(p)));const pop=inplay.filter(p=>p[0]=='az'||p[0]=='ro'||c.NUCLEO_EXTRA.includes(id(p)));
console.log('inplay',inplay.length,'pop',pop.length,'fam',inplay.filter(p=>/\bfam\b/.test(p[6])).length);
// sequel-ish titles in play
const seq=/\b(2|3|4|5|II|III|IV|V|VI)\b|parte|regreso|vuelve|venganza|:|returns|reloaded/i;
for(const p of inplay)if(seq.test(p[2]))console.log('SEQ?',id(p),p[2],p[3]);
// Check title casing: words capitalised after first not proper?
let caps=[];for(const p of inplay){const w=p[2].split(' ');const cw=w.slice(1).filter(x=>/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/.test(x));if(cw.length>=3)caps.push(id(p)+' '+p[2]);}
console.log('MANYCAPS',caps.length,caps.slice(0,25).join(' | '));
const fs=require('fs');fs.writeFileSync(__dirname+'/films.tsv',P.map(p=>[id(p),ret.has(id(p))?'R':'',...p.slice(2)].join('\t')).join('\n'));
