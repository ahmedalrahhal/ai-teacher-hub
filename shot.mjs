import puppeteer from 'puppeteer-core';
import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {join, extname} from 'node:path';
const ROOT='/tmp/ath/public';
const MIME={'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.js':'application/javascript;charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon','.mp4':'video/mp4','.json':'application/json'};
const srv = http.createServer(async (req,res)=>{
  let u = decodeURIComponent(req.url.split('?')[0]);
  let f = join(ROOT, u);
  try { const s = await stat(f); if (s.isDirectory()) f = join(f,'index.html'); } catch { f = join(ROOT,'index.html'); }
  try { const d = await readFile(f); res.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'}); res.end(d); }
  catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r=>srv.listen(8099,r));
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage','--font-render-hinting=none'], headless:true});
const base='http://localhost:8099/';
const shots = [
  {name:'lap-hero', w:1440,h:900, clip:'top'},
  {name:'lap-footer', w:1440,h:900, clip:'footer'},
  {name:'ph-hero', w:390,h:844, clip:'top', mobile:true},
  {name:'ph-footer', w:390,h:844, clip:'footer', mobile:true},
];
for (const s of shots) {
  const p = await b.newPage();
  await p.setViewport({width:s.w, height:s.h, deviceScaleFactor:1, isMobile:!!s.mobile, hasTouch:!!s.mobile});
  await p.goto(base, {waitUntil:'networkidle2', timeout:45000});
  await new Promise(r=>setTimeout(r,900));
  try { await p.click('#welcomeSkip'); } catch (e) { console.log('skip click failed'); }
  await new Promise(r=>setTimeout(r,1400));
  if (s.clip==='footer') {
    const el = await p.$('.site-footer');
    await el.screenshot({path:`/tmp/shots/${s.name}.png`});
  } else {
    await p.screenshot({path:`/tmp/shots/${s.name}.png`});
  }
  const txt = await p.evaluate(()=>document.body.innerText);
  console.log(s.name, 'forbidden:', /شباب القادة|اتحاد طلاب|قادة مدارس|الانطلاقة|YLF/.test(txt));
  if (s.clip==='footer') {
    const info = await p.evaluate(()=>({imgs:document.querySelectorAll('.site-footer img').length, cols:document.querySelectorAll('.footer-col').length, txt:document.querySelector('.footer-bottom').innerText.replace(/\n/g,' | ')}));
    console.log(' footer:', JSON.stringify(info));
  }
  await p.close();
}
await b.close(); srv.close();
