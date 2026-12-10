const fs=require('fs'),vm=require('vm');
const R='/home/user/movieretos/public/';
const ctx={};vm.createContext(ctx);
for(const f of ['peliculas.js','historias.js','personajes.js','pjnotas.js'])vm.runInContext(fs.readFileSync(R+f,'utf8').replace(/\bconst /g,'var ').replace(/\blet /g,'var '),ctx);
module.exports=ctx;
