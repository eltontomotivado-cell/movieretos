const A=require('./h.js');
for(const aud of ['normal','fam']){
const pool=A.poolFor({theme:aud}); const core=pool.filter(A.isCore).length, rest=pool.length-core;
const cnt={}; const N=200, n=16;
for(let i=0;i<N;i++){ const p=A.mixPick(pool,n); if(new Set(p).size!==p.length) {console.log('DUP');break;} for(const id of p) cnt[id]=(cnt[id]||0)+1; }
let sc=0,sr=0; for(const id of pool){ if(A.isCore(id)) sc+=(cnt[id]||0); else sr+=(cnt[id]||0); }
console.log(aud,'core',core,'rest',rest,'share',A.coreShare(core,rest).toFixed(3),'ratio per-film',((sc/core)/(sr/rest)).toFixed(3));
// mixDeck: first 20 cards ratio
const c2={core:0,rest:0}; for(let i=0;i<1500;i++){ const d=A.mixDeck(pool); if(d.length!==pool.length) console.log('LEN',d.length); for(const id of d.slice(-20)) c2[A.isCore(id)?'core':'rest']++; }
console.log('deck first20 ratio',((c2.core/core)/(c2.rest/rest)).toFixed(3));
// sizes 512 for normal
}
const pool=A.poolFor({}); for(const n of [256,512]){ const p=A.mixPick(pool,n); const c=p.filter(A.isCore).length; console.log(n,'core',c,'rest',p.length-c, 'len', p.length);} 
const fam=A.poolFor({theme:'fam'}); console.log('fam pool',fam.length); const p=A.mixPick(fam,128); console.log('fam 128 len',p.length);
