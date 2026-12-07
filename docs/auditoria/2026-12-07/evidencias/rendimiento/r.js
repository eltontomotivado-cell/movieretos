const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport:{width:390,height:844}, isMobile:true, serviceWorkers:'block' });
  const p = await ctx.newPage(); const c = await ctx.newCDPSession(p); await c.send('Network.enable');
  const urls={}; c.on('Network.responseReceived',e=>urls[e.requestId]=e.response.url); const out=[];
  c.on('Network.loadingFinished',e=>out.push([urls[e.requestId],e.encodedDataLength]));
  await p.goto('http://127.0.0.1:8787/',{waitUntil:'networkidle'}); await p.waitForTimeout(6000);
  out.sort((a,b)=>b[1]-a[1]); for(const [u,n] of out) console.log(String(Math.round(n/1024)).padStart(5),'KB',u.replace('http://127.0.0.1:8787',''));
  await b.close();})();
