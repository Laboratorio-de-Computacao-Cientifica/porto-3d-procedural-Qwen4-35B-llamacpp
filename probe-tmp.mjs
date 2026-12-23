import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4182;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1000,height:600}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
for (const h of [12, 9, 17.5]) {
  await page.evaluate((hh)=>window.__porto.setHour(hh), h);
  await page.evaluate(()=>window.__porto.waitFrames(15));
  // average brightness of center region
  const bright = await page.evaluate(()=>{
    const c=document.querySelector("#viewport canvas");
    const g=c.getContext("webgl2")||c.getContext("webgl");
    return "canvas "+c.width+"x"+c.height;
  });
  await page.screenshot({path:`/tmp/probe-${h}.png`});
  const info = await page.evaluate(()=>{const s=window.__porto.getStats();return {fps:s.fps,draw:s.drawCalls};});
  console.log("hour",h,bright,JSON.stringify(info));
}
await browser.close(); await new Promise(r=>server.close(r));
