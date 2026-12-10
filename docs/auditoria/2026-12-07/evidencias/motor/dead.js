const fs=require('fs');const s=fs.readFileSync('/home/user/movieretos/public/app.js','utf8');
const names=new Set();for(const m of s.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm))names.add(m[1]);
const consts=new Set();for(const m of s.matchAll(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm))consts.add(m[1]);
const extra=['index.html','arranque.js','cinta-vhs.js','legal.js','reparar.js'].map(f=>{try{return fs.readFileSync('/home/user/movieretos/public/'+f,'utf8')}catch(e){return ''}}).join('\n');
const dead=[];for(const n of [...names,...consts]){const re=new RegExp('(?<![\\w$.])'+n.replace(/\$/g,'\\$')+'(?![\\w$])','g');const c=(s.match(re)||[]).length;if(c<=1 && !extra.includes(n))dead.push(n);}
console.log('functions',names.size,'top consts',consts.size);console.log('unreferenced',dead.length,dead.join(', '));
// longest functions
const lines=s.split('\n');const starts=[];lines.forEach((l,i)=>{const m=/^(?:async\s+)?function\s+(\w+)/.exec(l);if(m)starts.push([m[1],i]);});
const lens=starts.map(([n,i],k)=>{let depth=0,j=i,started=false;for(;j<lines.length;j++){for(const ch of lines[j]){if(ch==='{'){depth++;started=true}else if(ch==='}')depth--;} if(started&&depth<=0)break;}let chars=0;for(let x=i;x<=j;x++)chars+=lines[x].length;return [n,j-i+1,chars];});
lens.sort((a,b)=>b[2]-a[2]);console.log('longest by chars',lens.slice(0,10));
console.log('lines',lines.length,'chars',s.length,'lines>300 chars',lines.filter(l=>l.length>300).length,'max line',Math.max(...lines.map(l=>l.length)));
console.log('TODO/FIXME',(s.match(/TODO|FIXME|XXX|HACK/g)||[]).length);
console.log('S. fields', new Set([...s.matchAll(/\bS\.(\w+)/g)].map(m=>m[1])).size);
const top=[...s.matchAll(/^(?:let)\s+(\w+)/gm)].map(m=>m[1]);console.log('top-level let',top.length,top.join(','));
