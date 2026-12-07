const c=require('./load.js');const fs=require('fs'),crypto=require('crypto');const D='/home/user/movieretos/public/pj/';
const P=c.PERSONAJES;console.log('n',P.length);
const withImg=P.filter(p=>p[8]&&p[8]!=0);console.log('withImg',withImg.length);
const files=fs.readdirSync(D).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5));console.log('webp files',files.length);
const ids=new Set(P.map(p=>p[0]));
console.log('files not in data',files.filter(f=>!ids.has(f)));
console.log('files for pj with v=0',files.filter(f=>{const p=P.find(x=>x[0]==f);return p&&!p[8]}));
let bad=[];for(const p of withImg){const f=D+p[0]+'.webp';if(!fs.existsSync(f)){bad.push('missing '+p[0]);continue}const h=crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex').slice(0,6);if(h!==p[8])bad.push('hash '+p[0]+' '+h+'!='+p[8]);}console.log('bad',bad);
for(const r of ['pa145','pt016','pc135','pc110','pt080','pi004','pi014','pi049','pi050','ph054','ph055'])console.log(r,fs.existsSync(D+r+'.webp'),JSON.stringify(P.find(p=>p[0]==r)));
const mbc=P.filter(p=>p[7]==1);console.log('mbc',mbc.length,'mbc with img',mbc.filter(p=>p[8]&&p[8]!=0).length,'mbc women',mbc.filter(p=>p[6]=='m').length,'women img',mbc.filter(p=>p[6]=='m'&&p[8]&&p[8]!=0).length);
console.log('pi in mbc',mbc.filter(p=>p[0][1]=='i').map(p=>p[0]));
fs.writeFileSync(__dirname+'/mbc.txt',mbc.map(p=>p.slice(0,5).join(' | ')+' | '+(c.PJ_ACTORES[p[0]]||'')).join('\n'));
console.log('actors',Object.keys(c.PJ_ACTORES).length,'notas',Object.keys(c.PJ_NOTAS).length);
console.log('img without nota',withImg.filter(p=>!c.PJ_NOTAS[p[0]]).map(p=>p[0]));
// unique by name
const nm={};for(const p of P){const k=p[1].toLowerCase();(nm[k]=nm[k]||[]).push(p[0]+'/'+p[3]+'/'+p[4])}for(const k in nm)if(nm[k].length>1)console.log('DUPNAME',k,nm[k]);
let tot=0;for(const f of fs.readdirSync(D))if(fs.statSync(D+f).isFile())tot+=fs.statSync(D+f).size;let tv=0;for(const f of fs.readdirSync(D+'v'))tv+=fs.statSync(D+'v/'+f).size;console.log('bytes pj',tot,'videos',tv);
console.log(fs.readFileSync(D+'videos.json','utf8').slice(0,600));
