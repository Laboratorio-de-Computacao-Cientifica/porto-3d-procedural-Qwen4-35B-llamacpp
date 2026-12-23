import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4185;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1100,height:650}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
await page.evaluate(()=>{window.__porto.setHour(13); window.__porto.setQuality("high");});
await page.evaluate(()=>window.__porto.waitFrames(20));
const shots = [
  ["ship-bow",   -95, 18, 6,  -55, 10, -24],
  ["ship-stern",  95, 26, 8,   58, 14, -24],
  ["crane-full",  55, 42, 78,   0, 30,  2],
  ["crane-trolley",22, 34, 40,  0, 24, -12],
  ["water-ship", -30, 12, 30,  10,  8, -24]
];
for (const [name,px,py,pz,tx,ty,tz] of shots){
  await page.evaluate((a)=>window.__porto.setCameraPos(...a),[px,py,pz,tx,ty,tz]);
  await page.evaluate(()=>window.__porto.waitFrames(15));
  await page.screenshot({path:`/tmp/detail-${name}.png`});
}
await browser.close(); await new Promise(r=>server.close(r));
console.log("done");
