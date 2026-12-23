import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4193;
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
// [name, hour, px,py,pz, tx,ty,tz]
const shots = [
  ["geral",   13,  -95, 100, 205,   0,  4,  0],
  ["navio",   10,   55,  34,  52,  18, 12,-24],
  ["guindaste",14,  52,  40,  62,   0, 24, -4],
  ["patio",   11,    0, 120,  30,   0,  6, 92],
  ["veiculos",15,  -35,  28,  78,   5,  6, 44],
  ["noturno", 22,  -95,  62, 165,   0, 10,  0],
  ["aerea",   12,    0, 290,  70,   0,  0, 40],
  ["por-do-sol",18.3,-105, 46, 150,  0, 10,-8],
  ["didatico",13,  -45, 135, 205,   0,  4, 20]
];
for (const [name,h,px,py,pz,tx,ty,tz] of shots){
  await page.evaluate((hh)=>window.__porto.setHour(hh), h);
  await page.evaluate((a)=>window.__porto.setCameraPos(...a),[px,py,pz,tx,ty,tz]);
  await page.evaluate(()=>window.__porto.waitFrames(12));
  await page.screenshot({path:`/tmp/frame-${name}.png`});
}
await browser.close(); await new Promise(r=>server.close(r));
console.log("done");
