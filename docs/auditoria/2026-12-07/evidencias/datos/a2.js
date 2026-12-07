const c=require('./load.js');const F=require('/home/user/movieretos/public/fichas.json');
const id=p=>p[0]+String(p[1]).padStart(3,'0');const ret=new Set(c.RETIRADAS);
const ids=c.PELICULAS.map(id);
const miss=ids.filter(i=>!F[i]);console.log('missing',miss.length,miss.slice(0,10));
console.log('extra',Object.keys(F).filter(k=>!ids.includes(k)));
let wc={lt25:[],gt45:[]};for(const k in F){const n=F[k].d.split(/\s+/).filter(Boolean).length;if(n<25)wc.lt25.push(k+':'+n);if(n>45)wc.gt45.push(k+':'+n);}
console.log('lt25',wc.lt25.length,wc.lt25.slice(0,15).join(' '),'gt45',wc.gt45.length,wc.gt45.slice(0,15).join(' '));
console.log('x null',Object.values(F).filter(v=>!v.x).length);
// spoiler words
const sp=/\b(muere|mata a|asesin[ao] a|resulta ser|en realidad es|al final|descubre que|traición|era un fantasma|está muert)/i;
for(const k in F){const t=F[k].d;if(sp.test(t))console.log('SP',k,c.PELICULAS.find(p=>id(p)==k)[2],'|',t)}
