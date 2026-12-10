const fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('/home/user/movieretos/public/app.js','utf8').split('\n');
const ctx={console,crypto:require('crypto').webcrypto};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('/home/user/movieretos/public/peliculas.js','utf8')+';this.PELICULAS=PELICULAS;this.RETIRADAS=typeof RETIRADAS!="undefined"?RETIRADAS:[];this.NUCLEO_EXTRA=NUCLEO_EXTRA;',ctx);
const pick=(a,b)=>app.slice(a-1,b).join('\n');
const src=[pick(5,56),pick(74,75),pick(1139,1160),pick(2462,2472),pick(2473,2477),pick(2527,2592)].join('\n');
vm.runInContext(src+';this.api={FILMS,BY_ID,RETIRED,isCore,coreShare,mixPick,mixDeck,poolFor,matchTitle,normTitle,deckIds,rtOrder,rtTotal,shuffle};',ctx);
module.exports=ctx.api;
