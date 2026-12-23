import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4195;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1000,height:600}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
await page.evaluate(()=>{window.__porto.setQuality("medium");});
await page.evaluate(()=>window.__porto.waitFrames(10));
// [name, hour, labels, px,py,pz, tx,ty,tz]
const shots = [
  ["geral",     13, 0, -140, 100, 200,  -10,  5,   0],
  ["navio",     10, 0,  -95,  34,  34,  -10, 12, -24],
  ["patio",     11, 0,    0, 105,  40,    0,  6,  92],
  ["veiculos",  15, 0,  -55,  26,  74,    0,  6,  44],
  ["noturno",   22, 0, -115,  72, 178,    0, 10,  10],
  ["por-do-sol",18.3,0, -125,  46, 150,   0, 10, -10],
  ["didatico",  13, 1,  -60, 150, 210,    0,  5,  30],
  ["aerea",     12, 0,    0, 380,  90,    0,  0,  50]
];
for (const [name,h,labels,px,py,pz,tx,ty,tz] of shots){
  await page.evaluate((hh)=>window.__porto.setHour(hh), h);
  await page.evaluate((ll)=>window.__porto.setLabels(ll===1), labels);
  await page.evaluate((a)=>window.__porto.setCameraPos(...a),[px,py,pz,tx,ty,tz]);
  await page.evaluate(()=>window.__porto.waitFrames(14));
  await page.screenshot({path:`/tmp/f2-${name}.png`});
}
await browser.close(); await new Promise(r=>server.close(r));
console.log("done");
