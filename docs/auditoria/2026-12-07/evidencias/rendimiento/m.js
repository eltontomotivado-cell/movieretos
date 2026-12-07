const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const run of ['frio','caliente']) {}
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:1, isMobile:true, hasTouch:true, serviceWorkers:'block' });
  const p = await ctx.newPage();
  const c = await ctx.newCDPSession(p);
  await c.send('Network.enable');
  await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6e6/8,uploadThroughput:750e3/8});
  await c.send('Emulation.setCPUThrottlingRate',{rate:4});
  let bytes=0,n=0; c.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength;n++;});
  await p.addInitScript(()=>{window.__lcp=0;window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});});
  const t0=Date.now();
  await p.goto('http://127.0.0.1:8787/',{waitUntil:'load'});
  const tload=Date.now()-t0;
  await p.waitForSelector('body[data-view]',{timeout:30000}); const tview=Date.now()-t0;
  await p.waitForTimeout(4000);
  const r = await p.evaluate(()=>({lcp:window.__lcp,cls:window.__cls,fcp:(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime,heap:performance.memory&&performance.memory.usedJSHeapSize,dom:document.querySelectorAll('*').length,lt:performance.getEntriesByType('longtask')?.length}));
  const lt = await p.evaluate(()=>new Promise(res=>{let tot=0;new PerformanceObserver(l=>{for(const e of l.getEntries())tot+=e.duration}).observe({type:'longtask',buffered:true});setTimeout(()=>res(tot),100)}));
  console.log(JSON.stringify({tload,tview,...r,longtaskMs:lt,requests:n,kbTransferred:Math.round(bytes/1024)}));
  // memory after opening a battle
  await c.send('Emulation.setCPUThrottlingRate',{rate:1});
  const m = await c.send('Performance.enable').then(()=>c.send('Performance.getMetrics'));
  console.log('heapMB',(m.metrics.find(x=>x.name==='JSHeapUsedSize').value/1048576).toFixed(1));
  await b.close();
})();
