import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4194;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:900,height:600}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
await page.evaluate(()=>{window.__porto.setHour(12); window.__porto.setQuality("medium");});
await page.evaluate(()=>window.__porto.waitFrames(8));

// define aerial position and read it back
await page.evaluate(()=>window.__porto.setCameraPos(0,290,70, 0,0,40));
await page.evaluate(()=>window.__porto.waitFrames(8));
const cam = await page.evaluate(()=>window.__porto.getCamera());
console.log("CAM after setCameraPos(0,290,70→0,0,40):", JSON.stringify(cam));
await page.screenshot({path:"/tmp/diag-aerial-shadows.png"});

// now shadows off (low)
await page.evaluate(()=>window.__porto.setQuality("low"));
await page.evaluate(()=>window.__porto.waitFrames(8));
await page.screenshot({path:"/tmp/diag-aerial-noshadow.png"});

// top-down very high
await page.evaluate(()=>window.__porto.setQuality("medium"));
await page.evaluate(()=>window.__porto.setCameraPos(0,420,42, 0,0,42));
await page.evaluate(()=>window.__porto.waitFrames(8));
console.log("CAM topdown:", JSON.stringify(await page.evaluate(()=>window.__porto.getCamera())));
await page.screenshot({path:"/tmp/diag-topdown.png"});
await browser.close(); await new Promise(r=>server.close(r));
