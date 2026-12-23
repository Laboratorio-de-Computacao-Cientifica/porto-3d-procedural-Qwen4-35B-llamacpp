import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const DIST = join(process.cwd(), "dist");
const PORT = 4181;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{
  try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
    const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);
  }catch{ res.writeHead(404).end("nf"); }
});
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));

const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1280,height:720}});
const errors=[]; const warnings=[];
page.on("console",m=>{ if(m.type()==="error")errors.push(m.text()); if(m.type()==="warning")warnings.push(m.text()); });
page.on("pageerror",e=>errors.push("PAGEERROR: "+String(e)));

await page.goto(`http://127.0.0.1:${PORT}/`);
try{
  await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
  await page.evaluate(()=>window.__porto.ready);
  await page.evaluate(()=>window.__porto.waitFrames(20));
  const stats = await page.evaluate(()=>window.__porto.getStats());
  console.log("STATS:", JSON.stringify(stats));
  await page.screenshot({path:"/tmp/smoke-day.png"});
  // noite
  await page.evaluate(()=>{window.__porto.setHour(22.5);});
  await page.evaluate(()=>window.__porto.waitFrames(30));
  await page.screenshot({path:"/tmp/smoke-night.png"});
  console.log("READY_OK");
}catch(e){ console.log("FAILED:", String(e)); }

const critical = errors.filter(e=>!/WebGL|SwiftShader|GroupMarker|fallback to software|Automatic fallback/i.test(e));
console.log("TOTAL_ERRORS:", errors.length, "CRITICAL:", critical.length);
for(const e of critical.slice(0,15)) console.log("  ERR:", e.slice(0,300));
for(const w of [...new Set(warnings)].slice(0,8)) console.log("  WARN:", w.slice(0,200));
await browser.close(); await new Promise(r=>server.close(r));
