const A=require('./h.js');
const s=q=>A.FILMS.filter(f=>A.normTitle(f.t).includes(q)).map(f=>f.id+' '+f.t+' '+f.y+(A.RETIRED.has(f.id)?' [R]':''));
for(const q of ['alien','rocky','toy story','star wars','padrino','harry potter','terminator','e t','it','up','matrix','shrek','batman','jaws','tiburon']) console.log(q,'=>',s(q).slice(0,8).join(' | '));
