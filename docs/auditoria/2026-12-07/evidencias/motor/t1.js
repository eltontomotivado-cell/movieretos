const A=require('./h.js');
const find=t=>A.FILMS.filter(f=>f.t===t).map(f=>f.id);
console.log(A.FILMS.length, A.RETIRED.size);
const cases=[['Alien','Alien'],['Aliens','Alien'],['Alien','Aliens'],['Shrek','Shrek 2'],['Shrek 2','Shrek'],['Rocky II','Rocky II'],['Rocky 2','Rocky II']];
for(const [g,t] of cases){const ids=find(t); for(const id of ids) console.log(JSON.stringify(g),'vs',t,id,A.matchTitle(g,id));}
