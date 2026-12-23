import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4191;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1280,height:720}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
for (const q of ["low","medium","high","ultra"]) {
  await page.evaluate((qq)=>window.__porto.setQuality(qq), q);
  await page.evaluate(()=>window.__porto.waitFrames(10));
  const s = await page.evaluate(()=>window.__porto.getStats());
  console.log(q.padEnd(7), "draw:", String(s.drawCalls).padStart(5), "tris:", String(s.triangles).padStart(7), "fps:", s.fps);
}
// renderer.info detalhado via perf monitor (tecla P)
await page.keyboard.press("p");
await page.evaluate(()=>window.__porto.waitFrames(10));
const perfText = await page.evaluate(()=>document.querySelector("#perf-monitor .grid")?.textContent ?? "");
console.log("PERF:", perfText.replace(/\s+/g," ").slice(0,400));
await browser.close(); await new Promise(r=>server.close(r));
